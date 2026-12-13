import { createAccounts, mergeProgress } from './accounts.js';
import { createPractice } from './practice.js';
import { dailySet } from './practice-core.js';
import { levels, getLevel } from './curriculum.js';
import { buildBank, restore, recordAnswer, matches, reviewIds, makeExam, status } from './assessment.js';
import { moduleTrail, studyPanel, resultView, wordShelf } from './study-view.js';
const beginner = getLevel('A1'),
  bank = buildBank(beginner);
let filter = '';
const $ = (s) => document.querySelector(s);
const icons = {
  lab: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.6 5.4L8 16l2.6-5.4z"/>',
  map: '<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2Zm6-2v16m6-14v16"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
  book: '<path d="M12 5c-3-3-7-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-2-1-6-2-9 1Zm0 0v15"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  sound: '<path d="m3 9 4 0 5-4v14l-5-4H3Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  star: '<path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
};
const icon = (n) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[n] || icons.star}</svg>`;
const escape = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
let state = {
  name: 'Путешественник',
  level: 'A0',
  completed: {},
  missed: {},
  onboarded: false,
  routeVersion: 2,
  study: restore(bank),
};
const accounts = globalThis.location
  ? createAccounts(() => JSON.parse(JSON.stringify(state)))
  : {
      read: () => JSON.parse(localStorage.getItem('wolfway-v1')),
      write: (v) => localStorage.setItem('wolfway-v1', JSON.stringify(v)),
      changed() {},
      panel: () => '',
      signedIn: () => false,
    };
let storageOK = true;
function restorePositions(raw) {
  const positions = {};
  for (const level of levels) {
    const p = raw?.[level.id];
    if (Number.isInteger(p?.index) && Number.isInteger(p?.step) && level.lessons[p.index]?.steps[p.step])
      positions[level.id] = p;
  }
  return positions;
}
function reviewKey(level, index, position) {
  return level + ':' + index + ':' + position;
}
function restoreMissed(raw) {
  const out = {};
  for (const k of Object.keys(raw || {})) {
    if (!/^(A0|A2|B1|B2|C1|C2):\d+:\d+$/.test(k)) continue;
    const [id, index, position] = k.split(':');
    if (getLevel(id).lessons[index]?.steps[position]?.answer) out[k] = true;
  }
  return out;
}
function readCompleted(saved, level) {
  const list = saved?.completed?.[level.id];
  if (!Array.isArray(list)) return [];
  return [
    ...new Set(
      list
        .filter(Number.isInteger)
        .map((i) =>
          level.modules && saved.routeVersion !== 2 ? level.lessons.findIndex((l) => l.legacy === i) : i,
        )
        .filter((i) => i >= 0 && i < level.lessons.length),
    ),
  ];
}
try {
  const saved = accounts.read();
  if (saved) {
    if (typeof saved.name === 'string') state.name = saved.name.slice(0, 30);
    state.level = getLevel(saved.level).id;
    state.onboarded = saved.onboarded === true;
    state.study = restore(bank, saved.study);
    state.practice = saved.practice;
    state.positions = restorePositions(saved.positions);
    state.missed = restoreMissed(saved.missed);
    const resume = saved.resume;
    if (
      Number.isInteger(resume?.index) &&
      Number.isInteger(resume?.step) &&
      beginner.lessons[resume.index]?.steps[resume.step]
    )
      state.resume = resume;
    for (const level of levels) state.completed[level.id] = readCompleted(saved, level);
    // Imported lesson marks only establish exposure, never mastery.
    if (saved.routeVersion !== 2) {
      for (const i of state.completed.A1) {
        const legacy = beginner.lessons[i];
        for (const word of legacy.words.slice(0, legacy.originalCount))
          state.study.words[word.en.toLowerCase()] = { stage: 0, due: 0 };
      }
    }
  }
} catch {
  storageOK = false;
}
const done = (id) => state.completed[id] || [];
const total = () => levels.reduce((n, l) => n + done(l.id).length, 0);
let page = 'map',
  session = null;
let lastStudy = JSON.stringify(state.study);
function save(importing = false) {
  try {
    let saved;
    try {
      saved = accounts.read();
    } catch {}
    for (const l of levels) state.completed[l.id] = [...new Set([...done(l.id), ...readCompleted(saved, l)])];
    if (!importing && saved?.study && JSON.stringify(state.study) === lastStudy)
      state.study = restore(bank, saved.study);
    if (!importing && saved?.practice && JSON.stringify(state.practice) === lastPractice)
      practice.restoreExternal(saved.practice);
    accounts.write(state);
    accounts.changed();
    lastStudy = JSON.stringify(state.study);
    lastPractice = JSON.stringify(state.practice);
    storageOK = true;
    return true;
  } catch {
    storageOK = false;
    return false;
  }
}
function storageWarning() {
  return storageOK
    ? ''
    : '<p class="storage-warning" role="alert">Хранилище браузера недоступно или содержит повреждённые данные. Последние изменения доступны только в этой вкладке и могут потеряться при перезагрузке или закрытии страницы. Попробуй сохранить профиль ещё раз.</p>';
}
function notify(message) {
  $('#notice').textContent = message;
  setTimeout(() => ($('#notice').textContent = ''), 6000);
}
let dailyRound = 0;
const practice = createPractice({
  level: beginner,
  levels,
  state,
  save,
  dialog: $('#studio'),
  esc: escape,
  shuffle: shuffled,
  render,
  isPractice: () => page === 'practice',
});
let lastPractice = JSON.stringify(state.practice);
function render() {
  const launcher = $('.lumi-launcher');
  const l = getLevel(state.level),
    completed = done(l.id),
    next = l.lessons.findIndex((_, i) => !completed.includes(i));
  $('#app').innerHTML =
    `<aside class="sidebar"><a class="brand" href="#" aria-label="Wolfway — главная"><img src="./wolf.svg" alt="">wolfway<span>®</span></a><div class="nav-label">ТВОЁ ПУТЕШЕСТВИЕ</div><nav>${[
      ['map', 'map', 'Карта обучения'],
      ['practice', 'lab', 'Практика'],
      ['words', 'book', 'Мои слова'],
      ['profile', 'user', 'Профиль'],
    ]
      .map(
        ([id, ic, name]) =>
          `<button data-page="${id}" class="nav-item ${page === id ? 'active' : ''}" ${page === id ? 'aria-current="page"' : ''}>${icon(ic)}${name}${id === 'map' ? '<span class="nav-dot"></span>' : ''}</button>`,
      )
      .join(
        '',
      )}</nav><div class="sidebar-bottom"><div class="tiny-wolf"><img src="./wolf.svg" alt=""></div><b>Большой путь начинается<br>с маленького шага.</b><p>Твой волк всегда рядом.</p><span class="version">WOLFWAY · ПЕРВАЯ ГЛАВА</span></div></aside><div class="workspace"><header><span>Английский, шаг за шагом</span><div class="header-right">${accounts.signedIn() ? '<button class="account-link" data-page="profile" data-sync-status>' + escape(accounts.status()) + '</button>' : '<button class="account-link" data-auth="login">Войти</button>'}<span class="xp">${icon('star')} ${total() * 30} XP</span><button class="level-pill" data-page="profile">${l.id === 'A0' ? 'С нуля' : l.id}<span>⌄</span></button><button class="avatar" data-page="profile" aria-label="Открыть профиль">${escape(state.name.charAt(0).toUpperCase() || 'П')}</button></div></header><main id="main" data-level="${l.id}">${storageWarning()}${page === 'map' ? mapView(l, completed, next) : page === 'profile' ? profileView(l) : page === 'practice' ? practice.home() : wordsView()}</main><footer><span>Маленькие шаги. Большие открытия.</span><span>Сделано для твоего темпа ♡</span></footer></div>`;
  if (launcher) $('.sidebar nav')?.append?.(launcher);
  bindStudy($('#app'));
  $('#free-level')?.addEventListener(
    'change',
    (e) => ($('#free-lesson').innerHTML = practice.freeOptions(e.target.value)),
  );
  $('#free-start')?.addEventListener('click', () =>
    startLesson(Number($('#free-lesson').value), true, $('#free-level').value),
  );
  document
    .querySelectorAll('[data-open-lab]')
    .forEach((b) => (b.onclick = () => practice.open(b.dataset.openLab)));
  document.querySelectorAll('[data-filter]').forEach(
    (b) =>
      (b.onclick = () => {
        filter = b.dataset.filter;
        render();
      }),
  );
  $('#change-level')?.addEventListener('click', () => {
    $('#level').focus();
    $('#level').showPicker?.();
  });
  document.querySelectorAll('[data-page]').forEach(
    (b) =>
      (b.onclick = () => {
        page = b.dataset.page;
        render();
        globalThis.scrollTo?.(0, 0);
      }),
  );
  $('.brand').onclick = (e) => {
    e.preventDefault();
    page = 'map';
    render();
  };
  document
    .querySelectorAll('[data-lesson]')
    .forEach((b) => (b.onclick = () => startLesson(Number(b.dataset.lesson))));
  $('#continue')?.addEventListener('click', () => startLesson(next < 0 ? 0 : next));
  $('#export-progress')?.addEventListener('click', () => {
    const link = document.createElement('a');
    link.download = 'Wolfway-progress.json';
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify({ wolfway: 1, progress: state })], { type: 'application/json' }),
    );
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  });
  $('#import-progress')?.addEventListener('click', () => $('#progress-file').click());
  $('#progress-file')?.addEventListener('change', importProgress);
  $('#profile-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    state.name = $('#name').value.trim() || 'Путешественник';
    state.level = $('#level').value;
    const saved = save();
    render();
    if (saved) notify('Профиль сохранён. Твой маршрут обновлён.');
    else $('#notice').textContent = '';
  });
  document.querySelectorAll('[data-speak]').forEach((b) => (b.onclick = () => speak(b.dataset.speak)));
}
function mapView(l, completed, next) {
  const row = (lesson, i) => {
    const isDone = completed.includes(i),
      open = isDone || i === next;
    return `<div class="trail-row ${isDone ? 'completed' : i === next ? 'current' : 'locked'}"><div class="trail-marker">${isDone ? icon('check') : open ? icon('book') : icon('lock')}</div><button class="lesson-card" data-lesson="${i}" ${open ? '' : 'disabled'}><div><span class="lesson-label">ЭТАП ${String(i + 1).padStart(2, '0')}${i === next ? ' · ТЫ ЗДЕСЬ' : ''}</span><h3>${lesson.title}</h3><p>${lesson.subtitle}</p></div><span class="lesson-end">${isDone ? 'Повторить' : open ? icon('arrow') : icon('lock')}</span></button></div>`;
  };
  return `<section class="page-heading"><div><div class="eyebrow">ТВОЙ ПУТЬ К АНГЛИЙСКОМУ</div><h1>Каждый шаг — открытие.</h1><p>Не нужно знать всё. Достаточно начать.</p></div><span class="chapter">Глава ${String(levels.indexOf(l) + 1).padStart(2, '0')} / ${String(levels.length).padStart(2, '0')}</span></section><section class="hero"><div class="hero-copy"><span class="tag">${l.id === 'A0' ? 'С САМОГО НАЧАЛА' : l.id + ' · ' + l.name.toUpperCase()}</span><h2>${l.place}</h2><p>${l.description}.<br>Пройдём этот путь вместе?</p><button class="primary" id="continue">${next < 0 ? 'Повторить первый этап' : completed.length || (l.modules ? state.resume : state.positions?.[l.id])?.index === next ? 'Продолжить путь' : 'Начать путешествие'} ${icon('arrow')}</button><button class="quick-lab" data-page="practice">Практика ${icon('lab')}</button><span class="hero-meta">${l.lessons.length} этапов <i>·</i> ${(l.modules || l.units).length + ' модулей'}</span></div><div class="landscape" aria-hidden="true"><div class="sun"></div><div class="hill back"></div><div class="hill front"></div><span class="tree t1">♠</span><span class="tree t2">♠</span><span class="tree t3">♠</span><div class="wolf-speech">Hello, друг!</div><img class="hero-wolf" src="./wolf.svg" alt=""><span class="little-flower">✳</span></div></section><div class="below-hero"><section class="journey"><div class="section-title"><h2>Твоя тропа</h2><span>${completed.length} из ${l.lessons.length} пройдено</span></div>${l.modules || l.units ? moduleTrail(l, completed, next, row) : `<div class="trail">${l.lessons.map(row).join('')}</div>`}</section><aside class="right-rail">${l.modules ? studyPanel(l, state.study, completed) : ''}<div class="guide-card"><span class="overline">ТВОЙ ПРОВОДНИК</span><div class="guide-heading"><img src="./wolf.svg" alt="Волк Луми"><div><h3>Это Луми</h3><span>Друг на каждом этапе</span></div></div><p>«Ошибаться — часть пути. Попробуем ещё раз, и всё получится!»</p></div><div class="progress-card"><div class="section-title"><h3>Небольшая цель</h3>${icon('star')}</div><p>Один этап сегодня —<br>на шаг ближе к свободе.</p><div class="progress-track"><span style="width:${(completed.length / l.lessons.length) * 100}%"></span></div><span>${completed.length} / ${l.lessons.length} этапов этой главы</span></div><div class="note"><span>✦</span><p>Твой темп — правильный.<br>${storageOK ? (accounts.signedIn() ? 'Состояние синхронизации смотри в профиле.' : 'Прогресс сохраняется в этом браузере.') : 'Изменения пока не сохранены.'}</p></div></aside></div>`;
}
async function importProgress(event) {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    if (file.size > 500000) throw Error();
    const { wolfway, progress: p } = JSON.parse(await file.text());
    if (
      wolfway !== 1 ||
      p?.routeVersion !== 2 ||
      !p.completed ||
      !levels.some((l) => l.id === p.level) ||
      typeof p.name !== 'string'
    )
      throw Error();
    const incoming = {
      ...p,
      study: restore(bank, p.study),
      positions: restorePositions(p.positions),
      resume: restorePositions({ A1: p.resume }).A1,
    };
    const merged = mergeProgress(null, incoming, state);
    // A backup may have been imported before. Count each answer only once.
    for (const [id, score] of Object.entries(merged.study.scores)) {
      const a = incoming.study.scores[id],
        b = state.study.scores[id];
      merged.study.scores[id] = a && (!b || a.total > b.total) ? a : b;
    }
    if (
      !confirm('Объединить пройденные этапы и избранное? Имя, уровень и текущий урок будут взяты из файла.')
    )
      return;
    applyProgress(merged);
    const ok = save(true);
    render();
    if (ok) notify('Прогресс загружен.');
  } catch {
    notify('Не удалось прочитать файл прогресса Wolfway.');
  }
}
function profileView(l) {
  return `<div class="page-heading"><div><div class="eyebrow">ТВОЯ ИСТОРИЯ</div><h1>Профиль путешественника</h1><p>Настрой путь под себя.</p></div></div>${accounts.panel()}<details class="backup"><summary>Перенести прогресс через файл</summary><p>Скачай профиль, уроки и избранное и открой файл на другом устройстве. В файле есть имя и учебная история. Храни его у себя.</p><button class="study-button" id="export-progress">Скачать прогресс</button><button class="study-button" id="import-progress">Загрузить из файла</button><input id="progress-file" type="file" accept=".json,application/json" hidden></details><section class="profile-layout"><form id="profile-form" class="surface"><div class="profile-avatar"><img src="./wolf.svg" alt="Твой спутник Луми"></div><h2>Привет, ${escape(state.name)}!</h2><label for="name">Как тебя зовут?</label><input id="name" name="name" maxlength="30" value="${escape(state.name)}" autocomplete="given-name" required><label for="level">Твой уровень английского</label><select id="level">${levels.map((v) => `<option value="${v.id}" ${v.id === l.id ? 'selected' : ''}>${v.id === 'A0' ? 'С нуля (до A1)' : v.id + ' — ' + v.name}</option>`).join('')}</select><p class="field-help">При смене уровня откроется соответствующая глава. Пройденные этапы всех глав сохранятся.</p><button class="primary" type="submit">Сохранить изменения ${icon('check')}</button></form><aside class="surface stats"><span class="eyebrow">УЖЕ В ТВОЁМ РЮКЗАКЕ</span><h2>${total() * 30} <small>XP</small></h2><p>${total()} пройденных этапов</p><hr><h3>Текущий уровень · ${l.id}</h3>
<button class="study-button" id="change-level">Изменить уровень</button>
${studyPanel(beginner, state.study, done('A1'), true)}<h3>Уровень и уроки</h3><p>Уровень — это сложность английского. Этап — маленькая тема внутри него. Начни с нуля или выбери знакомый уровень.</p><p class="field-help">Прохождение маршрута отмечает пройденные темы. Для подтверждения уровня CEFR нужна отдельная оценка навыков.</p></aside></section>`;
}
function wordsView() {
  const card = (w) =>
    `<article class="word-card"><button class="sound" data-speak="${escape(w.en)}" aria-label="Прослушать ${escape(w.en)}">${icon('sound')}</button><h2 lang="en">${escape(w.en)}</h2>${w.pron ? escape(w.pron) : ''}<p>${escape(w.ru)}</p></article>`;
  const others = levels
    .filter((l) => l.id !== 'A1')
    .flatMap((l) => done(l.id).flatMap((i) => l.lessons[i].words));
  const shelf = wordShelf(beginner, state.study, filter, card);
  const rest = others.length
    ? `<h2>Другие уровни</h2><div class="word-grid">${others.map(card).join('')}</div>`
    : '';
  return (
    '<div class="page-heading"><h1>Мои слова</h1><button class="primary" data-open-lab="shelf">Мой разговорник</button></div>' +
    (state.level === 'A1' ? shelf + rest : rest + shelf)
  );
}
function speak(text) {
  if (!('speechSynthesis' in window)) {
    notify('Озвучка недоступна в этом браузере.');
    return;
  }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = state.level === 'A1' ? 'en-US' : 'en-GB';
  u.rate = 0.8;
  u.onerror = () => notify('Не удалось воспроизвести звук. Проверь голоса английского языка в системе.');
  speechSynthesis.speak(u);
}
function openModal(html) {
  $('#modal').innerHTML = storageWarning() + html;
  if (!$('#modal').open) $('#modal').showModal();
  $('#close-modal')?.addEventListener('click', () => $('#modal').close());
  bindStudy($('#modal'));
}
function startLesson(index, free = false, chosen = 'A1') {
  const level = free ? getLevel(chosen) : getLevel(state.level),
    lesson = level.lessons[index];
  if (
    !lesson ||
    (!free && index > 0 && !done(level.id).includes(index - 1) && !done(level.id).includes(index))
  )
    return;
  const position = level.id === 'A1' ? state.resume : state.positions?.[level.id];
  const step = !free && position?.index === index ? position.step : 0;
  session = { level: level.id, index, step, mode: free ? 'free' : 'lesson' };
  prepareLessonStep(lesson.steps[step]);
  lessonRender();
}

function shuffled(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function prepareLessonStep(step) {
  session.error = '';
  session.selected = [];
  session.checked = false;
  const items = step.type === 'order' ? step.answer.split(/\s+/) : step.options || [];
  session.sentenceEnd = '';
  if (
    step.type === 'order' &&
    step.alternates?.some((answer) => answer.split(/\s+/).at(-1) !== items.at(-1))
  ) {
    session.sentenceEnd = step.answer.match(/[.!?]$/)?.[0] || '';
    if (session.sentenceEnd) items[items.length - 1] = items.at(-1).slice(0, -1);
  }
  session.options = shuffled(items);
  if (step.type === 'order' && matchesLessonAnswer(step, session.options.join(' ') + session.sentenceEnd)) {
    const other = session.options.findIndex((item) => item !== session.options[0]);
    if (other > 0)
      [session.options[0], session.options[other]] = [session.options[other], session.options[0]];
  }
}

function lessonAnswer(step) {
  const selected = session.selected.map((index) => session.options[index]);
  return step.type === 'order' ? selected.join(' ') + session.sentenceEnd : selected[0];
}

function matchesLessonAnswer(step, answer) {
  return matches(step, answer);
}

function lessonTask(step, rule) {
  if (step.type === 'rule') {
    return `<div class="lesson-rule">${rule.correction ? `<strong>Цель · ${escape(getLevel(session.level).lessons[session.index].goal)}</strong>` : ''}<p>${escape(rule.text)}</p><ul class="lesson-examples">${rule.examples.map((example) => `<li><strong lang="en">${escape(example.en)}</strong><span>${escape(example.ru)}</span></li>`).join('')}</ul>${rule.correction ? `<div class="correction"><b>Частая ошибка</b><del lang="en">${escape(rule.correction[0])}</del><strong lang="en">${escape(rule.correction[1])}</strong></div>` : ''}</div>`;
  }
  if (step.type === 'word' || step.type === 'translation') {
    const word = step.word;
    return `<div class="flash-word">
   <button type="button" class="sound" id="listen" aria-label="Прослушать">${icon('sound')}</button>
   <strong lang="en">${escape(word?.en || step.prompt)}</strong>
   ${word ? `${word.pron ? `<span>${escape(word.pron)}</span>` : ''}<p>${escape(word.ru)}</p>${word.context && word.context.en !== word.en ? `<div class="word-context"><b lang="en">${escape(word.context.en)}</b><span>${escape(word.context.ru)}</span></div>` : ''}` : ''}
  </div>`;
  }
  return `<p class="exercise-prompt">${escape(step.prompt)}</p>`;
}

function lessonChoices(step) {
  if (step.type === 'order') {
    const selected = session.selected.map(
      (index, position) =>
        `<button type="button" data-remove-word="${position}" ${session.checked ? 'disabled' : ''} lang="en">${escape(session.options[index])}</button>`,
    );
    const remaining = session.options.map(
      (word, index) =>
        `<button type="button" data-word="${index}" ${session.checked || session.selected.includes(index) ? 'disabled' : ''} lang="en">${escape(word)}</button>`,
    );
    const sentenceEnd =
      selected.length && session.sentenceEnd ? `<span>${escape(session.sentenceEnd)}</span>` : '';
    return `<div class="word-order" role="group" aria-label="Твоё предложение">${selected.join('') || '<span>Выбирай слова по порядку</span>'}${sentenceEnd}</div>
   <div class="word-bank" role="group" aria-label="Слова для предложения">${remaining.join('')}</div>`;
  }
  if (!step.options) return '';
  return `<div class="answers">${session.options
    .map((option, index) => {
      const selected = session.selected.includes(index);
      const correct = session.checked && matchesLessonAnswer(step, option);
      return `<button type="button" class="answer${selected ? ' selected' : ''}${correct ? ' correct' : ''}" data-answer="${index}" aria-pressed="${selected}" ${session.checked ? 'disabled' : ''} ${step.type === 'choice' ? 'lang="en"' : ''}>${escape(option)}</button>`;
    })
    .join('')}</div>`;
}

const lessonHeadings = {
  rule: 'Разберём правило',
  word: 'Посмотри, послушай, повтори',
  translation: 'Выбери перевод',
  choice: 'Заполни пропуск',
  select: 'Выбери английский вариант',
  meaning: 'Какой перевод передаёт смысл?',
  reading: 'Прочитай и ответь',
  dialogue: 'Выбери ответ собеседника',
  order: 'Собери предложение',
};

function lessonRender(focus = '#lesson-step-title', keepScroll = false) {
  const task = currentTask();
  const lesson = getLevel(session.level).lessons[task.index];
  const step = task.step,
    count = session.ids?.length ?? lesson.steps.length;
  const exam = session.mode === 'exam';
  const exercise = Boolean(step.options) || step.type === 'order';
  const correct = session.checked && matchesLessonAnswer(step, lessonAnswer(step));
  const ready =
    step.type === 'order' ? session.selected.length === session.options.length : session.selected.length > 0;
  const progress = Math.round((session.step / count) * 100);
  const modal = $('#modal'),
    scrollTop = keepScroll ? modal.scrollTop : 0;
  const feedback = correct
    ? 'Верно!'
    : `Правильный вариант: <strong>${escape(step.answer)}</strong>. Попробуй ещё раз.`;
  openModal(`<div class="modal-top">
  <span>${escape(session.label || lesson.title)}</span>
  ${exam || !lesson ? '' : `<button type="button" class="lesson-help" aria-haspopup="dialog" data-ask-lumi data-level="${session.level}" data-index="${task.index}" data-step="${task.position}" data-error="${escape(session.error)}">Спросить Луми</button>`}
  <button type="button" class="icon-button" id="close-modal" aria-label="Закрыть урок">${icon('close')}</button>
 </div>
 <div class="progress-track" role="progressbar" aria-label="Прогресс урока" aria-valuenow="${progress}" aria-valuemin="0" aria-valuemax="100"><span style="width:${progress}%"></span></div>
 <div class="lesson-body">
  <span class="eyebrow">${exam ? 'ПРОВЕРКА A1' : step.source != null ? 'ВСПОМИНАЕМ' : exercise ? 'ПРАКТИКА' : 'ЗНАКОМИМСЯ'} · ${session.step + 1} / ${count}</span>
  <h2 tabindex="-1" id="lesson-step-title">${lessonHeadings[step.type]}</h2>
  ${lessonTask(step, lesson?.rule)}
  ${step.type === 'word' && lesson?.id ? practice.bookmark(lesson.id + ':w' + (task.position - 1)) : ''}
  ${lessonChoices(step)}
  ${session.checked ? `<div class="feedback" role="status"><p>${feedback}</p>${step.explanation ? `<p>${escape(step.explanation)}</p>` : ''}</div>` : ''}
  <button type="button" class="primary wide" id="next" ${exercise && !ready ? 'disabled' : ''}>${exam ? 'Ответить' : session.checked ? (correct ? 'Продолжить' : 'Повторить') : exercise ? 'Проверить' : step.type === 'rule' ? 'К словам' : 'Дальше'} ${icon('arrow')}</button>
 </div>`);
  modal.scrollTop = scrollTop;
  const pin = $('#modal [data-pin]');
  if (pin) pin.onclick = () => practice.toggle(pin);
  const listen = $('#listen');
  if (listen) listen.onclick = () => speak(step.word?.en || step.prompt);
  document.querySelectorAll('[data-answer]').forEach(
    (button) =>
      (button.onclick = () => {
        session.selected = [Number(button.dataset.answer)];
        lessonRender(`[data-answer="${button.dataset.answer}"]`, true);
      }),
  );
  document.querySelectorAll('[data-word]').forEach(
    (button) =>
      (button.onclick = () => {
        const index = Number(button.dataset.word);
        session.selected.push(index);
        lessonRender(`[data-remove-word="${session.selected.length - 1}"]`, true);
      }),
  );
  document.querySelectorAll('[data-remove-word]').forEach(
    (button) =>
      (button.onclick = () => {
        const [index] = session.selected.splice(Number(button.dataset.removeWord), 1);
        lessonRender(`[data-word="${index}"]`, true);
      }),
  );
  $('#next').onclick = () => {
    if (exercise && !ready) return;
    if (exercise && !session.checked) {
      const answer = lessonAnswer(step);
      if (session.level === 'A1') {
        recordAnswer(state.study, task, answer, session.mode);
        if (exam) {
          const attempt = state.study.exam;
          if (!attempt || attempt.answers.length !== session.step || attempt.ids[session.step] !== task.id) {
            $('#modal').close();
            render();
            notify('Проверка обновилась на другом устройстве. Открой её заново.');
            return;
          }
          attempt.answers.push(answer);
          if (attempt.answers.length === count) {
            state.study.last = attempt;
            state.study.exam = null;
            save();
            render();
            showResult();
            return;
          }
          save();
          advance();
          return;
        }
        save();
      }
      if (session.level !== 'A1') {
        const k = reviewKey(session.level, task.index, task.position);
        if (!matches(step, answer)) {
          state.missed[k] = true;
          session.wrong ??= new Set();
          session.wrong.add(k);
        } else if (session.ids && !session.wrong?.has(k)) delete state.missed[k];
        save();
      }
      if (!matches(step, answer)) session.error = answer;
      session.checked = true;
      lessonRender('#next', true);
      return;
    }
    if (exercise && !correct) {
      session.selected = [];
      session.checked = false;
      lessonRender();
      return;
    }
    advance();
  };
  $(focus)?.focus?.({ preventScroll: true });
}
function currentTask() {
  if (session.ids)
    return session.level === 'A1' ? bank.tasks.get(session.ids[session.step]) : session.ids[session.step];
  const { level, index, step: position } = session;
  const lesson = getLevel(level).lessons[index];
  return level === 'A1'
    ? (bank.tasks.get(lesson.id + ':' + position) ?? { index, position, step: lesson.steps[position] })
    : { index, position, step: lesson.steps[position] };
}

function advance() {
  session.step++;
  if (session.ids && session.step === session.ids.length) {
    if (session.mode === 'daily') practice.mark('daily');
    else if (session.level !== 'A1') practice.mark();
    render();
    openModal(`<div class="celebration"><img src="./wolf.svg" width="100" alt=""><h2>${session.mode === 'daily' ? 'Пятёрка дня пройдена!' : 'Повторение завершено'}</h2>
   <p>Заданий пройдено — ${session.step}. В списке ошибок осталось ${session.level === 'A1' ? Object.keys(state.study.errors).length : missedCount(session.level)}.</p>
   <button id="close-modal" class="primary">Готово</button></div>`);
    return;
  }
  if (!session.ids && session.step === getLevel(session.level).lessons[session.index].steps.length) {
    completeLesson();
    return;
  }
  if (session.mode === 'lesson' && !done(session.level).includes(session.index)) {
    const pos = { index: session.index, step: session.step };
    if (session.level === 'A1') state.resume = pos;
    else (state.positions ??= {})[session.level] = pos;
    save();
  }
  prepareLessonStep(currentTask().step);
  lessonRender();
}

function bindStudy(root) {
  root
    .querySelectorAll?.('[data-study]')
    .forEach((button) => (button.onclick = () => startStudy(button.dataset.study)));
}
function showResult() {
  openModal(
    `<div class="modal-top"><span>Результат A1</span><button aria-label="Закрыть" class="icon-button" id="close-modal">${icon('close')}</button></div>${resultView(beginner, bank, state.study.last)}`,
  );
  $('#modal').scrollTop = 0;
}

function missedCount(level) {
  return Object.keys(state.missed).filter((k) => k.startsWith(level + ':')).length;
}
function routeReview(level, mode, n) {
  const tasks = [];
  const seen = new Set(done(level.id));
  const unit = level.units[n - 1];
  level.lessons.forEach((lesson, index) => {
    const pool = [];
    lesson.steps.forEach((step, position) => {
      if (!step.answer) return;
      const missed = !!state.missed[reviewKey(level.id, index, position)];
      if (
        mode === 'unit'
          ? index >= unit.start && index < unit.start + unit.count
          : missed || (mode === 'daily' && (seen.size ? seen.has(index) : index === 0))
      )
        pool.push({ index, position, step, missed });
    });
    const ordered = shuffled(pool).sort((a, b) => Number(b.missed) - Number(a.missed));
    if (mode === 'unit') tasks.push(...ordered.slice(0, 1));
    else tasks.push(...ordered);
  });
  const ids = shuffled(tasks)
    .sort((a, b) => Number(b.missed) - Number(a.missed))
    .slice(0, mode === 'daily' ? 5 : 20);
  if (!ids.length) return;
  const label = mode === 'unit' ? unit.title : mode === 'daily' ? 'Пятёрка дня' : 'Повторить ошибки';
  session = { mode, ids, level: level.id, step: 0, label: level.id + ' · ' + label };
  prepareLessonStep(currentTask().step);
  lessonRender();
}
function startStudy(action) {
  const [mode, param] = action.split('-'),
    n = Number(param);
  let ids,
    label = 'Повторение',
    step = 0;
  const { study } = state;
  if (state.level !== 'A1' && ['daily', 'unit', 'missed'].includes(mode))
    return routeReview(getLevel(state.level), mode, n);
  if (mode === 'result') return showResult();
  if (mode === 'exam') {
    study.exam ??= makeExam(bank);
    ids = study.exam.ids;
    step = study.exam.answers.length;
    label = 'Итоговая проверка A1';
    save();
  } else if (mode === 'daily') {
    ids = dailySet(bank, study, done('A1'), undefined, dailyRound++);
    label = 'Пятёрка дня';
  } else if (mode === 'errors') {
    ids = Object.keys(study.errors);
    label = 'Повторить ошибки';
  } else if (mode === 'due') {
    const due = new Map();
    for (const task of bank.tasks.values()) {
      const key = task.word?.en.toLowerCase();
      if (
        key &&
        task.step.source == null &&
        status(study.words[key]) === 'Требуют повторения' &&
        !due.has(key)
      )
        due.set(key, task.id);
    }
    ids = Array.from(due.values()).slice(0, 20);
    label = 'Слова на сегодня';
  } else if (mode === 'five') ids = reviewIds(bank, n - 5, n);
  else if (mode === 'half')
    ids = Array.from(
      { length: beginner.modules.length },
      (_, i) => reviewIds(bank, i * 5 + (i % 5), i * 5 + (i % 5) + 1)[0],
    );
  else if (mode === 'prep')
    ids = beginner.modules.map(({ start }, i) => reviewIds(bank, start + (i % 10), start + (i % 10) + 1)[0]);
  else if (mode === 'module') {
    const m = beginner.modules[n - 1];
    label = m.title;
    ids = reviewIds(bank, m.start, m.start + m.count);
  }
  if (!ids?.length) {
    render();
    return;
  }
  session = { mode, ids, level: 'A1', step, label };
  prepareLessonStep(currentTask().step);
  lessonRender();
}

function recap(lesson, next, already) {
  const end = session.index + 1;
  const unlocked = !already && next === end && end % 10 === 0;
  const completed = done('A1');
  const batch =
    end % 5 === 0 && Array.from({ length: 5 }, (_, i) => end - 1 - i).every((i) => completed.includes(i));
  return `<div class="recap">
  ${unlocked ? `<strong class="new-unit">Открыт модуль · ${beginner.lessons[next].module}</strong>` : ''}
  <h3>Вспомни ещё раз</h3>
  <p>${escape(lesson.rule.text)}</p><b lang="en">${escape(lesson.rule.examples[0].en)}</b><p>${escape(lesson.rule.examples[0].ru)}</p>
  ${batch ? `<button class="study-button" data-study="five-${end}">Повторить пять уроков</button>` : ''}
  ${batch && end % 10 === 0 ? `<button class="study-button" data-study="module-${lesson.moduleId}">Повторить модуль</button>` : ''}
  ${next === beginner.lessons.length / 2 ? '<button class="study-button" data-study="half">Середина курса · повторить</button>' : ''}
  ${next < 0 ? studyPanel(beginner, state.study, completed) : ''}
 </div>`;
}

function completeLesson() {
  if (session.mode === 'free') {
    practice.mark();
    render();
    const lesson = getLevel(session.level).lessons[session.index];
    openModal(
      `<div class="celebration"><img src="./wolf.svg" width="95" alt=""><h2>Тренировка завершена</h2><p>${escape(lesson.title)}</p><p>${escape(lesson.rule.text)}</p><button id="close-modal" class="primary">К практике</button></div>`,
    );
    return;
  }
  const l = getLevel(session.level),
    already = done(l.id).includes(session.index);
  if (state.positions?.[l.id]?.index === session.index) delete state.positions[l.id];
  practice.mark();
  if (l.modules && state.resume?.index === session.index) delete state.resume;
  if (!already) state.completed[l.id] = [...done(l.id), session.index];
  if (l.modules || !already) save();
  const next = l.lessons.findIndex((_, i) => !done(l.id).includes(i));
  render();
  openModal(
    `<div class="celebration"><span class="eyebrow">${next < 0 ? 'ГЛАВА ПРОЙДЕНА' : 'ЭТАП ПРОЙДЕН'}</span><div class="crossing"><div class="crossing-path"></div><img src="./wolf.svg" alt="Луми идёт к следующему этапу"><span>✦</span></div><h2>${next < 0 ? 'Новая вершина!' : 'Ты на шаг дальше!'}</h2><p>${already ? 'Отличное повторение. Знания становятся крепче.' : '+30 XP · Новые знания в твоём рюкзаке.'}</p><p>${next < 0 ? 'Все этапы маршрута пройдены. В профиле можно выбрать сложность следующего маршрута.' : 'Открыт этап «' + escape(l.lessons[next].title) + '».'}</p>${l.modules ? recap(l.lessons[session.index], next, already) : ''}<button class="primary wide" id="back-map">Вернуться на карту ${icon('arrow')}</button></div>`,
  );
  $('#back-map').onclick = () => {
    $('#modal').close();
    if (l.modules || l.units) $('.active-unit')?.scrollIntoView?.({ block: 'start' });
  };
}
function onboarding() {
  openModal(
    `<div class="welcome"><img src="./wolf.svg" alt="Луми — твой проводник"><span class="eyebrow">ДОБРО ПОЖАЛОВАТЬ В WOLFWAY</span><h2>Привет! Я Луми.</h2><p>Будем открывать английский вместе.<br>С какой точки начнём?</p><label for="start-level">Твой уровень английского</label><select id="start-level">${levels.map((l) => `<option value="${l.id}">${l.id === 'A0' ? 'С нуля — начнём с алфавита' : l.id + ' — ' + l.name}</option>`).join('')}</select><p class="field-help">Уровень можно изменить в профиле в любой момент.</p><button class="primary wide" id="start-journey">${accounts.signedIn() ? 'Отправиться в путь' : 'Продолжить как гость'} ${icon('arrow')}</button>
  ${accounts.signedIn() ? '' : `<div class="auth-start"><button data-auth="register">Регистрация</button><button data-auth="login">Войти</button></div><p class="field-help">Гостевой прогресс можно перенести через файл в профиле.</p>`}</div>`,
  );
  $('#start-journey').onclick = () => {
    state.level = $('#start-level').value;
    state.onboarded = true;
    save();
    $('#modal').close();
    render();
  };
}
render();
$('#modal').addEventListener('close', () => {
  if (session?.level === 'A1' && $('#modal').querySelector?.('.lesson-body')) render();
});
if (!state.onboarded) onboarding();
accounts.start?.(applyProgress);
function applyProgress(incoming) {
  if (!incoming) return;
  for (const level of levels) state.completed[level.id] = readCompleted(incoming, level);
  state.study = restore(bank, incoming.study);
  state.positions = restorePositions(incoming.positions);
  state.missed = restoreMissed(incoming.missed);
  state.resume = restorePositions({ A1: incoming.resume }).A1;
  state.name = typeof incoming.name === 'string' ? incoming.name.slice(0, 30) : state.name;
  state.level = getLevel(incoming.level).id;
  state.onboarded = !!incoming.onboarded;
  practice.restoreExternal(incoming.practice);
  lastPractice = JSON.stringify(state.practice);
  lastStudy = JSON.stringify(state.study);
  if (!$('#modal').open && !$('#studio').open && !$('#auth').open && !document.activeElement?.closest('form'))
    render();
}
