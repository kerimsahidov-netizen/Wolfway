import {getLevel} from './curriculum.js';
const launcher=document.createElement('button');
launcher.className='lumi-launcher';launcher.innerHTML='<img src="/wolf.svg" alt=""> Спросить Луми';launcher.setAttribute('aria-haspopup','dialog');document.body.append(launcher);
const dialog=document.createElement('dialog');dialog.className='lumi-dialog';dialog.setAttribute('aria-label','Чат с Луми');
dialog.innerHTML=`<div class="lumi-heading"><img src="/wolf.svg" alt=""><div><h2>Спроси Луми</h2><p>Разберём английский вместе</p></div><button class="icon-button" type="button" aria-label="Закрыть чат">×</button></div><p class="lumi-context"></p><div class="lumi-messages" role="log" aria-label="Переписка с Луми" aria-live="polite"></div><p class="lumi-error" role="alert"></p><form class="lumi-form"><label for="lumi-question">Твой вопрос</label><textarea id="lumi-question" maxlength="4000" rows="3" placeholder="Например: чем отличается a от the?" required></textarea><div class="lumi-actions"><button class="lumi-clear" type="button">Новый разговор</button><button class="primary" type="submit">Спросить</button></div></form><p class="lumi-disclosure">Луми — ИИ и может ошибаться. Вопрос, последние реплики и уровень отправляются в Zukko. Переписка хранится только до обновления страницы.</p>`;
document.body.append(dialog);
const messages=dialog.querySelector('.lumi-messages'),error=dialog.querySelector('.lumi-error'),form=dialog.querySelector('form'),input=dialog.querySelector('textarea'),send=form.querySelector('[type=submit]'),clear=form.querySelector('[type=button]');
let history=[],pending=false;
function add(role,text){const bubble=document.createElement('div');bubble.className=`lumi-bubble ${role}`;bubble.textContent=text;messages.append(bubble);messages.scrollTop=messages.scrollHeight;return bubble;}
function reset(){history=[];input.value='';messages.replaceChildren();error.textContent='';add('assistant','Привет! Я Луми. Помогу понять правило, перевести фразу или потренироваться. Что разберём?');}
function currentLevel(){return getLevel(document.querySelector('#main')?.dataset.level).id;}
launcher.onclick=()=>{dialog.querySelector('.lumi-context').textContent=`Учитываю твой уровень: ${getLevel(currentLevel()).name}.`;dialog.showModal();input.focus();};
dialog.querySelector('.icon-button').onclick=()=>dialog.close();clear.onclick=reset;
form.onsubmit=async event=>{
 event.preventDefault();const question=input.value.trim();if(pending||!question)return;
 pending=true;send.disabled=true;clear.disabled=true;input.disabled=true;send.textContent='Луми думает…';error.textContent='';
 const userBubble=add('user',question);
 const context=[...history.slice(-6).map(m=>({...m,content:m.content.slice(0,1000)})),{role:'user',content:question}];
 try{
  const response=await fetch('/api/lumi',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:context,level:currentLevel()}),signal:AbortSignal.timeout(65000)});
  const data=await response.json();if(!response.ok)throw new Error(data.error||'Луми сейчас недоступен.');
  if(typeof data.reply!=='string'||!data.reply.trim())throw new Error('Пришёл пустой ответ. Попробуй снова.');
  history=[...context,{role:'assistant',content:data.reply}];add('assistant',data.reply);input.value='';
 }catch(e){userBubble.remove();error.textContent=e.name==='TimeoutError'?'Ответ задержался. Попробуй снова.':e.message==='Failed to fetch'?'Нет связи с сервером. Проверь, что Wolfway запущен.':e.message;}
 finally{pending=false;send.disabled=false;clear.disabled=false;input.disabled=false;send.textContent='Спросить';if(dialog.open)input.focus();}
};
reset();
