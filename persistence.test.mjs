import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createPractice} from './practice.js';
import {dailySet} from './practice-core.js';
import * as assessment from './assessment.js';
import * as views from './study-view.js';
import {levels,getLevel} from './curriculum.js';

// Small DOM stand-in: exercises the application's real handlers and rendered
// markup without adding a browser dependency; this does not verify browser layout.
function boot({readFails=false,writeFails=false,storage={value:null}}={}) {
  const nodes=new Map();
  const node=selector=>{
    if(!nodes.has(selector))nodes.set(selector,{
      innerHTML:'',textContent:'',value:'',open:false,handlers:{},
      addEventListener(type,handler){this.handlers[type]=handler;},
      showModal(){this.open=true;},close(){this.open=false;}
    });
    return nodes.get(selector);
  };
  const querySelectorAll=selector=>{
    const attribute=selector.match(/^\[(data-(?:answer|word|remove-word))\]$/)?.[1];
    if(!attribute) return [];
    return [...node('#modal').innerHTML.matchAll(new RegExp(attribute+'="(\\d+)"','g'))].map(([,value])=>{
      const button=node('['+attribute+'="'+value+'"]');
      button.dataset={[attribute.slice(5).replace(/-w/,'W')]:value};
      return button;
    });
  };
  let blocked=writeFails;
  const context=vm.createContext({createPractice,dailySet,levels,getLevel,...assessment,...views,
    document:{querySelector:node,querySelectorAll},
    localStorage:{
      getItem(){if(readFails)throw Error('Storage blocked');return JSON.stringify(storage.value);},
      setItem(key,value){if(blocked)throw Error('Quota exceeded');storage.value=JSON.parse(value);}
    },setTimeout:()=>0
  });
  vm.runInContext(readFileSync(new URL('./app.js',import.meta.url),'utf8').replace(/^import[^;]+;\s*/gm,''),context);
  return {node,run:code=>vm.runInContext(code,context),unblock(){blocked=false;},stored:()=>storage.value};
}

function selectSentence(app,answer,removeFirstWord=false){
  const bank=Array.from(app.run('session.options'));
  const sentenceEnd=app.run('session.sentenceEnd');
  const words=answer.slice(0,answer.length-sentenceEnd.length).split(/\s+/);
  for(const [position,word] of words.entries()){
    const index=bank.indexOf(word);
    assert.ok(index>=0,`${word} must have a tile for ${answer}`);
    const button=app.node('[data-word="'+index+'"]');
    button.onclick();
    if(removeFirstWord&&position===0){
      app.node('[data-remove-word="0"]').onclick();
      assert.equal(app.run('session.selected.length'),0);
      button.onclick();
    }
    bank[index]=null;
  }
}

test('failed profile save retains warning across navigation and does not claim success',()=>{
  const app=boot({writeFails:true});
  app.run("page='profile';render()");
  app.node('#name').value='Анна';
  app.node('#level').value='A1';
  app.node('#profile-form').handlers.submit({preventDefault(){}});
  assert.equal(app.node('#notice').textContent,'');
  assert.match(app.node('#app').innerHTML,/class="storage-warning"/);
  app.run("page='words';render()");
  assert.match(app.node('#app').innerHTML,/class="storage-warning"/);
  assert.equal(app.stored(),null);
});

test('lesson completion shows failure inside the modal and on the map',()=>{
  const app=boot({writeFails:true});
  app.run('startLesson(0);completeLesson()');
  assert.match(app.node('#modal').innerHTML,/class="storage-warning" role="alert"/);
  assert.match(app.node('#app').innerHTML,/class="storage-warning"/);
  assert.equal(app.run('total()'),1);
  app.run('startLesson(1)');
  assert.match(app.node('#modal').innerHTML,/class="storage-warning"/);
});

test('failed onboarding save stays visible after the dialog closes',()=>{
  const app=boot({writeFails:true});
  app.node('#start-level').value='A0';
  app.node('#start-journey').onclick();
  assert.equal(app.node('#modal').open,false);
  assert.match(app.node('#app').innerHTML,/class="storage-warning"/);
});

test('storage read errors are visible inside onboarding',()=>{
  const app=boot({readFails:true});
  assert.match(app.node('#modal').innerHTML,/class="storage-warning"/);
});

test('a later successful save persists all session progress and clears warnings',()=>{
  const app=boot({writeFails:true});
  app.run('startLesson(0);completeLesson()');
  assert.equal(app.run('save()'),false);
  app.unblock();
  assert.equal(app.run('save()'),true);
  app.run('render();startLesson(1)');
  assert.doesNotMatch(app.node('#app').innerHTML,/class="storage-warning"/);
  assert.doesNotMatch(app.node('#modal').innerHTML,/class="storage-warning"/);
  assert.deepEqual(app.stored().completed.A0,[0]);
});

test('a stale tab saving its profile preserves stages completed in another tab',()=>{
  const storage={value:null};
  const first=boot({storage}),second=boot({storage});
  first.run('startLesson(0);completeLesson()');
  second.run("page='profile';render()");
  second.node('#name').value='Анна';
  second.node('#level').value='A1';
  second.node('#profile-form').handlers.submit({preventDefault(){}});
  assert.deepEqual(storage.value.completed.A0,[0]);
  assert.equal(storage.value.level,'A1');
  second.run('startLesson(0);completeLesson()');
  first.run('startLesson(1);completeLesson()');
  assert.deepEqual(storage.value.completed.A0,[0,1]);
  assert.deepEqual(storage.value.completed.A1,[0]);
  const reloaded=boot({storage});
  assert.equal(reloaded.run('total()'),3);
});

test('all routes retain their expected depth and every lesson can be completed through the exercise buttons',()=>{
  const minimums={A0:120,A1:180,A2:130,B1:130,B2:123,C1:123,C2:120};
  for(const level of levels){
    assert.ok(level.lessons.length>=minimums[level.id]);
    const app=boot({storage:{value:{level:level.id,onboarded:true,completed:{}}}});
    const lessonMarkup=()=>app.node('#modal').innerHTML;
    const next=()=>app.node('#next').onclick();
    const options=()=>Array.from(app.run('session.options'));
    for(const [index,lesson] of level.lessons.entries()){
      app.run('startLesson('+index+')');
      assert.match(lessonMarkup(),/Разберём правило/);
      assert.ok(lesson.rule.examples.length>=2,level.id+' '+lesson.title+' needs two worked examples');
      assert.deepEqual(lesson.practice.map(step=>step.type),['choice','order']);
      assert.match(lesson.steps.at(-1).answer,/ /);
      for(const [position,step] of lesson.steps.entries()){
        assert.equal(app.run('session.step'),position);
        assert.match(lessonMarkup(),new RegExp('data-step="'+position+'"'));
        if(step.options){
          const valid=options().indexOf(step.answer);
          assert.ok(valid>=0&&new Set(step.options).size>=3);
          if(step.type==='choice'){
            assert.match(lessonMarkup(),/Заполни пропуск/);
            assert.doesNotMatch(lessonMarkup(),/lesson-rule/);
          }
          app.node('[data-answer="'+valid+'"]').onclick();
        }
        if(step.type==='order'){
          assert.match(lessonMarkup(),/Собери предложение/);
          assert.notEqual(options().join(' ')+app.run('session.sentenceEnd'),step.answer);
          selectSentence(app,step.answer,true);
        }
        next();
        if(step.options||step.type==='order'){
          assert.match(lessonMarkup(),/Верно!/);
          next();
        }
      }
      assert.equal(app.stored().completed[level.id].length,index+1);
      assert.match(lessonMarkup(),index===level.lessons.length-1?/Все этапы маршрута пройдены/:/Открыт этап/);
    }
    assert.equal(app.stored().level,level.id);
  }
});

test('existing A2 progress unlocks lesson four, while a wrong gap answer keeps the learner on the exercise',()=>{
  const app=boot({storage:{value:{level:'A2',onboarded:true,completed:{A2:[0,1,2]}}}});
  const markup=()=>app.node('#modal').innerHTML;
  assert.match(app.node('#app').innerHTML,/3 из 130 пройдено/);
  app.node('#continue').handlers.click();
  assert.match(markup(),/Past Simple: правильные глаголы/);
  const lesson=getLevel('A2').lessons[3];
  for(const step of lesson.steps){
    if(step.type==='choice') break;
    if(step.type==='translation'){
      const valid=app.run('session.options').indexOf(step.answer);
      app.node('[data-answer="'+valid+'"]').onclick();
      app.node('#next').onclick();
    }
    app.node('#next').onclick();
  }
  const position=app.run('session.step');
  const step=lesson.steps[position];
  assert.equal(step.type,'choice');
  const wrong=app.run('session.options').findIndex(option=>option!==step.answer);
  app.node('[data-answer="'+wrong+'"]').onclick();
  app.node('#next').onclick();
  assert.match(markup(),/Попробуй ещё раз/);
  app.node('#next').onclick();
  assert.equal(app.run('session.step'),position);
  assert.equal(app.run('session.selected.length'),0);
  assert.deepEqual(app.stored().completed.A2,[0,1,2]);
});

test('the superlative exercise compares a room with a group of ten rooms',()=>{
  const index=2;
  const lesson=getLevel('A2').lessons[index];
  const position=lesson.steps.findIndex(step=>step.type==='choice');
  const app=boot({storage:{value:{level:'A2',onboarded:true,completed:{A2:[0,1]}}}});
  app.run(`startLesson(${index});session.step=${position};
    prepareLessonStep(getLevel(session.level).lessons[session.index].steps[session.step]);lessonRender();`);
  assert.match(app.node('#modal').innerHTML,/Of the ten rooms in the building, this one is the ___\./);
  const select=option=>{
    const optionIndex=app.run(`session.options.indexOf('${option}')`);
    app.node('[data-answer="'+optionIndex+'"]').onclick();
    app.node('#next').onclick();
  };
  select('bigger');
  assert.match(app.node('#modal').innerHTML,/Попробуй ещё раз/);
  app.node('#next').onclick();
  select('biggest');
  assert.match(app.node('#modal').innerHTML,/Верно!/);
});

test('sentence building accepts authored equivalents through the word buttons',()=>{
  const examples=[
    ['A1','Как часто?','She listens to music often.'],
    ['A2','For и since','She has worked for six months here.'],
    ['A2','Will: решение сейчас','I will later call you.'],
    ['B1','Что произошло раньше?','By the time I called her, she already had heard the news.'],
    ['B1','Сделать что-то самому','The children themselves dressed before breakfast.'],
    ['C1','Критикуем вывод, сохраняя диалог','That observation does not alone justify such a broad conclusion.'],
  ];
  for(const [level,title,answer] of examples){
    const index=getLevel(level).lessons.findIndex(lesson=>lesson.title===title);
    const completed=Array.from({length:index},(_,i)=>i);
    const app=boot({storage:{value:{level,routeVersion:2,onboarded:true,completed:{[level]:completed}}}});
    app.run(`startLesson(${index});
      const currentLesson=getLevel(session.level).lessons[session.index];
      session.step=currentLesson.steps.length-1;
      prepareLessonStep(currentLesson.steps[session.step]);lessonRender();`);
    if(title==='For и since'){
      selectSentence(app,'She has here worked six months for.');
      app.node('#next').onclick();
      assert.match(app.node('#modal').innerHTML,/Попробуй ещё раз/);
      app.node('#next').onclick();
    }
    selectSentence(app,answer);
    app.node('#next').onclick();
    assert.match(app.node('#modal').innerHTML,/Верно!/);
    app.node('#next').onclick();
    assert.deepEqual(app.stored().completed[level],[...completed,index]);
  }
});

test('translation practice checks contextual vocabulary with distinct meanings',()=>{
  const examples=[
    ['A2','Фон и событие','ring','the phone rang','телефон зазвонил'],
    ['B1','Сделать что-то самому','on your own','get dressed','одеваться'],
  ];
  for(const [level,title,ambiguousPrompt,prompt,answer] of examples){
    const index=getLevel(level).lessons.findIndex(lesson=>lesson.title===title);
    const lesson=getLevel(level).lessons[index];
    const position=lesson.steps.findIndex(step=>step.type==='translation'&&step.prompt===prompt);
    assert.ok(position>=0);
    assert.ok(!lesson.steps.some(step=>step.type==='translation'&&step.prompt===ambiguousPrompt));
    const completed=Array.from({length:index},(_,i)=>i);
    const app=boot({storage:{value:{level,routeVersion:2,onboarded:true,completed:{[level]:completed}}}});
    app.run(`startLesson(${index});session.step=${position};
      prepareLessonStep(getLevel(session.level).lessons[session.index].steps[session.step]);lessonRender();`);
    assert.ok(app.node('#modal').innerHTML.includes(prompt));
    const valid=app.run('session.options').indexOf(answer);
    assert.ok(valid>=0);
    app.node('[data-answer="'+valid+'"]').onclick();
    app.node('#next').onclick();
    assert.match(app.node('#modal').innerHTML,/Верно!/);
  }
});

test('legacy A1 marks follow the original lesson titles and a partial lesson resumes',()=>{
 const storage={value:{level:'A1',onboarded:true,completed:{A1:[0,1,29,30,-1]}}};
 const app=boot({storage});
 assert.deepEqual(Array.from(app.run("done('A1').map(i=>beginner.lessons[i].title)")),['О себе','В кафе','Кому принадлежит вещь?']);
 app.run('startLesson(0)');
 app.node('#next').onclick();
 assert.equal(storage.value.routeVersion,2);
 const second=boot({storage});
 second.run('startLesson(0)');
 assert.equal(second.run('session.step'),1);
 assert.equal(second.run('total()'),3);
 assert.deepEqual(Array.from(second.run("done('A1')")),storage.value.completed.A1);
});

test('exam submission records failures once, can be resumed and supports a fresh attempt',()=>{
 const storage={value:{level:'A1',onboarded:true,completed:{}}};
 let app=boot({storage});
 app.run("startStudy('exam')");
 for(let i=0;i<90;i++){
  if(i===7){
   app=boot({storage});app.run("startStudy('exam')");
   assert.equal(app.run('session.step'),7);
  }
  const step=app.run('currentTask().step');
  if(step.type==='order')selectSentence(app,step.answer);
  else{
   const index=Array.from(app.run('session.options')).findIndex(s=>i===0?s!==step.answer:s===step.answer);
   app.node('[data-answer="'+index+'"]').onclick();
  }
  app.node('#next').onclick();
 }
 assert.match(app.node('#modal').innerHTML,/98%/);
 assert.equal(Object.keys(storage.value.study.errors).length,1);
 assert.equal(storage.value.study.exam,null);
 assert.equal(app.run('total()'),0);
 app.run("startStudy('exam')");
 assert.equal(app.run('session.step'),0);
 assert.equal(storage.value.study.last.answers.length,90);
});

test('free practice on the last lesson does not alter route, level or unfinished lesson',()=>{
 const storage={value:{level:'B1',onboarded:true,routeVersion:2,completed:{A1:[0]},resume:{index:1,step:2}}};
 const app=boot({storage});
 app.run('startLesson(179,true)');
 assert.match(app.node('#modal').innerHTML,/Расскажи о походе/);
 app.node('#next').onclick();
 app.run('completeLesson()');
 assert.deepEqual(storage.value.completed.A1,[0]);
 assert.equal(storage.value.level,'B1');
 assert.deepEqual(storage.value.resume,{index:1,step:2});
 assert.equal(storage.value.practice.days.length,1);
});

test('daily five counts activity once and awards no route credit',()=>{
 const storage={value:{level:'A1',onboarded:true,routeVersion:2,completed:{}}};
 const app=boot({storage});
 app.run("startStudy('daily')");
 for(let i=0;i<5;i++){
  const step=app.run('currentTask().step');
  if(step.type==='order')selectSentence(app,step.answer);
  else{
   const index=Array.from(app.run('session.options')).indexOf(step.answer);
   app.node('[data-answer="'+index+'"]').onclick();
  }
  app.node('#next').onclick();app.node('#next').onclick();
 }
 assert.match(app.node('#modal').innerHTML,/Пятёрка дня пройдена/);
 assert.equal(storage.value.practice.days.length,1);
 assert.equal(storage.value.practice.daily,storage.value.practice.days[0]);
 assert.equal(app.run('total()'),0);
});

test('C2 daily reviews prioritise actual mistakes and do not move the learner on the map',()=>{
 const storage={value:{level:'C2',onboarded:true,routeVersion:2,completed:{C2:[0]},missed:{'C2:0:4':true}}};
 const app=boot({storage});
 app.run("startStudy('daily')");
 assert.equal(app.run('session.level'),'C2');
 assert.equal(app.run('session.ids.length'),5);
 assert.equal(app.run('currentTask().position'),4);
 for(let i=0;i<5;i++){
  const step=app.run('currentTask().step');
  if(step.type==='order')selectSentence(app,step.answer);
  else{
   const index=Array.from(app.run('session.options')).indexOf(step.answer);
   app.node('[data-answer="'+index+'"]').onclick();
  }
  app.node('#next').onclick();app.node('#next').onclick();
 }
 assert.deepEqual(storage.value.missed,{});
 assert.deepEqual(storage.value.completed.C2,[0]);
 app.run("startStudy('unit-1')");
 assert.equal(app.run('session.ids.length'),10);
});
