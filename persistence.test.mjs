import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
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
  let blocked=writeFails;
  const context=vm.createContext({levels,getLevel,
    document:{querySelector:node,querySelectorAll:()=>[]},
    localStorage:{
      getItem(){if(readFails)throw Error('Storage blocked');return JSON.stringify(storage.value);},
      setItem(key,value){if(blocked)throw Error('Quota exceeded');storage.value=JSON.parse(value);}
    },setTimeout:()=>0
  });
  vm.runInContext(readFileSync(new URL('./app.js',import.meta.url),'utf8').replace(/^import[^\n]+\n/,''),context);
  return {node,run:code=>vm.runInContext(code,context),unblock(){blocked=false;},stored:()=>storage.value};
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
