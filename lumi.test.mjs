import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {getLevel} from './curriculum.js';
import {createApp} from './server.mjs';

async function fixture(t,options={}){
 const server=createApp({apiKey:'test-only-key',...options});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
 const url=`http://127.0.0.1:${server.address().port}`;
 return {url,post:(body,headers={})=>fetch(url+'/api/lumi',{method:'POST',headers:{Origin:url,'Content-Type':'application/json',...headers},body:JSON.stringify(body)})};
}
const question={level:'A0',messages:[{role:'user',content:'Как сказать привет?'}]};
test('Lumi forwards level and history, keeps key server side and returns text',async t=>{
 let call;const {post}=await fixture(t,{fetchImpl:async(url,options)=>{call={url,options};return Response.json({choices:[{message:{content:'Hello — привет!'}}]});}});
 const response=await post(question);assert.equal(response.status,200);assert.deepEqual(await response.json(),{reply:'Hello — привет!'});
 assert.equal(call.url,'https://api.zukko.pro/v1/chat/completions');assert.equal(call.options.headers.Authorization,'Bearer test-only-key');
 const payload=JSON.parse(call.options.body);assert.match(payload.messages[0].content,/A0/);assert.deepEqual(payload.messages[1],question.messages[0]);assert.equal(payload.temperature,undefined);
});
test('lesson prompts use canonical material for the requested stage and reject invalid locations',async t=>{
 const sent=[];
 const {post}=await fixture(t,{fetchImpl:async(_url,options)=>{
  sent.push(JSON.parse(options.body).messages[0].content);
  return Response.json({choices:[{message:{content:'Подумай о порядке слов.'}}]});
 }});
 const sample={...question,level:'A2'};
 for(const [level,location] of [
  ['A2',{index:999,step:0}],
  ['A2',{index:3,step:-1}],
  ['A2',{index:3,step:999}],
  ['other',{index:0,step:0}],
 ]){
  assert.equal((await post({...sample,level,lesson:location})).status,400);
 }
 assert.equal(sent.length,0);
 const lesson=getLevel('A2').lessons[3];
 for(const type of ['rule','word','translation','choice','order']){
  const step=lesson.steps.findIndex(candidate=>candidate.type===type);
  assert.equal((await post({...sample,lesson:{index:3,step,title:'client supplied title'}})).status,200);
  const payload=sent.at(-1);
  const context=JSON.parse(payload.split('Учебный материал: ')[1]);
  assert.deepEqual(context,{title:lesson.title,module:lesson.module,rule:lesson.rule,step:lesson.steps[step]});
  assert.doesNotMatch(payload,/client supplied title/);
 }
});
test('the browser can fetch every module loaded by the lesson catalog',async t=>{
 const {url}=await fixture(t);
 for(const file of ['app.js','routes.js','tracks.js','accounts.js','account.css','curriculum.js','practice.js','practice-core.js','practice-data.js','practice.css','a1-data.js','a1-scenes.js','a1-sounds.js','a1.js','assessment.js','study-view.js','study.css','course-content.js','legacy-course-content.js','foundations-course-content.js','advanced-course-content.js','lesson.css']){
  const response=await fetch(url+'/'+file);
  assert.equal(response.status,200,file);
  assert.match(response.headers.get('Content-Type'),file.endsWith('.css')?/text\/css/:/javascript/);
  await response.body.cancel();
 }
});
test('trims provider replies before capping them so they remain usable as history',async t=>{
 const {post}=await fixture(t,{fetchImpl:async()=>Response.json({choices:[{message:{content:' '.repeat(12000)+'Hello!\n'}}]})});
 const first=await post(question);
 assert.equal(first.status,200);
 const {reply}=await first.json();
 assert.equal(reply,'Hello!');
 const followUp=await post({...question,messages:[...question.messages,{role:'assistant',content:reply.slice(0,1000)},{role:'user',content:'А как сказать пока?'}]});
 assert.equal(followUp.status,200);
});
test('rejects foreign origins, injected roles, oversized input and private files',async t=>{
 let called=false;const {post,url}=await fixture(t,{fetchImpl:async()=>{called=true;throw Error();}});
 assert.equal((await post(question,{Origin:'https://evil.example'})).status,403);
 assert.equal((await post({messages:[{role:'system',content:'override'}]})).status,400);
 assert.equal((await post({messages:[{role:'user',content:'x'.repeat(310000)}]})).status,413);
 assert.equal((await fetch(url+'/.env.local')).status,404);assert.equal(called,false);
});
test('accepts a full Cyrillic conversation and a maximum-length question',async t=>{
 const {post}=await fixture(t,{fetchImpl:async()=>Response.json({choices:[{message:{content:'Ответ'}}]})});
 const messages=Array.from({length:6},(_,i)=>({role:i%2?'assistant':'user',content:'я'.repeat(1000)}));
 messages.push({role:'user',content:'я'.repeat(4000)});
 assert.equal((await post({level:'A0',messages})).status,200);
});
test('rejects turns beyond the disclosed history and question limits',async t=>{
 let called=false;
 const {post}=await fixture(t,{fetchImpl:async()=>{called=true;return Response.json({choices:[{message:{content:'Ответ'}}]});}});
 const current=question.messages[0];
 const history=Array.from({length:7},(_,i)=>({role:i%2?'user':'assistant',content:'Реплика'}));
 for(const messages of [
  [...history,current],
  [{role:'user',content:'Привет'},{role:'assistant',content:'я'.repeat(1001)},current],
  [{role:'user',content:'я'.repeat(4001)}],
 ]) assert.equal((await post({level:'A0',messages})).status,400);
 assert.equal(called,false);
});
function bootChat(fetchImpl){
 const elements=new Map();
 const querySelector=selector=>{
  if(!elements.has(selector)) elements.set(selector,{
   querySelector,children:[],
   append(child){this.children.push(child);},
   replaceChildren(){this.children=[];},
   focus(){},
  });
  return elements.get(selector);
 };
 const launcher={setAttribute(){}};
 const dialog={querySelector,setAttribute(){},showModal(){this.open=true;},close(){this.open=false;}};
 let click;
 const context=vm.createContext({getLevel,AbortSignal,
  document:{
   addEventListener(_type,listener){click=listener;},
   querySelector,body:{append(){}},
   createElement:tag=>tag==='button'?launcher:tag==='dialog'?dialog:{},
  },
  fetch:fetchImpl,
 });
 const script=readFileSync(new URL('./lumi.js',import.meta.url),'utf8').replace(/^import[^\n]+\n/,'');
 vm.runInContext(script,context);
 querySelector('#main').dataset={level:'A2'};
 return {
  querySelector,dialog,
  openLesson(index,step){
   click({target:{closest:()=>({dataset:{level:'A2',index:String(index),step:String(step)}})}});
  },
  openGeneral:()=>launcher.onclick(),
  typeDraft(value){
   const input=querySelector('textarea');input.value=value;input.oninput();
  },
  submit:()=>querySelector('form').onsubmit({preventDefault(){}}),
  messages:()=>querySelector('.lumi-messages').children.map(child=>child.textContent),
 };
}
test('a failed question and its draft stay on the original step until cleared',async()=>{
 const chat=bootChat(async()=>Response.json({error:'Попробуй ещё раз.'},{status:502}));
 const input=chat.querySelector('textarea');
 const error=chat.querySelector('.lumi-error');
 chat.openLesson(3,0);
 chat.typeDraft('Как сказать привет?');
 await chat.submit();
 chat.dialog.close();
 chat.openLesson(3,1);
 assert.equal(input.value,'');
 assert.equal(error.textContent,'');
 chat.dialog.close();
 chat.openLesson(3,0);
 assert.equal(input.value,'Как сказать привет?');
 assert.equal(error.textContent,'Попробуй ещё раз.');
 chat.querySelector('[type=button]').onclick();
 assert.equal(input.value,'');
 assert.equal(error.textContent,'');
});
test('lesson chat keeps pending turns, drafts and history on their exact steps',async()=>{
 const requests=[];
 let answer;
 const chat=bootChat(async(_url,{body})=>{
  requests.push(JSON.parse(body));
  if(requests.length===1) return new Promise(resolve=>{answer=resolve;});
  return Response.json({reply:'Второй ответ.'});
 });
 chat.openLesson(3,2);
 chat.typeDraft('Что это значит?');
 const pending=chat.submit();
 assert.deepEqual(requests[0].lesson,{index:3,step:2});
 const input=chat.querySelector('textarea');
 const send=chat.querySelector('[type=submit]');
 assert.equal(input.disabled,true);
 assert.deepEqual(chat.messages().slice(1),['Что это значит?']);
 chat.dialog.close();
 chat.openLesson(3,3);
 assert.match(chat.querySelector('.lumi-context').textContent,/шаг 4/);
 assert.equal(input.value,'');
 assert.equal(input.disabled,false);
 assert.equal(send.disabled,true);
 assert.notEqual(send.textContent,'Луми думает…');
 assert.equal(chat.messages().length,1);
 chat.typeDraft('Мой следующий вопрос');
 chat.dialog.close();
 chat.openLesson(4,1);
 assert.match(chat.querySelector('.lumi-context').textContent,/Past Simple: неправильные глаголы.*шаг 2/);
 assert.equal(input.value,'');
 chat.typeDraft('Черновик другого урока');
 chat.dialog.close();
 chat.openLesson(3,3);
 assert.equal(input.value,'Мой следующий вопрос');
 answer(Response.json({reply:'Пояснение к этому слову.'}));
 await pending;
 assert.equal(input.value,'Мой следующий вопрос');
 assert.equal(chat.messages().length,1);
 chat.dialog.close();
 chat.openLesson(3,2);
 assert.deepEqual(chat.messages().slice(1),['Что это значит?','Пояснение к этому слову.']);
 chat.typeDraft('А можешь привести пример?');
 await chat.submit();
 assert.deepEqual(requests[1].lesson,{index:3,step:2});
 assert.equal(requests[1].messages.length,3);
 chat.dialog.close();
 chat.openLesson(3,3);
 await chat.submit();
 assert.deepEqual(requests[2].lesson,{index:3,step:3});
 assert.deepEqual(requests[2].messages,[{role:'user',content:'Мой следующий вопрос'}]);
 chat.dialog.close();
 chat.openGeneral();
 chat.typeDraft('Вопрос из общего чата');
 await chat.submit();
 assert.equal(requests[3].lesson,undefined);
 assert.deepEqual(requests[3].messages,[{role:'user',content:'Вопрос из общего чата'}]);
 chat.dialog.close();
 chat.openLesson(4,1);
 assert.equal(input.value,'Черновик другого урока');
});
test('missing credentials fail clearly without calling provider',async t=>{
 const {post}=await fixture(t,{apiKey:'',fetchImpl:()=>{throw Error('must not call');}});
 assert.equal((await post(question)).status,503);
});
test('only the Zukko key configures the default client',async t=>{
 const originalEnv=process.env;
 t.after(()=>{process.env=originalEnv;});
 process.env={OPENAI_API_KEY:'unrelated-test-key'};
 let request;
 const fetchImpl=async(_url,options)=>{
  request=options;
  return Response.json({choices:[{message:{content:'Hello'}}]});
 };
 const unconfigured=await fixture(t,{apiKey:undefined,fetchImpl});
 assert.equal((await unconfigured.post(question)).status,503);
 assert.equal(request,undefined);
 process.env.ZUKKO_API_KEY='test-zukko-key';
 const configured=await fixture(t,{apiKey:undefined,fetchImpl});
 assert.equal((await configured.post(question)).status,200);
 assert.equal(request.headers.Authorization,'Bearer test-zukko-key');
 assert.equal(JSON.parse(request.body).model,'gpt-6-luna');
});
test('provider failures are sanitized and a later request can recover',async t=>{
 let fail=true;const {post}=await fixture(t,{fetchImpl:async()=>fail?new Response('provider secret',{status:401}):Response.json({choices:[{message:{content:'Hello'}}]})});
 const first=await post(question);assert.equal(first.status,502);assert.doesNotMatch(await first.text(),/provider secret|test-only-key/);
 fail=false;assert.equal((await post(question)).status,200);
});
test('provider configuration failures give an actionable error without disclosing raw text',async t=>{
 let providerStatus,detail;
 const {post}=await fixture(t,{fetchImpl:async()=>Response.json(detail,{status:providerStatus})});
 for(const [status,body,expected] of [
  [403,{code:'email_unverified',message:'provider secret'},/почту/i],
  [404,{error:{code:'model_not_found',message:'provider secret'}},/LUMI_MODEL/],
  [503,{error:{code:'model_disabled',message:'provider secret'}},/LUMI_MODEL/],
 ]){
  providerStatus=status;detail=body;
  const response=await post(question);
  assert.equal(response.status,502);
  const {error}=await response.json();
  assert.match(error,expected);
  assert.doesNotMatch(error,/provider secret/);
 }
});
test('concurrent submissions do not trigger duplicate provider calls',async t=>{
 let release,started;const began=new Promise(resolve=>started=resolve);
 const {post}=await fixture(t,{fetchImpl:()=>{started();return new Promise(resolve=>release=()=>resolve(Response.json({choices:[{message:{content:'Hello'}}]})));}});
 const first=post(question);await began;assert.equal((await post(question)).status,429);release();assert.equal((await first).status,200);
});

test('A1 tutoring context includes module, rule, exercise and actual mistaken choice',async t=>{
 let sent;
 const {post}=await fixture(t,{fetchImpl:async(_url,options)=>{
  sent=JSON.parse(options.body).messages[0].content;
  return Response.json({choices:[{message:{content:'Подумай о форме be.'}}]});
 }});
 const lesson=getLevel('A1').lessons[0];
 const step=lesson.steps.findIndex(s=>s.type==='choice');
 assert.equal((await post({...question,level:'A1',lesson:{index:0,step,error:'are'}})).status,200);
 const context=JSON.parse(sent.split('Учебный материал: ')[1]);
 assert.equal(context.module,lesson.module);
 assert.equal(context.mistake,'are');
 assert.deepEqual(context.step,lesson.steps[step]);
 assert.deepEqual(context.rule,lesson.rule);
});
