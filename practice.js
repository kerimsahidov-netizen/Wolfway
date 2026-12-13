import { stories, traps } from './practice-data.js';
import {
  compareWords,
  dayKey,
  recentDays,
  makeCatalog,
  restorePractice,
  normalize,
} from './practice-core.js';

const art = {
  stories: 'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-6 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM7 9h10M7 13h6',
  echo: 'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0ZM5 11v1a7 7 0 0 0 14 0v-1M12 19v3M9 22h6',
  listen: 'M3 14v-2a9 9 0 0 1 18 0v2M3 13h4v8H5a2 2 0 0 1-2-2ZM21 13h-4v8h2a2 2 0 0 0 2-2Z',
  traps: 'M10 21V4m0 4H4L2 5l2-3h6m0 9h10l2 3-2 3H10',
  shelf: 'M6 3h12v18l-6-4-6 4ZM9 8h6M9 12h4',
  memory: 'M3 6h13v15H3ZM7 3h13v15M6 11h7M6 15h4',
};
const glyph = (k) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${art[k]}"/></svg>`;
const btn = (action, text, kind = '') =>
  `<button type="button" class="lab-btn ${kind}" data-lab="${action}">${text}</button>`;
const localize = (en, ru) =>
  `<p class="speech" lang="en">${en}</p><details class="translate"><summary>Показать перевод</summary><p>${ru}</p></details>`;

export function createPractice({
  level,
  levels = [level],
  state,
  save,
  dialog,
  esc,
  shuffle,
  render,
  isPractice,
}) {
  const catalog = makeCatalog(level, levels),
    all = [...catalog.values()];
  const data = (state.practice = restorePractice(state.practice, catalog));
  let release = () => {},
    refresh = null;
  const find = (selector) => dialog.querySelector?.(selector);
  const completed = (kind) => data.badges.filter((id) => id.startsWith(kind + '-')).length;
  function commit() {
    if (!save()) {
      const warning = find('[data-warning]');
      if (warning) warning.textContent = 'Изменения останутся в этой вкладке. Хранилище недоступно.';
    }
  }
  function mark(id) {
    if (id === 'daily') {
      data.daily = dayKey();
      id = null;
    }
    const day = dayKey();
    if (!data.days.includes(day)) data.days = [...data.days, day].slice(-366);
    if (id && !data.badges.includes(id)) data.badges.push(id);
    commit();
  }
  function bookmark(id) {
    const saved = data.saved.includes(id);
    return `<button type="button" class="pin" data-pin="${id}" aria-pressed="${saved}">${saved ? '★ В разговорнике' : '☆ В разговорник'}</button>`;
  }
  function toggle(button) {
    const id = button.dataset.pin;
    if (!catalog.has(id)) return;
    data.saved = data.saved.includes(id) ? data.saved.filter((key) => key !== id) : [id, ...data.saved];
    button.setAttribute('aria-pressed', String(data.saved.includes(id)));
    button.textContent = data.saved.includes(id) ? '★ В разговорнике' : '☆ В разговорник';
    commit();
    if (dialog.open) refresh?.();
  }

  function home() {
    const cards = [
      [
        'stories',
        'Истории с Луми',
        'Выбери реплику и измени ход разговора.',
        completed('story') + ' из 16 концовок',
      ],
      ['echo', 'Эхо', 'Запиши свой голос и сравни с образцом.', 'Запись до 15 секунд'],
      [
        'listen',
        'Диктант',
        'Услышь фразу и найди пропущенные слова.',
        data.dictation.length + ' фраз без ошибок',
      ],
      [
        'traps',
        'Ловушки перевода',
        'Поймай ошибку, которую легко перенести из русского.',
        completed('trap') + ' из 18 разобрано',
      ],
      ['memory', 'Фраза по памяти', 'Прочитай, спрячь и восстанови предложение.', 'Можно без звука'],
      [
        'shelf',
        'Мой разговорник',
        'Ищи слова и фразы, сохраняй и повторяй свои подборки.',
        data.saved.length + ' в избранном',
      ],
    ];
    return `<section class="practice">
    <div class="page-heading"><div><div class="eyebrow">МАСТЕРСКАЯ ЛУМИ · A0–C2</div><h1>Практика</h1><p>Маленькие истории и разговоры на каждый день.</p></div></div>
    <div class="camp"><div><div class="camp-days">${recentDays()
      .map(
        ({ name, key }) =>
          `<span title="${key}" aria-label="${key} ${data.days.includes(key) ? 'пройдено' : 'нет занятия'}" class="${data.days.includes(key) ? 'visited' : ''}">${name}</span>`,
      )
      .join('')}</div>
    <h2>Пятёрка дня · ${state.level}</h2><p>Пять заданий из твоих ошибок и знакомых тем.</p>
    <button class="primary" data-study="daily">${data.daily === dayKey() ? 'Ещё пять заданий' : 'Начать тренировку'} <span>→</span></button></div><img src="./wolf.svg" alt=""></div>
    ${state.level !== 'A1' && Object.keys(state.missed).some((k) => k.startsWith(state.level + ':')) ? '<button class="study-button" data-study="missed">Повторить ошибки · ' + state.level + '</button>' : ''}
    <div class="lab-cards">${cards.map(([id, title, copy, meta]) => `<button class="lab-card" data-open-lab="${id}"><span class="lab-icon">${glyph(id)}</span><b>${title}</b><span>${copy}</span><small>${meta} <i>↗</i></small></button>`).join('')}</div>
    <div class="freestyle"><h2>Любой урок · A0–C2</h2>
    <p>Выбери тему в любом порядке. Тренируйся без изменения маршрута и опыта.</p>
    <label for="free-level">Уровень</label><select id="free-level">${levels.map((l) => `<option value="${l.id}" ${l.id === state.level ? 'selected' : ''}>${l.id} · ${l.name}</option>`).join('')}</select><label for="free-lesson">Урок для тренировки</label><select id="free-lesson">
    ${freeOptions(state.level)}</select>
    <button class="primary" id="free-start">Открыть урок</button></div></section>`;
  }
  function freeOptions(code) {
    const course = levels.find((l) => l.id === code) || level;
    return (course.modules || course.units)
      .map(
        (m) =>
          `<optgroup label="${esc(m.title)}">${course.lessons
            .slice(m.start, m.start + m.count)
            .map((l, i) => `<option value="${m.start + i}">${m.start + i + 1}. ${esc(l.title)}</option>`)
            .join('')}</optgroup>`,
      )
      .join('');
  }
  function stop() {
    release();
    release = () => {};
    refresh = null;
    globalThis.speechSynthesis?.cancel();
  }
  dialog.addEventListener('close', () => {
    stop();
    if (isPractice()) render();
  });
  globalThis.addEventListener?.('pagehide', stop);
  function show(title, html, handlers = {}) {
    stop();
    dialog.innerHTML = `<div class="modal-top"><span>${title}</span><button type="button" class="icon-button" aria-label="Закрыть" data-close-lab>×</button></div>
   <div class="lab-content">${html}</div><p data-warning role="status"></p><p class="voice-error" role="status"></p>`;
    find('[data-close-lab]').onclick = () => dialog.close();
    dialog.onclick = (e) => {
      const button = e.target.closest('button');
      if (button?.dataset.pin) toggle(button);
      else if (button?.dataset.lab) handlers[button.dataset.lab]?.(button);
    };
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    find('[data-close-lab]').focus({ preventScroll: true });
  }
  function play(text, rate = 0.9) {
    const error = find('.voice-error');
    error.textContent = '';
    const unavailable = () => {
      error.textContent = 'Нет английского голоса. Можно открыть «Фразу по памяти» и заниматься без звука.';
    };
    if (!globalThis.speechSynthesis || !globalThis.SpeechSynthesisUtterance) return unavailable();
    speechSynthesis.cancel();
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = 'en-US';
    speech.rate = rate;
    speech.onerror = (e) => {
      if (!['interrupted', 'canceled'].includes(e.error)) unavailable();
    };
    speechSynthesis.speak(speech);
  }
  function storyMenu() {
    show(
      'Истории с Луми',
      `<h2>Куда отправимся?</h2><p>В каждой истории две развязки. Открой обе, выбрав разные реплики.</p>
  ${stories.map(({ title }, i) => btn(i, `${title}<small>${[0, 1].filter((j) => data.badges.includes('story-' + i + '-' + j)).length} / 2</small>`, 'path')).join('')}`,
      Object.fromEntries(stories.map((s, i) => [i, () => story(i)])),
    );
  }
  function story(i) {
    const s = stories[i];
    show(
      s.title,
      `${localize(s.en, s.ru)}${btn('play', '▶ Послушать', 'mini')}
   <h3>Как ты ответишь?</h3>
   ${s.paths.map((p, j) => btn(j, `${p.en}<small>${data.badges.includes('story-' + i + '-' + j) ? '✓ ' : ''}${p.ru}</small>`, 'path')).join('')}
   ${btn('back', 'Все истории', 'mini')}`,
      { play: () => play(s.en), back: storyMenu, 0: () => follow(i, 0), 1: () => follow(i, 1) },
    );
  }
  function follow(i, j) {
    const s = stories[i],
      p = s.paths[j],
      id = 'story-' + i + '-' + j;
    const options = shuffle([p.answer, p.wrong, p.other]);
    function pick(text, button) {
      if (text !== p.answer) {
        button.disabled = true;
        button.classList.add('miss');
        find('[data-hint]').textContent = p.hint + ' Попробуй ещё раз.';
        return;
      }
      show(
        s.title,
        `<div class="ending"><img width="78" src="./wolf.svg" alt=""><h2>Развязка ${j + 1} из 2</h2><p>${p.ending}</p></div>
     ${localize(p.answer, p.meaning)}${bookmark(id)}${btn('echo', 'Повторить вслух', 'mini')}
     ${btn('again', 'Другой путь')}${btn('back', 'Все истории', 'go')}`,
        { echo: () => drill('echo', [catalog.get(id)]), again: () => story(i), back: storyMenu },
      );
      mark(id);
    }
    show(
      s.title,
      `<p class="own-line" lang="en">${p.en}</p>${localize(p.question, p.translation)}
    ${btn('play', '▶ Послушать', 'mini')}<h3>${p.goal}</h3>
    <p role="status" data-hint></p>${options.map((text, k) => btn(k, text)).join('')}${btn('back', 'Изменить решение', 'mini')}`,
      {
        back: () => story(i),
        play: () => play(p.question),
        ...Object.fromEntries(options.map((text, k) => [k, (b) => pick(text, b)])),
      },
    );
  }
  function trapRound(queue, n = 0) {
    const index = queue[n],
      t = traps[index],
      id = 'trap-' + index;
    const options = shuffle([t.en, t.wrong]);
    function pick(text) {
      const ok = text === t.en;
      show(
        'Ловушки перевода',
        `<h2>${ok ? 'Точно!' : 'Вот где ловушка'}</h2>
      <del>${t.wrong}</del><p class="speech" lang="en">${t.en}</p><p>${t.why}</p>
      ${bookmark(id)}${btn('play', '▶ Послушать', 'mini')}
      ${btn('next', ok ? (n + 1 === queue.length ? 'Завершить' : 'Дальше') : 'Попробовать снова', 'go')}`,
        {
          play: () => play(t.en),
          next: () =>
            !ok ? trapRound(queue, n) : n + 1 === queue.length ? dialog.close() : trapRound(queue, n + 1),
        },
      );
      if (ok) mark(id);
    }
    show(
      'Ловушки перевода',
      `<span class="eyebrow">ФРАЗА ${n + 1} / ${queue.length}</span><h2>${t.ru}</h2><p>Выбери подходящий вариант.</p>${options.map((o, i) => btn(i, o)).join('')}`,
      { 0: () => pick(options[0]), 1: () => pick(options[1]) },
    );
  }

  const titles = { echo: 'Эхо', listen: 'Диктант', memory: 'Фраза по памяти' };
  function choose(mode) {
    const next = level.lessons.find((_, i) => !state.completed.A1?.includes(i))?.moduleId || 1;
    show(
      titles[mode],
      `<h2>Что тренируем?</h2>
   <label for="lab-topic">Подборка фраз</label><select id="lab-topic">
    ${data.saved.length ? '<option value="saved">Мой разговорник</option>' : ''}
    ${levels.map((l) => `<optgroup label="${l.id} · ${l.name}">${(l.modules || l.units).map((m) => `<option value="${l.id === 'A1' ? m.id : l.id + ':' + m.id}" ${l.id === state.level && m.id === (l.id === 'A1' ? next : 1) ? 'selected' : ''}>${m.id}. ${esc(m.title)}</option>`).join('')}</optgroup>`).join('')}
   </select>
   <p>${mode === 'echo' ? 'Слушай и повторяй. Можно записать себя и сравнить на слух. Микрофон нужен только для записи.' : mode === 'listen' ? 'Послушай пять фраз в обычном или медленном темпе и запиши услышанное.' : 'Запомни фразу, спрячь её и напиши по памяти. Здесь звук не нужен.'}</p>
   ${btn('start', 'Начать', 'go')}`,
      {
        start: () => {
          const choice = find('select').value;
          const pool =
            choice === 'saved'
              ? data.saved.map((id) => catalog.get(id))
              : all.filter((t) => String(t.module) === choice && t.kind === 'e');
          drill(mode, shuffle(pool).slice(0, 5));
        },
      },
    );
  }
  function drill(mode, queue, n = 0, score = 0) {
    const item = queue[n],
      last = n === queue.length - 1,
      voice = mode === 'echo',
      memory = mode === 'memory';
    const next = (point) => {
      if (point && voice) mark();
      if (last)
        show(
          titles[mode],
          `<h2>Тренировка завершена</h2><p>${voice ? 'Фраз отмечено как повторённые' : 'Верно с первой попытки'} — ${score + point} из ${queue.length}.</p>
     ${btn('again', 'Повторить эту подборку')}${btn('back', 'Выбрать тему', 'go')}`,
          { again: () => drill(mode, queue), back: () => choose(mode) },
        );
      else drill(mode, queue, n + 1, score + point);
    };
    show(
      titles[mode],
      `<span class="eyebrow">${esc(item.topic)} · ${n + 1}/${queue.length}</span>
    ${voice || memory ? `<p class="speech" lang="en" data-model>${esc(item.en)}</p><p>${esc(item.ru)}</p>` : '<h2>Что ты слышишь?</h2>'}
    ${memory ? btn('hide', 'Спрятать фразу', 'go') : btn('play', '▶ Обычно', 'mini') + btn('slow', '▶ Медленно', 'mini')}
    ${
      voice
        ? `<div class="recorder">
      <p>Запись до 15 секунд остаётся в этой вкладке. При переходе к другой фразе она удаляется.</p>
      ${btn('mic', 'Записать себя')}<p data-rec role="status"></p><audio controls hidden></audio></div>
      ${bookmark(item.id)}${btn('next', last ? 'Повторил · готово' : 'Повторил · дальше', 'go')}`
        : `<form class="dictate" ${memory ? 'hidden' : ''}>
      <label for="typed">Напиши по-английски</label>
      <textarea id="typed" lang="en" rows="3" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="400" required></textarea>
      <button class="lab-btn go" type="submit">Проверить</button>
     </form><div class="comparison" aria-live="polite"></div>`
    }
    ${btn('skip', 'Пропустить', 'mini')}${mode === 'listen' ? btn('memory', 'Без звука', 'mini') : ''}`,
      {
        play: () => play(item.en),
        slow: () => play(item.en, 0.59),
        next: () => next(1),
        skip: () => next(0),
        memory: () => drill('memory', queue, n, score),
        hide: () => {
          find('[data-model]').hidden = true;
          find('[data-lab=hide]').hidden = true;
          find('form').hidden = false;
          find('textarea').focus();
        },
      },
    );
    if (voice) {
      release = setupRecorder(find('.recorder'));
      return;
    }
    const form = find('form'),
      area = find('textarea'),
      feedback = find('.comparison');
    let first = true;
    form.onsubmit = (e) => {
      e.preventDefault();
      if (!normalize(area.value)) return area.focus();
      const { correct, diff } = compareWords(item.en, area.value);
      form.hidden = true;
      feedback.innerHTML = `<h3>${correct ? 'Точно!' : 'Сравни с образцом'}</h3>
   ${correct ? '' : '<p>Зачёркнуто лишнее, выделено пропущенное.</p><div class="diff" lang="en">' + diff.map(([op, w]) => (op === 'extra' ? '<del>' + esc(w) + '</del>' : op === 'missing' ? '<ins>' + esc(w) + '</ins>' : esc(w))).join(' ') + '</div>'}
   <p class="speech" lang="en">${esc(item.en)}</p><p>${esc(item.ru)}</p>${bookmark(item.id)}
   ${correct ? '' : btn('retry', 'Спрятать и повторить')}${btn('advance', last ? 'Подвести итог' : 'Следующая фраза', 'go')}`;
      find('[data-lab=skip]').hidden = true;
      if (correct) {
        if (!memory && !data.dictation.includes(item.id)) data.dictation.push(item.id);
        mark();
      } else
        find('[data-lab=retry]').onclick = () => {
          feedback.replaceChildren();
          form.hidden = false;
          first = false;
          area.value = '';
          area.focus();
        };
      find('[data-lab=advance]').onclick = () => next(Number(first && correct));
      feedback.querySelector('[data-lab]')?.focus();
    };
  }

  function shelf() {
    let savedOnly = data.saved.length > 0,
      limit = 20;
    show(
      'Мой разговорник',
      `<label for="lab-query">Поиск на русском или английском</label>
   <input id="lab-query" type="search" placeholder="Например, посылка или parcel">
   ${btn('all', 'Все фразы', 'mini')}${btn('saved', 'Избранное', 'mini')}
   <div data-tools></div><div class="lab-list"></div>`,
      {
        all: () => {
          savedOnly = false;
          limit = 20;
          refresh();
        },
        saved: () => {
          savedOnly = true;
          limit = 20;
          refresh();
        },
        more: () => {
          limit += 20;
          refresh();
        },
        export: () => {
          const blob = new Blob(
            [
              data.saved
                .map((id) => {
                  const { en, ru } = catalog.get(id);
                  return en + ' — ' + ru;
                })
                .join('\n'),
            ],
            { type: 'text/plain;charset=utf-8' },
          );
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'Wolfway-phrases.txt';
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        },
        quiz: () => drill('memory', shuffle(data.saved.map((id) => catalog.get(id))).slice(0, 5)),
        audio: (b) => play(catalog.get(b.dataset.id).en),
      },
    );
    const input = find('#lab-query');
    refresh = () => {
      const q = normalize(input.value);
      const matches = (savedOnly ? data.saved.map((id) => catalog.get(id)) : all).filter((t) =>
        normalize(t.en + ' ' + t.ru).includes(q),
      );
      find('[data-lab=saved]').setAttribute('aria-pressed', String(savedOnly));
      find('[data-lab=all]').setAttribute('aria-pressed', String(!savedOnly));
      find('[data-lab=saved]').textContent = 'Избранное · ' + data.saved.length;
      find('[data-tools]').innerHTML = data.saved.length
        ? btn('quiz', 'Повторить избранное', 'mini') + btn('export', 'Скачать TXT', 'mini')
        : '';
      find('.lab-list').innerHTML =
        matches
          .slice(0, limit)
          .map(
            (
              t,
            ) => `<article><small>${esc(t.topic)}</small><b lang="en">${esc(t.en)}</b><span>${esc(t.ru)}</span>
       <button class="lab-btn mini" data-lab="audio" data-id="${t.id}" aria-label="Прослушать ${esc(t.en)}">▶</button>${bookmark(t.id)}</article>`,
          )
          .join('') +
        (matches.length > limit
          ? btn('more', 'Показать ещё')
          : !matches.length
            ? '<p>Здесь пока пусто. Попробуй поиск по всем фразам.</p>'
            : '');
    };
    input.oninput = () => {
      limit = 20;
      if (input.value) savedOnly = false;
      refresh();
    };
    refresh();
  }
  function open(mode) {
    if (mode === 'stories') return storyMenu();
    if (mode === 'shelf') return shelf();
    if (mode === 'traps') {
      const queue = shuffle(traps.map((_, i) => i)).sort(
        (a, b) => Number(data.badges.includes('trap-' + a)) - Number(data.badges.includes('trap-' + b)),
      );
      return trapRound(queue.slice(0, 5));
    }
    choose(mode);
  }
  function restoreExternal(raw) {
    Object.assign(data, restorePractice(raw, catalog));
  }
  return { freeOptions, home, open, mark, bookmark, toggle, restoreExternal };
}

// No recording starts until the learner explicitly presses the button.
function setupRecorder(box) {
  const button = box.querySelector('[data-lab=mic]'),
    status = box.querySelector('[data-rec]'),
    audio = box.querySelector('audio');
  let stream,
    recorder,
    url,
    timer,
    disposed = false;
  function free() {
    clearTimeout(timer);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
  }
  function stop() {
    if (recorder?.state === 'recording') recorder.stop();
    free();
  }
  if (!navigator.mediaDevices?.getUserMedia || !globalThis.MediaRecorder) {
    status.textContent = 'Запись недоступна. Можно слушать образец и повторять вслух.';
    button.disabled = true;
  }
  button.onclick = async () => {
    if (recorder?.state === 'recording') {
      stop();
      return;
    }
    button.disabled = true;
    globalThis.speechSynthesis?.cancel();
    audio.pause();
    status.textContent = 'Ожидаю разрешения на микрофон…';
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (disposed) {
        free();
        return;
      }
      const chunks = [];
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onstop = () => {
        free();
        if (disposed) return;
        if (url) URL.revokeObjectURL(url);
        if (chunks.length) {
          url = URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType }));
          audio.src = url;
          audio.hidden = false;
          status.textContent = 'Послушай запись. Сравни ритм и ударения с образцом.';
        } else status.textContent = 'Звук не записан. Попробуй ещё раз.';
        button.textContent = 'Записать заново';
        button.disabled = false;
      };
      recorder.start();
      timer = setTimeout(stop, 15000);
      button.textContent = 'Остановить запись';
      button.disabled = false;
      status.textContent = 'Идёт запись…';
    } catch {
      free();
      button.disabled = false;
      status.textContent = 'Микрофон недоступен. Ты можешь повторять фразы без записи.';
    }
  };
  return () => {
    disposed = true;
    stop();
    audio.pause();
    audio.removeAttribute('src');
    if (url) URL.revokeObjectURL(url);
  };
}
