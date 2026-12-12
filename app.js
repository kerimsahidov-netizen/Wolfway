import {levels,getLevel} from './curriculum.js';
const $=s=>document.querySelector(s);
const icons={map:'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2Zm6-2v16m6-14v16"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',book:'<path d="M12 5c-3-3-7-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-2-1-6-2-9 1Zm0 0v15"/>',arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',sound:'<path d="m3 9 4 0 5-4v14l-5-4H3Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',check:'<path d="m5 12 4 4L19 6"/>',lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',star:'<path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>'};
const icon=n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[n]||icons.star}</svg>`;
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state={name:'Путешественник',level:'A0',completed:{},onboarded:false};
let storageOK=true;
try{const saved=JSON.parse(localStorage.getItem('wolfway-v1'));if(saved){state={name:typeof saved.name==='string'?saved.name.slice(0,30):state.name,level:getLevel(saved.level).id,onboarded:saved.onboarded===true,completed:{}};for(const l of levels)state.completed[l.id]=Array.isArray(saved.completed?.[l.id])?[...new Set(saved.completed[l.id].filter(i=>Number.isInteger(i)&&i>=0&&i<l.lessons.length))]:[];}}catch{storageOK=false;}
const done=id=>state.completed[id]||[];
const total=()=>levels.reduce((n,l)=>n+done(l.id).length,0);
let page='map',session=null;
function save(){try{let saved;try{saved=JSON.parse(localStorage.getItem('wolfway-v1'));}catch{}for(const l of levels){const persisted=Array.isArray(saved?.completed?.[l.id])?saved.completed[l.id].filter(i=>Number.isInteger(i)&&i>=0&&i<l.lessons.length):[];state.completed[l.id]=[...new Set([...done(l.id),...persisted])];}localStorage.setItem('wolfway-v1',JSON.stringify(state));storageOK=true;return true;}catch{storageOK=false;return false;}}
function storageWarning(){return storageOK?'':'<p class="storage-warning" role="alert">Хранилище браузера недоступно или содержит повреждённые данные. Последние изменения доступны только в этой вкладке и могут потеряться при перезагрузке или закрытии страницы. Попробуй сохранить профиль ещё раз.</p>';}
function notify(message){$('#notice').textContent=message;setTimeout(()=>$('#notice').textContent='',6000);}
function render(){const l=getLevel(state.level),completed=done(l.id),next=l.lessons.findIndex((_,i)=>!completed.includes(i));$('#app').innerHTML=`<aside class="sidebar"><a class="brand" href="#" aria-label="Wolfway — главная"><img src="/wolf.svg" alt="">wolfway<span>®</span></a><div class="nav-label">ТВОЁ ПУТЕШЕСТВИЕ</div><nav>${[['map','map','Карта обучения'],['words','book','Мои слова'],['profile','user','Профиль']].map(([id,ic,name])=>`<button data-page="${id}" class="nav-item ${page===id?'active':''}" ${page===id?'aria-current="page"':''}>${icon(ic)}${name}${id==='map'?'<span class="nav-dot"></span>':''}</button>`).join('')}</nav><div class="sidebar-bottom"><div class="tiny-wolf"><img src="/wolf.svg" alt=""></div><b>Большой путь начинается<br>с маленького шага.</b><p>Твой волк всегда рядом.</p><span class="version">WOLFWAY · ПЕРВАЯ ГЛАВА</span></div></aside><div class="workspace"><header><span>Английский, шаг за шагом</span><div class="header-right"><span class="xp">${icon('star')} ${total()*30} XP</span><button class="level-pill" data-page="profile">${l.id==='A0'?'С нуля':l.id}<span>⌄</span></button><button class="avatar" data-page="profile" aria-label="Открыть профиль">${escape(state.name.charAt(0).toUpperCase()||'П')}</button></div></header><main id="main" data-level="${l.id}">${storageWarning()}${page==='map'?mapView(l,completed,next):page==='profile'?profileView(l):wordsView()}</main><footer><span>Маленькие шаги. Большие открытия.</span><span>Сделано для твоего темпа ♡</span></footer></div>`;
document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{page=b.dataset.page;render();});$('.brand').onclick=e=>{e.preventDefault();page='map';render();};document.querySelectorAll('[data-lesson]').forEach(b=>b.onclick=()=>startLesson(Number(b.dataset.lesson)));$('#continue')?.addEventListener('click',()=>startLesson(next<0?0:next));$('#profile-form')?.addEventListener('submit',e=>{e.preventDefault();state.name=$('#name').value.trim()||'Путешественник';state.level=$('#level').value;const saved=save();render();if(saved)notify('Профиль сохранён. Твой маршрут обновлён.');else $('#notice').textContent='';});document.querySelectorAll('[data-speak]').forEach(b=>b.onclick=()=>speak(b.dataset.speak));}
function mapView(l,completed,next){return `<section class="page-heading"><div><div class="eyebrow">ТВОЙ ПУТЬ К АНГЛИЙСКОМУ</div><h1>Каждый шаг — открытие.</h1><p>Не нужно знать всё. Достаточно начать.</p></div><span class="chapter">Глава ${String(levels.indexOf(l)+1).padStart(2,'0')} / 06</span></section><section class="hero"><div class="hero-copy"><span class="tag">${l.id==='A0'?'С САМОГО НАЧАЛА':l.id+' · '+l.name.toUpperCase()}</span><h2>${l.place}</h2><p>${l.description}.<br>Пройдём этот путь вместе?</p><button class="primary" id="continue">${next<0?'Повторить первый этап':completed.length?'Продолжить путь':'Начать путешествие'} ${icon('arrow')}</button><span class="hero-meta">${l.lessons.length} этапов <i>·</i> 3–7 минут на этап</span></div><div class="landscape" aria-hidden="true"><div class="sun"></div><div class="hill back"></div><div class="hill front"></div><span class="tree t1">♠</span><span class="tree t2">♠</span><span class="tree t3">♠</span><div class="wolf-speech">Hello, друг!</div><img class="hero-wolf" src="/wolf.svg" alt=""><span class="little-flower">✳</span></div></section><div class="below-hero"><section class="journey"><div class="section-title"><h2>Твоя тропа</h2><span>${completed.length} из ${l.lessons.length} пройдено</span></div><div class="trail">${l.lessons.map((lesson,i)=>{const isDone=completed.includes(i),open=isDone||i===next;return `<div class="trail-row ${isDone?'completed':i===next?'current':'locked'}"><div class="trail-marker">${isDone?icon('check'):open?icon('book'):icon('lock')}</div><button class="lesson-card" data-lesson="${i}" ${open?'':'disabled'}><div><span class="lesson-label">ЭТАП ${String(i+1).padStart(2,'0')}${i===next?' · ТЫ ЗДЕСЬ':''}</span><h3>${lesson.title}</h3><p>${lesson.subtitle}</p></div><span class="lesson-end">${isDone?'Повторить':open?icon('arrow'):icon('lock')}</span></button></div>`;}).join('')}</div></section><aside class="right-rail"><div class="guide-card"><span class="overline">ТВОЙ ПРОВОДНИК</span><div class="guide-heading"><img src="/wolf.svg" alt="Волк Луми"><div><h3>Это Луми</h3><span>Друг на каждом этапе</span></div></div><p>«Ошибаться — часть пути. Попробуем ещё раз, и всё получится!»</p></div><div class="progress-card"><div class="section-title"><h3>Небольшая цель</h3>${icon('star')}</div><p>Один этап сегодня —<br>на шаг ближе к свободе.</p><div class="progress-track"><span style="width:${completed.length/l.lessons.length*100}%"></span></div><span>${completed.length} / ${l.lessons.length} этапов этой главы</span></div><div class="note"><span>✦</span><p>Твой темп — правильный.<br>${storageOK?'Прогресс сохраняется в этом браузере.':'Изменения пока не сохранены.'}</p></div></aside></div>`;}
function profileView(l){return `<div class="page-heading"><div><div class="eyebrow">ТВОЯ ИСТОРИЯ</div><h1>Профиль путешественника</h1><p>Настрой путь под себя.</p></div></div><section class="profile-layout"><form id="profile-form" class="surface"><div class="profile-avatar"><img src="/wolf.svg" alt="Твой спутник Луми"></div><h2>Привет, ${escape(state.name)}!</h2><label for="name">Как тебя зовут?</label><input id="name" name="name" maxlength="30" value="${escape(state.name)}" autocomplete="given-name" required><label for="level">Твой уровень английского</label><select id="level">${levels.map(v=>`<option value="${v.id}" ${v.id===l.id?'selected':''}>${v.id==='A0'?'С нуля (до A1)':v.id+' — '+v.name}</option>`).join('')}</select><p class="field-help">При смене уровня откроется соответствующая глава. Пройденные этапы всех глав сохранятся.</p><button class="primary" type="submit">Сохранить изменения ${icon('check')}</button></form><aside class="surface stats"><span class="eyebrow">УЖЕ В ТВОЁМ РЮКЗАКЕ</span><h2>${total()*30} <small>XP</small></h2><p>${total()} пройденных этапов</p><hr><h3>Уровень ≠ этап</h3><p>Уровень — это сложность английского. Этап — маленькая тема внутри него. Начни с нуля или выбери знакомый уровень.</p><p class="field-help">Прохождение маршрута отмечает пройденные темы. Для подтверждения уровня CEFR нужна отдельная оценка навыков.</p></aside></section>`;}
function wordsView(){const words=levels.flatMap(l=>done(l.id).flatMap(i=>l.lessons[i].words));return `<div class="page-heading"><div><div class="eyebrow">ТВОИ ОТКРЫТИЯ</div><h1>Мои слова</h1><p>Всё, с чем ты познакомился на пройденных этапах.</p></div><span class="chapter">${words.length} слов и выражений</span></div>${words.length?`<div class="word-grid">${words.map(w=>`<article class="word-card"><button class="sound" data-speak="${escape(w.en)}" aria-label="Прослушать ${escape(w.en)}">${icon('sound')}</button><h2 lang="en">${escape(w.en)}</h2><p>${escape(w.ru)}</p></article>`).join('')}</div>`:`<div class="empty surface"><img src="/wolf.svg" alt="Луми ждёт тебя"><h2>Первое открытие впереди</h2><p>Пройди этап, и здесь появятся знакомые слова.</p><button class="primary" data-page="map">На тропу ${icon('arrow')}</button></div>`}`;}
function speak(text){if(!('speechSynthesis' in window)){notify('Озвучка недоступна в этом браузере.');return;}speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='en-GB';u.rate=.8;u.onerror=()=>notify('Не удалось воспроизвести звук. Проверь голоса английского языка в системе.');speechSynthesis.speak(u);}
function openModal(html){$('#modal').innerHTML=storageWarning()+html;if(!$('#modal').open)$('#modal').showModal();$('#close-modal')?.addEventListener('click',()=>$('#modal').close());}
function startLesson(index){
 const level=getLevel(state.level),lesson=level.lessons[index];
 if(!lesson||(index>0&&!done(level.id).includes(index-1)&&!done(level.id).includes(index))) return;
 session={level:level.id,index,step:0};
 prepareLessonStep(lesson.steps[0]);
 lessonRender();
}

function shuffled(items){
 const result=[...items];
 for(let i=result.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));
  [result[i],result[j]]=[result[j],result[i]];
 }
 return result;
}

function prepareLessonStep(step){
 session.selected=[];
 session.checked=false;
 const items=step.type==='order'?step.answer.split(/\s+/):step.options||[];
 session.sentenceEnd='';
 if(step.type==='order'&&step.alternates?.some(answer=>answer.split(/\s+/).at(-1)!==items.at(-1))){
  session.sentenceEnd=step.answer.match(/[.!?]$/)?.[0]||'';
  if(session.sentenceEnd) items[items.length-1]=items.at(-1).slice(0,-1);
 }
 session.options=shuffled(items);
 if(step.type==='order'&&matchesLessonAnswer(step,session.options.join(' ')+session.sentenceEnd)){
  const other=session.options.findIndex(item=>item!==session.options[0]);
  if(other>0) [session.options[0],session.options[other]]=[session.options[other],session.options[0]];
 }
}

function lessonAnswer(step){
 const selected=session.selected.map(index=>session.options[index]);
 return step.type==='order'?selected.join(' ')+session.sentenceEnd:selected[0];
}

function matchesLessonAnswer(step,answer){
 return answer===step.answer||Boolean(step.alternates?.includes(answer));
}

function lessonTask(step,rule){
 if(step.type==='rule'){
  return `<div class="lesson-rule"><p>${escape(rule.text)}</p><ul class="lesson-examples">${rule.examples.map(example=>`<li><strong lang="en">${escape(example.en)}</strong><span>${escape(example.ru)}</span></li>`).join('')}</ul></div>`;
 }
 if(step.type==='word'||step.type==='translation'){
  const word=step.word;
  return `<div class="flash-word">
   <button type="button" class="sound" id="listen" aria-label="Прослушать">${icon('sound')}</button>
   <strong lang="en">${escape(word?.en||step.prompt)}</strong>
   ${word?`${word.pron?`<span>${escape(word.pron)}</span>`:''}<p>${escape(word.ru)}</p>`:''}
  </div>`;
 }
 return `<p class="exercise-prompt">${escape(step.prompt)}</p>`;
}

function lessonChoices(step){
 if(step.type==='order'){
  const selected=session.selected.map((index,position)=>`<button type="button" data-remove-word="${position}" ${session.checked?'disabled':''} lang="en">${escape(session.options[index])}</button>`);
  const remaining=session.options.map((word,index)=>`<button type="button" data-word="${index}" ${session.checked||session.selected.includes(index)?'disabled':''} lang="en">${escape(word)}</button>`);
  const sentenceEnd=selected.length&&session.sentenceEnd?`<span>${escape(session.sentenceEnd)}</span>`:'';
  return `<div class="word-order" role="group" aria-label="Твоё предложение">${selected.join('')||'<span>Выбирай слова по порядку</span>'}${sentenceEnd}</div>
   <div class="word-bank" role="group" aria-label="Слова для предложения">${remaining.join('')}</div>`;
 }
 if(!step.options) return '';
 return `<div class="answers">${session.options.map((option,index)=>{
  const selected=session.selected.includes(index);
  const correct=session.checked&&matchesLessonAnswer(step,option);
  return `<button type="button" class="answer${selected?' selected':''}${correct?' correct':''}" data-answer="${index}" aria-pressed="${selected}" ${session.checked?'disabled':''} ${step.type==='choice'?'lang="en"':''}>${escape(option)}</button>`;
 }).join('')}</div>`;
}

const lessonHeadings={
 rule:'Разберём правило',
 word:'Посмотри, послушай, повтори',
 translation:'Выбери перевод',
 choice:'Заполни пропуск',
 order:'Собери предложение',
};

function lessonRender(focus='#lesson-step-title',keepScroll=false){
 const lesson=getLevel(session.level).lessons[session.index];
 const step=lesson.steps[session.step],count=lesson.steps.length;
 const exercise=Boolean(step.options)||step.type==='order';
 const correct=session.checked&&matchesLessonAnswer(step,lessonAnswer(step));
 const ready=step.type==='order'?session.selected.length===session.options.length:session.selected.length>0;
 const progress=Math.round(session.step/count*100);
 const modal=$('#modal'),scrollTop=keepScroll?modal.scrollTop:0;
 const feedback=correct?'Верно!':`Правильный вариант: <strong>${escape(step.answer)}</strong>. Попробуй ещё раз.`;
 openModal(`<div class="modal-top">
  <span>${escape(lesson.title)}</span>
  <button type="button" class="lesson-help" aria-haspopup="dialog" data-ask-lumi data-level="${session.level}" data-index="${session.index}" data-step="${session.step}">Спросить Луми</button>
  <button type="button" class="icon-button" id="close-modal" aria-label="Закрыть урок">${icon('close')}</button>
 </div>
 <div class="progress-track" role="progressbar" aria-label="Прогресс урока" aria-valuenow="${progress}" aria-valuemin="0" aria-valuemax="100"><span style="width:${progress}%"></span></div>
 <div class="lesson-body">
  <span class="eyebrow">${exercise?'ПРАКТИКА':'ЗНАКОМИМСЯ'} · ${session.step+1} / ${count}</span>
  <h2 tabindex="-1" id="lesson-step-title">${lessonHeadings[step.type]}</h2>
  ${lessonTask(step,lesson.rule)}
  ${lessonChoices(step)}
  ${session.checked?`<div class="feedback" role="status"><p>${feedback}</p>${step.explanation?`<p>${escape(step.explanation)}</p>`:''}</div>`:''}
  <button type="button" class="primary wide" id="next" ${exercise&&!ready?'disabled':''}>${session.checked?(correct?'Продолжить':'Повторить'):exercise?'Проверить':step.type==='rule'?'К словам':'Дальше'} ${icon('arrow')}</button>
 </div>`);
 modal.scrollTop=scrollTop;
 const listen=$('#listen');
 if(listen) listen.onclick=()=>speak(step.word?.en||step.prompt);
 document.querySelectorAll('[data-answer]').forEach(button=>button.onclick=()=>{
  session.selected=[Number(button.dataset.answer)];
  lessonRender(`[data-answer="${button.dataset.answer}"]`,true);
 });
 document.querySelectorAll('[data-word]').forEach(button=>button.onclick=()=>{
  const index=Number(button.dataset.word);
  session.selected.push(index);
  lessonRender(`[data-remove-word="${session.selected.length-1}"]`,true);
 });
 document.querySelectorAll('[data-remove-word]').forEach(button=>button.onclick=()=>{
  const [index]=session.selected.splice(Number(button.dataset.removeWord),1);
  lessonRender(`[data-word="${index}"]`,true);
 });
 $('#next').onclick=()=>{
  if(exercise&&!ready) return;
  if(exercise&&!session.checked){
   session.checked=true;
   lessonRender('#next',true);
   return;
  }
  if(exercise&&!correct){
   session.selected=[];
   session.checked=false;
   lessonRender();
   return;
  }
  session.step++;
  if(session.step===count){
   completeLesson();
   return;
  }
  prepareLessonStep(lesson.steps[session.step]);
  lessonRender();
 };
 $(focus)?.focus?.({preventScroll:true});
}
function completeLesson(){const l=getLevel(session.level),already=done(l.id).includes(session.index);if(!already){state.completed[l.id]=[...done(l.id),session.index];save();}const next=l.lessons.findIndex((_,i)=>!done(l.id).includes(i));render();openModal(`<div class="celebration"><span class="eyebrow">${next<0?'ГЛАВА ПРОЙДЕНА':'ЭТАП ПРОЙДЕН'}</span><div class="crossing"><div class="crossing-path"></div><img src="/wolf.svg" alt="Луми идёт к следующему этапу"><span>✦</span></div><h2>${next<0?'Новая вершина!':'Ты на шаг дальше!'}</h2><p>${already?'Отличное повторение. Знания становятся крепче.':'+30 XP · Новые знания в твоём рюкзаке.'}</p><p>${next<0?'Все этапы маршрута пройдены. В профиле можно выбрать сложность следующего маршрута.':'Открыт этап «'+escape(l.lessons[next].title)+'».'}</p><button class="primary wide" id="back-map">Вернуться на карту ${icon('arrow')}</button></div>`);$('#back-map').onclick=()=>{$('#modal').close();};}
function onboarding(){openModal(`<div class="welcome"><img src="/wolf.svg" alt="Луми — твой проводник"><span class="eyebrow">ДОБРО ПОЖАЛОВАТЬ В WOLFWAY</span><h2>Привет! Я Луми.</h2><p>Будем открывать английский вместе.<br>С какой точки начнём?</p><label for="start-level">Твой уровень английского</label><select id="start-level">${levels.map(l=>`<option value="${l.id}">${l.id==='A0'?'С нуля — начнём с алфавита':l.id+' — '+l.name}</option>`).join('')}</select><p class="field-help">Уровень можно изменить в профиле в любой момент.</p><button class="primary wide" id="start-journey">Отправиться в путь ${icon('arrow')}</button></div>`);$('#start-journey').onclick=()=>{state.level=$('#start-level').value;state.onboarded=true;save();$('#modal').close();render();};}
render();if(!state.onboarded)onboarding();
