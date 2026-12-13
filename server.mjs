import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {getLevel} from './curriculum.js';
const root = new URL('./', import.meta.url);
const allowed = new Set([
 'accounts.js','account.css','routes.js','tracks.js','practice.js','practice-core.js','practice-data.js','practice.css','camp.svg','a1-data.js','a1-scenes.js','a1.js','a1-sounds.js','study-view.js','assessment.js','study.css','index.html','app.js','lumi.js','style.css','lesson.css','lumi.css','wolf.svg','curriculum.js',
 'course-content.js','legacy-course-content.js','foundations-course-content.js','advanced-course-content.js',
]);
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
const providerErrors=new Map([
 ['email_unverified','Подтверди почту в аккаунте Zukko и попробуй снова.'],
 ['model_not_allowed_for_key','Разреши выбранную модель в настройках ключа Zukko или измени LUMI_MODEL в .env.local.'],
 ['model_not_found','Модель не найдена в каталоге Zukko. Проверь LUMI_MODEL в .env.local и перезапусти сервер.'],
 ['model_disabled','Модель отключена в Zukko. Выбери доступную модель в LUMI_MODEL и перезапусти сервер.'],
 ['model_retired','Модель снята с поддержки. Выбери доступную модель в LUMI_MODEL и перезапусти сервер.'],
 ['key_daily_limit_reached','Дневной лимит ключа исчерпан. Дождись сброса в 00:00 UTC или измени лимит в Zukko.'],
 ['key_monthly_limit_reached','Месячный лимит ключа исчерпан. Дождись следующего месяца по UTC или измени лимит в Zukko.'],
]);
const providerStatusErrors={
 401:'Ключ Zukko не принят. Проверь ZUKKO_API_KEY в .env.local.',
 402:'На балансе Zukko недостаточно средств.',
 403:'Zukko отклонил запрос. Проверь настройки аккаунта и ключа.',
 429:'Слишком много запросов. Попробуй немного позже.',
};
async function providerError(response){
 const detail=await response.json().catch(()=>null);
 const code=detail?.error?.code??detail?.code;
 return providerErrors.get(code)??providerStatusErrors[response.status]??'Zukko временно не отвечает. Попробуй ещё раз.';
}
function lessonGuidance(level,location){
 if(!Number.isInteger(location.index)||!Number.isInteger(location.step)) return null;
 const lesson=level.lessons[location.index],step=lesson?.steps[location.step];
 if(!step) return null;
 const context={title:lesson.title,rule:lesson.rule,step};
 if(lesson.module)context.module=lesson.module;
 const answer=location.error;
 if(typeof answer==='string' && answer!==step.answer && (step.options?.includes(answer) ||
   (step.type==='order' && answer.split(' ').sort().join(' ')===step.answer.split(' ').sort().join(' ')))) context.mistake=answer;
 return context;
}
export function createApp({apiKey=process.env.ZUKKO_API_KEY,model=process.env.LUMI_MODEL||'gpt-6-luna',fetchImpl=fetch}={}) {
 let busy=false,requests=[];
 return http.createServer(async(req,res)=>{
  try {
   const hosts=[`localhost:${req.socket.localPort}`,`127.0.0.1:${req.socket.localPort}`];
   if(!hosts.includes(req.headers.host)) return json(res,403,{error:'Недопустимый адрес сервера.'});
   const path=new URL(req.url,'http://localhost').pathname;
   if(path.startsWith('/api/account/')){
    const {serveAccounts}=await import('./cloud/local.mjs');
    return await serveAccounts(req,res,path);
   }
   if(path==='/api/lumi') {
    if(req.method!=='POST') return json(res,405,{error:'Используй POST.'});
    if(req.headers.origin!==`http://${req.headers.host}`||req.headers['content-type']?.split(';')[0]!=='application/json') return json(res,403,{error:'Запрос разрешён только из Wolfway.'});
    if(!apiKey) return json(res,503,{error:'Луми пока не подключён. Добавь ключ Zukko в .env.local и перезапусти сервер.'});
    const chunks=[];let size=0;
    for await(const chunk of req){size+=chunk.length;if(size>300000){json(res,413,{error:'Сообщение слишком большое.'});return;}chunks.push(chunk);}
    let input;try{input=JSON.parse(Buffer.concat(chunks).toString());}catch{return json(res,400,{error:'Не удалось прочитать сообщение.'});}
    const messages=input?.messages;
    const invalidChat={error:'Не удалось прочитать переписку. Вопрос может содержать до 4000 символов.'};
    if(!Array.isArray(messages)||messages.length<1||messages.length>7||messages.at(-1)?.role!=='user') return json(res,400,invalidChat);
    const invalidMessage=messages.some((message,index)=>{
     const limit=index===messages.length-1?4000:1000;
     return !message||!['user','assistant'].includes(message.role)||typeof message.content!=='string'||!message.content.trim()||message.content.length>limit;
    });
    if(invalidMessage) return json(res,400,invalidChat);
    const level=getLevel(input.level);
    const studyContext=input.lesson==null?null:lessonGuidance(level,input.lesson);
    if(input.lesson!=null&&(!studyContext||input.level!==level.id)) return json(res,400,{error:'Не удалось определить текущий шаг урока. Открой чат ещё раз из урока.'});
    const lessonPrompt=studyContext?' Помоги с текущим шагом. В упражнении сначала подскажи правило или ход рассуждений. Не выдавай готовый ответ в первой подсказке. Объясняй отличия похожих слов на других примерах. В конце предложи одно короткое задание. Учебный материал: '+JSON.stringify(studyContext):'';
    requests=requests.filter(t=>Date.now()-t<60000);
    if(busy||requests.length>=10) return json(res,429,{error:'Луми занят. Подожди немного и попробуй снова.'});
    busy=true;requests.push(Date.now());
    try {
     const response=await fetchImpl('https://api.zukko.pro/v1/chat/completions',{method:'POST',headers:{Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json'},body:JSON.stringify({model,max_tokens:900,messages:[{role:'system',content:`Ты Луми, дружелюбный волк и преподаватель английского в Wolfway. Уровень ученика: ${level.id} (${level.name}); A0 означает обучение с нуля. Объясняй по-русски кратко и понятно, давай английские примеры с переводом, мягко исправляй ошибки. Помогай с английским и учебой, при посторонних вопросах мягко возвращай к английскому. Не утверждай, что изменил уровень, профиль или прогресс: у тебя нет таких инструментов. Не запрашивай ключи и пароли. Используй обычный текст. Заканчивай небольшим упражнением, если уместно.${lessonPrompt}`},...messages.map(m=>({role:m.role,content:m.content}))]}),signal:AbortSignal.timeout(60000)});
     if(!response.ok) return json(res,502,{error:await providerError(response)});
     const data=await response.json();const content=data.choices?.[0]?.message?.content;
     const reply=typeof content==='string'?content.trim():'';
     if(!reply) return json(res,502,{error:'Луми не смог сформулировать ответ. Попробуй ещё раз.'});
     json(res,200,{reply:reply.slice(0,12000)});
    }catch{json(res,502,{error:'Не удалось дождаться ответа Луми. Проверь интернет и попробуй снова.'});}
    finally{busy=false;}
    return;
   }
   if(!['GET','HEAD'].includes(req.method)) return json(res,405,{error:'Метод не поддерживается.'});
   const name=path==='/'?'index.html':path.slice(1);if(!allowed.has(name)){res.writeHead(404);res.end('Not found');return;}
   const body=await readFile(new URL(name,root));res.setHeader('X-Content-Type-Options','nosniff');
   res.setHeader('Content-Type',name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.css')?'text/css':name.endsWith('.svg')?'image/svg+xml':'text/javascript');res.end(req.method==='HEAD'?undefined:body);
  }catch{if(!res.headersSent)json(res,500,{error:'Не удалось обработать запрос.'});else res.end();}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try { process.loadEnvFile(fileURLToPath(new URL('.env.local',root))); }
 catch(error) { if(error.code!=='ENOENT') throw new Error('Не удалось загрузить .env.local'); }
 const server=createApp();
 server.once('error',error=>{
  if(error.code!=='EADDRINUSE') throw error;
  server.listen(0,'127.0.0.1');
 });
 server.on('listening',()=>console.log('Wolfway: http://127.0.0.1:'+server.address().port));
 server.listen(Number(process.env.PORT||4173),'127.0.0.1');
}
