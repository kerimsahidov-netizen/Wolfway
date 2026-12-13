// The only public routes are the Wolfway account API. Never log request bodies.
const appOrigin='https://kerimsahidov-netizen.github.io';
const enc=new TextEncoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const digest=async s=>hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));
const valid=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
async function derive(proof,salt){
 const key=await crypto.subtle.importKey('raw',enc.encode(proof),'PBKDF2',false,['deriveBits']);
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(salt),iterations:100000},key,256));
}
async function same(a,b){
 const key=await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
 return crypto.subtle.verify('HMAC',key,await crypto.subtle.sign('HMAC',key,enc.encode(a)),enc.encode(b));
}
const maxBytes=500000;
export default {
 async fetch(req,env){
  const origin=req.headers.get('origin');
  const headers={'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','Vary':'Origin'};
  const send=(code,data)=>new Response(JSON.stringify(data),{status:code,headers});
  const fail=(status,error)=>send(status,{error});
  const url=new URL(req.url);
  if(url.pathname==='/')return send(200,{app:appOrigin+'/Wolfway/',service:'Wolfway sync'});
  if(origin!==appOrigin&&!(env.localOrigin&&env.localOrigin===origin))return fail(403,'Недопустимый источник.');
  Object.assign(headers,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS',
    'Access-Control-Allow-Headers':'Content-Type, X-Wolfway-Session','Access-Control-Max-Age':'3600'});
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(req.method!=='POST'||req.headers.get('content-type')?.split(';')[0]!=='application/json')return fail(405,'Нужен POST с JSON.');
  const route=url.pathname;
  if(!['/register','/login','/read','/save','/logout','/delete'].includes(route))return fail(404,'Нет такого метода.');
  try{
   const limit=route==='/save'?maxBytes+1024:2048;
   if(Number(req.headers.get('content-length'))>limit)return fail(413,'Запрос слишком большой.');
   let data;
   try{
    const reader=req.body.getReader(),decoder=new TextDecoder();
    let raw='',size=0;
    for(;;){
     const {done,value}=await reader.read();if(done)break;
     size+=value.length;
     if(size>limit){await reader.cancel();return fail(413,'Запрос слишком большой.');}
     raw+=decoder.decode(value,{stream:true});
    }
    data=JSON.parse(raw+decoder.decode());
   }catch{return fail(400,'Недопустимый формат данных.');}
   if(!data||typeof data!=='object')return fail(400,'Пустой запрос.');
   const now=Date.now();
   const query=(sql,...args)=>env.DB.prepare(sql).bind(...args);
   const payload=row=>({revision:row.revision,progress:row.progress?JSON.parse(row.progress):null,id:row.id});
   const badLogin=()=>fail(401,'Проверь почту и пароль.');
   async function allowed(bucket,limit){
    const row=await query('INSERT INTO throttle (bucket,hits,expires) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits',await digest(bucket+':'+Math.floor(now/600000)),now+1200000).first();
    return row.hits<=limit;
   }
   if(route==='/register'||route==='/login'){
    const {login,proof}=data;
    if(!valid(login)||!valid(proof))return fail(400,'Проверь данные для входа.');
    const ip=req.headers.get('cf-connecting-ip')||'local';
    if(!(await allowed('ip:'+ip,60))||!(await allowed('user:'+login,14)))return fail(429,'Слишком много попыток. Попробуй через 10 минут.');
    await query('DELETE FROM throttle WHERE expires<?',now).run();
    await query('DELETE FROM sessions WHERE expires<?',now).run();
    let row=await query('SELECT * FROM learners WHERE login=?',login).first();
    const salt=row?.salt||random();
    const verifier=await derive(proof,salt);
    if(route==='/register'){
     const created=await query('INSERT OR IGNORE INTO learners(id,login,salt,verifier,created) VALUES(?,?,?,?,?) RETURNING *',random(),login,salt,verifier,now).first();
     if(!created)return fail(409,'Регистрация не удалась. Если уже есть аккаунт, выбери «Войти».');
     row=created;
    }else if(!await same(verifier,row?.verifier||random())||!row)return badLogin();
    const token=random();
    await query('INSERT INTO sessions(digest,learner,expires) VALUES(?,?,?)',await digest(token),row.id,now+86400000).run();
    return send(200,{...payload(row),token});
   }
   const session=req.headers.get('x-wolfway-session');
   const expired=()=>fail(401,'Сеанс завершён. Войди снова.');
   if(!valid(session))return expired();
   const key=await digest(session);
   const row=await query('SELECT learners.* FROM sessions JOIN learners ON learner=learners.id WHERE digest=? AND expires>?',key,now).first();
   if(!row)return expired();
   if(route==='/logout'){
    await query('DELETE FROM sessions WHERE digest=?',key).run();
    return send(200,{ok:true});
   }
   if(route==='/delete'){
    if(!valid(data.proof)||!await allowed('remove:'+row.id,6)||!await same(await derive(data.proof,row.salt),row.verifier))return badLogin();
    await query('DELETE FROM learners WHERE id=?',row.id).run();
    return send(200,{ok:true});
   }
   if(route==='/read')return send(200,payload(row));
   const {revision,progress}=data;
   if(!Number.isSafeInteger(revision)||!progress||progress.routeVersion!==2||!progress.completed||typeof progress.completed!=='object')return fail(400,'Не удалось прочитать прогресс.');
   const json=JSON.stringify(progress);
   if(enc.encode(json).length>maxBytes)return fail(413,'Недостаточно места для синхронизации.');
   const result=await query('UPDATE learners SET progress=?,revision=revision+1 WHERE id=? AND revision=? RETURNING revision',json,row.id,revision).first();
   if(!result)return fail(409,'На другом устройстве есть изменения.');
   return send(200,result);
  }catch{return fail(503,'Синхронизация временно недоступна.');}
 }
};
