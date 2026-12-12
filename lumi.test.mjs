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
test('new conversation clears the draft retained after a failed question',async()=>{
 const elements=new Map();
 const querySelector=selector=>{
  if(!elements.has(selector))elements.set(selector,{querySelector,append(){},replaceChildren(){}});
  return elements.get(selector);
 };
 const context=vm.createContext({getLevel,AbortSignal,
  document:{querySelector,body:{append(){}},createElement:()=>({querySelector,setAttribute(){},remove(){}})},
  fetch:async()=>Response.json({error:'Попробуй ещё раз.'},{status:502}),
 });
 const script=readFileSync(new URL('./lumi.js',import.meta.url),'utf8').replace(/^import[^\n]+\n/,'');
 vm.runInContext(script,context);
 querySelector('#main').dataset={level:'A0'};
 const input=querySelector('textarea');
 input.value='Как сказать привет?';
 await querySelector('form').onsubmit({preventDefault(){}});
 assert.equal(input.value,'Как сказать привет?');
 assert.equal(querySelector('.lumi-error').textContent,'Попробуй ещё раз.');
 querySelector('[type=button]').onclick();
 assert.equal(input.value,'');
 assert.equal(querySelector('.lumi-error').textContent,'');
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
