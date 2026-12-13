import {getLevel} from './curriculum.js';

const launcher=document.createElement('button');
launcher.className='lumi-launcher nav-item';
launcher.innerHTML='<img src="wolf.svg" alt=""><span>Спросить Луми</span>';
launcher.setAttribute('aria-haspopup','dialog');
launcher.setAttribute('aria-label','Спросить Луми');
(document.querySelector('.sidebar nav')||document.body).append(launcher);

const dialog=document.createElement('dialog');
dialog.className='lumi-dialog';
dialog.setAttribute('aria-label','Чат с Луми');
dialog.innerHTML=`<div class="lumi-heading"><img src="./wolf.svg" alt=""><div><h2>Спроси Луми</h2><p>Разберём английский вместе</p></div><button class="icon-button" type="button" aria-label="Закрыть чат">×</button></div><p class="lumi-context"></p><div class="lumi-messages" role="log" aria-label="Переписка с Луми" aria-live="polite"></div><div class="lumi-local"><button type="button" class="lab-btn mini" data-tip="hint">Подсказка</button><button type="button" class="lab-btn mini" data-tip="example">Пример</button><button type="button" class="lab-btn mini" data-tip="quiz">Мини-тест</button><div class="quick-response" aria-live="polite"></div></div><p class="lumi-error" role="alert"></p><button class="study-button lumi-back" hidden type="button">Продолжить урок без Луми</button><form class="lumi-form"><label for="lumi-question">Твой вопрос</label><textarea id="lumi-question" maxlength="4000" rows="3" placeholder="Например: чем отличается a от the?" required></textarea><div class="lumi-actions"><button class="lumi-clear" type="button">Новый разговор</button><button class="primary" type="submit">Спросить</button></div></form><p class="lumi-disclosure">Луми — ИИ и может ошибаться. В Zukko отправляются вопрос, последние реплики, уровень, материал шага и ошибочный ответ. Переписка хранится в этой вкладке до обновления страницы.</p>`;
document.body.append(dialog);

const messages=dialog.querySelector('.lumi-messages');
const error=dialog.querySelector('.lumi-error');
const caption=dialog.querySelector('.lumi-context');
const form=dialog.querySelector('form');
const input=form.querySelector('textarea');
const send=form.querySelector('[type=submit]');
const clear=form.querySelector('[type=button]');
const greeting='Привет! Я Луми. Помогу понять правило, перевести фразу или потренироваться. Что разберём?';
const newConversation=()=>({draft:'',history:[],error:''});
const general=newConversation();
const lessonSteps=new Map();
let active={conversation:general};
let pending=null;

function addMessage(role,text){
 const bubble=document.createElement('div');
 bubble.className=`lumi-bubble ${role}`;
 bubble.textContent=text;
 messages.append(bubble);
 messages.scrollTop=messages.scrollHeight;
}

function renderConversation(){
 const {conversation}=active;
 const waiting=pending?.conversation===conversation;
 messages.replaceChildren();
 addMessage('assistant',staticSite?'Привет! Я Луми. Выбери подсказку, пример или мини-тест. Они работают прямо в браузере.':greeting);
 for(const message of conversation.history) addMessage(message.role,message.content);
 if(waiting) addMessage('user',pending.question);
 error.textContent=conversation.error;
 const back=dialog.querySelector('.lumi-back');
 back.hidden=(!conversation.error&&!staticSite)||!active.location;
 back.onclick=()=>dialog.close();
 if(input.value!==conversation.draft) input.value=conversation.draft;
 input.disabled=waiting;
 clear.disabled=waiting;
 send.disabled=Boolean(pending);
 send.textContent=waiting?'Луми думает…':pending?'Луми отвечает в другом чате…':'Спросить';
}

const staticSite=globalThis.location?.hostname?.endsWith('.github.io');
const quick=dialog.querySelector('.quick-response');
if(staticSite){
 form.hidden=true;
 dialog.querySelector('.lumi-disclosure').textContent='Здесь работают готовые подсказки по материалам Wolfway. Свободный диалог с ИИ доступен на локальном сервере.';
}
function quickHint(kind){
 const level=getLevel(active.level);
 const lesson=level.lessons[active.location?.index??0];
 const step=lesson.steps[active.location?.step??0];
 quick.replaceChildren();
 const say=text=>{const p=document.createElement('p');p.textContent=text;quick.append(p)};
 if(kind==='hint'){
  const hints={
   order:'Найди начало по заглавной букве и конец по знаку препинания. Затем соедини слова в небольшие группы.',
   choice:'Прочитай фразу без пропуска. Найди подлежащее и указатель времени. Какая форма подходит к ним обоим?',
   select:'Вспомни, в какой ситуации можно это сказать. Исключи два варианта с другим значением.',
   translation:'Попробуй вспомнить сцену с этим словом. Проговори его и исключи варианты, которые обозначают что-то другое.',
   meaning:'Сначала найди в тексте людей и действия. Затем проверь числа, места и отрицания в каждом варианте.',
  };
  if(active.location?.error)say('Твой вариант «'+active.location.error+'» пока не подходит. Попробуем иначе.');
  say(step.word?.pron?'Прочитай вслух '+step.word.en+' '+step.word.pron+' и сравни с озвучкой карточки.':hints[step.type]||lesson.rule.text);
 }else if(kind==='example'){
  const example=step.word?.context||lesson.rule.examples.find(e=>e.en!==step.answer&&e.en!==step.prompt&&e.ru!==step.answer&&e.en!==step.prompt?.split(' (')[0]?.replace('___',step.answer))||lesson.rule.examples[0];
  say(example.en+' — '+example.ru);
 }else{
  const pool=lesson.words.filter(w=>w.en!==step.prompt&&w.en!==step.answer&&w.ru!==step.answer);
  const words=(pool.length>1?pool:lesson.words).slice(0,4);
  const target=words[Math.floor(Math.random()*words.length)];
  say('Как перевести «'+target.en+'»?');
  const feedback=document.createElement('p');
  for(const w of words){
   const b=document.createElement('button');b.type='button';b.className='lab-btn';b.textContent=w.ru;
   b.onclick=()=>{feedback.textContent=w.ru===target.ru?'Верно! '+target.en+' — '+target.ru+'.':'Попробуй ещё раз.';b.disabled=true;};
   quick.append(b);
  }
  quick.append(feedback);
 }
}
dialog.querySelectorAll?.('[data-tip]').forEach(b=>b.onclick=()=>quickHint(b.dataset.tip));
function openChat(level,location=null){
 quick.replaceChildren();
 const lesson=location&&level.lessons[location.index];
 if(lesson){
  const key=`${level.id}:${location.index}:${location.step}`;
  if(!lessonSteps.has(key)) lessonSteps.set(key,newConversation());
  active={level:level.id,location,conversation:lessonSteps.get(key)};
  caption.textContent=`${lesson.title} · шаг ${location.step+1} из ${lesson.steps.length}`;
 }else{
  active={level:level.id,conversation:general};
  caption.textContent=staticSite?`${level.name} · ${level.lessons[0].title}. Открой Луми в уроке для помощи по его теме.`:`Учитываю твой уровень: ${level.name}.`;
 }
 renderConversation();
 if(!dialog.open) dialog.showModal();
 if(staticSite)dialog.querySelector('[data-tip]').focus();
 else if(input.disabled) dialog.querySelector('.icon-button').focus();
 else input.focus();
}

document.addEventListener('click',event=>{
 const button=event.target.closest?.('[data-ask-lumi]');
 if(!button) return;
 const {level:id,index,step}=button.dataset;
 const level=getLevel(id),location={index:Number(index),step:Number(step)};
 if(button.dataset.error) location.error=button.dataset.error;
 if(level.id===id&&level.lessons[location.index]?.steps[location.step]) openChat(level,location);
});
launcher.onclick=()=>openChat(getLevel(document.querySelector('#main')?.dataset?.level));
dialog.querySelector('.icon-button').onclick=()=>dialog.close();
input.oninput=()=>{active.conversation.draft=input.value;};
clear.onclick=()=>{
 const {conversation}=active;
 if(pending?.conversation===conversation) return;
 Object.assign(conversation,newConversation());
 renderConversation();
 input.focus?.();
};

form.onsubmit=async event=>{
 event.preventDefault();
 const question=input.value.trim();
 if(pending||!question) return;
 const {conversation,location,level}=active;
 if(staticSite){
  conversation.error='В версии GitHub Pages чат недоступен. Все упражнения и повторение работают без подключения к Луми.';
  renderConversation();return;
 }
 conversation.draft=input.value;
 conversation.error='';
 pending={conversation,question};
 renderConversation();
 const history=conversation.history.slice(-6).map(message=>({...message,content:message.content.slice(0,1000)}));
 const userMessage={role:'user',content:question};
 try{
  const response=await fetch('./api/lumi',{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({messages:[...history,userMessage],level:level||getLevel(document.querySelector('#main')?.dataset?.level).id,lesson:location}),
   signal:AbortSignal.timeout(65000),
  });
  const data=await response.json().catch(()=>({error:'Луми сейчас недоступна. Закрой чат и продолжай урок.'}));
  if(!response.ok) throw new Error(data.error||'Луми сейчас недоступен.');
  if(typeof data.reply!=='string'||!data.reply.trim()) throw new Error('Пришёл пустой ответ. Попробуй снова.');
  conversation.history.push(userMessage,{role:'assistant',content:data.reply});
  conversation.draft='';
 }catch(error){
  conversation.error=error.name==='TimeoutError'?'Ответ задержался. Попробуй снова.':error.message==='Failed to fetch'?'Нет связи с сервером. Проверь, что Wolfway запущен.':error.message;
 }finally{
  pending=null;
  renderConversation();
  if(dialog.open&&active.conversation===conversation) input.focus();
 }
};
renderConversation();
