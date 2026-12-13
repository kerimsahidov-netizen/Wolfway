import { report, status } from './assessment.js';

const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const action = (id, label, disabled = false) =>
  `<button type="button" class="study-button" data-study="${id}" ${disabled ? 'disabled' : ''}>${label}</button>`;
const bar = (p) => `<div class="progress-track"><span style="width:${p}%"></span></div>`;

export function moduleTrail(level, completed, next, row) {
  const done = new Set(completed);
  return (level.modules || level.units)
    .map(({ id, title, start, count }) => {
      const end = start + count,
        current = next >= start && next < end;
      const indexes = Array.from({ length: count }, (_, i) => start + i);
      const n = indexes.filter((i) => done.has(i)).length,
        p = Math.round((n / count) * 100);
      const label = n === count ? 'Пройден' : current ? 'На пути' : n ? 'Начат' : 'Закрыт';
      const checkpoint = (at) => {
        if (!level.modules)
          return at === end && n === count
            ? `<div class="checkpoint">${action('unit-' + id, 'Повторить модуль · ' + count + ' заданий')}</div>`
            : '';
        if (!indexes.slice(0, at - start).every((i) => done.has(i))) return '';
        return `<div class="checkpoint">${action('five-' + at, 'Повторить уроки ' + (at - 4) + '–' + at)}
        ${at === level.lessons.length / 2 && (next >= level.lessons.length / 2 || next < 0) ? action('half', 'Середина курса · 18 заданий') : ''}
        ${at === end ? action('module-' + id, 'Повторить модуль · 10 заданий') : ''}</div>`;
      };
      return `<details class="unit ${current ? 'active-unit' : ''}" ${current ? 'open' : ''}>
      <summary><span class="unit-no">${String(id).padStart(2, '0')}</span>
        <span class="unit-main"><strong>${title}</strong><small>${label} · ${n} из ${count} уроков</small>${bar(p)}</span>
        <b>${p}%</b><span class="chevron">⌄</span></summary>
      <div class="trail">${indexes.map((i) => row(level.lessons[i], i) + ((i + 1) % 5 === 0 || i + 1 === end ? checkpoint(i + 1) : '')).join('')}</div>
    </details>`;
    })
    .join('');
}

export function dictionary(level, study) {
  const entries = new Map();
  for (const lesson of level.lessons) {
    for (const word of lesson.words) {
      const key = word.en.toLowerCase();
      if (!entries.has(key))
        entries.set(key, { ...word, key, status: status(study.words[key]), module: lesson.module });
    }
  }
  return [...entries.values()];
}

export function studyPanel(level, study, done, profile = false) {
  const scores = Object.values(study.scores);
  const known = dictionary(level, study).filter((w) => w.status !== 'Новые');
  const due = known.filter((w) => w.status === 'Требуют повторения').length;
  const total = scores.reduce((n, s) => n + s.total, 0),
    right = scores.reduce((n, s) => n + s.right, 0);
  const mistakes = Object.keys(study.errors).length;
  const weak = level.modules.filter((m) => {
    const s = study.scores[m.id];
    return s && s.right < s.total * 0.85;
  });
  const exam = study.exam;
  return `<section class="study-panel">
    ${
      profile
        ? `<h3>Прогресс A1</h3><p>${done.length} из ${level.lessons.length} уроков · Изучено слов и выражений — ${known.length}<br>
    Верных ответов — ${total ? Math.round((right / total) * 100) + '%' : 'пока нет данных'}</p>
    <strong>Слабые темы</strong><p>${weak.map((m) => m.title).join(', ') || (total ? 'Пока нет тем ниже 85%.' : 'Появятся после практики.')}</p>`
        : `<h3>${done.length === level.lessons.length ? 'После курса A1' : 'Повторение'}</h3>`
    }
    ${action('errors', 'Повторить ошибки · ' + mistakes, !mistakes)}
    ${action('due', 'Слова на сегодня · ' + due, !due)}
    ${done.length >= level.lessons.length / 2 ? action('half', 'Повторить первую половину') : ''}
    ${action('prep', 'Разминка перед тестом · 18')}
    <hr><h3>Проверка A1</h3>
    <p>${exam?.ids.length || 90} заданий · ${(exam?.ids.length || 90) / 5} тем<br>Внутренняя оценка Wolfway. Это не сертификат CEFR.</p>
    ${action('exam', exam ? 'Продолжить · ' + exam.answers.length + '/' + exam.ids.length : study.last ? 'Пересдать проверку A1' : 'Пройти проверку A1')}
    ${study.last ? action('result', 'Последний результат') : ''}
  </section>`;
}

export function resultView(level, bank, attempt) {
  const { percent, grade, modules, errors } = report(bank, attempt);
  const strong = [],
    weak = [];
  for (const m of level.modules
    .filter((m) => modules[m.id])
    .sort((a, b) => modules[a.id].right - modules[b.id].right)) {
    const { right, total } = modules[m.id];
    const label = `${m.title} · ${right}/${total}`;
    if (right / total >= 0.85) strong.push(label);
    else weak.push(action('module-' + m.id, 'Повторить · ' + label));
  }
  return `<section class="exam-result"><span class="eyebrow">ВНУТРЕННЯЯ ПРОВЕРКА WOLFWAY</span>
    <h2>${percent}% · ${grade}</h2><p>Верно ${attempt.ids.length - errors.length} из ${attempt.ids.length}. Это учебная оценка, она не заменяет сертификат CEFR.</p>
    <h3>Сильные темы</h3><p>${strong.join('<br>') || 'Пока нет модулей без ошибок.'}</p>
    <h3>Что повторить</h3><p>${weak.length ? 'Начни с разбора ошибок. Затем повтори модули, где потеряно больше всего баллов.' : 'Все модули без ошибок. Поддерживай результат интервальным повторением слов.'}</p>
    ${weak.join('')}
    ${errors.length ? `<details><summary>Разбор ошибок · ${errors.length}</summary>${errors.map(({ answer, step, module }) => `<article><small>${level.modules[module - 1].title}</small><p>${esc(step.prompt)}</p>Твой ответ — ${esc(answer)}<br><b>Верно — ${esc(step.answer)}</b></article>`).join('')}</details>` : ''}
    ${action('exam', 'Пересдать проверку A1')}
  </section>`;
}

export function wordShelf(level, study, filter, card) {
  const words = dictionary(level, study);
  const groups = ['Требуют повторения', 'Изучаются', 'Освоены', 'Новые'];
  const selected = filter || groups.find((g) => words.some((w) => w.status === g));
  const items = words.filter((w) => w.status === selected);
  const due = groups[0] === selected && items.length;
  return `<section class="word-shelf"><h2>Словарь A1</h2><p>Сначала повтори слова, срок которых уже подошёл. После верных ответов интервалы растут от дня до месяца.</p>
    <div class="filters">${groups.map((g) => `<button type="button" data-filter="${g}" aria-pressed="${selected === g}">${g} · ${words.filter((w) => w.status === g).length}</button>`).join('')}</div>
    ${due ? action('due', 'Повторить слова · ' + Math.min(items.length, 20)) : ''}
    ${
      level.modules
        .map((m) => {
          const list = items.filter((w) => w.module === m.title);
          return list.length
            ? `<details class="word-group"><summary>${m.title} · ${list.length}</summary><div class="word-grid">${list.map(card).join('')}</div></details>`
            : '';
        })
        .join('') || '<p>В этой группе пока нет слов.</p>'
    }
  </section>`;
}
