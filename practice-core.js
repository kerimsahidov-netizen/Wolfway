import { stories, traps } from './practice-data.js';

export function makeCatalog(level, levels = [level]) {
  const entries = new Map();
  for (const l of levels.flatMap((course) => course.lessons)) {
    for (const [kind, items] of [
      ['w', l.words],
      ['e', l.rule.examples],
    ]) {
      items.forEach(({ en, ru }, n) => {
        const id = l.id + ':' + kind + n;
        entries.set(id, { id, en, ru, topic: l.module, module: l.moduleId, kind });
      });
    }
  }
  stories.forEach((s, i) =>
    s.paths.forEach((p, j) => {
      const id = 'story-' + i + '-' + j;
      entries.set(id, { id, en: p.answer, ru: p.meaning, topic: s.title, kind: 'story' });
    }),
  );
  traps.forEach(({ ru, en }, i) => {
    const id = 'trap-' + i;
    entries.set(id, { id, en, ru, topic: 'Ловушки перевода', kind: 'trap' });
  });
  return entries;
}

export function dayKey(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

export function recentDays(date = new Date()) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(date);
    d.setDate(date.getDate() + i - 6);
    return { key: dayKey(d), name: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'][d.getDay()] };
  });
}

export function restorePractice(raw, catalog) {
  const ids = (list, valid) => (Array.isArray(list) ? [...new Set(list.filter(valid))] : []);
  return {
    saved: ids(raw?.saved, (id) => catalog.has(id)),
    badges: ids(raw?.badges, (id) => catalog.has(id) && /^(story|trap)-/.test(id)),
    days: ids(raw?.days, (id) => typeof id === 'string' && /^\d{4}-\d\d-\d\d$/.test(id))
      .sort()
      .slice(-366),
    daily: typeof raw?.daily === 'string' ? raw.daily : '',
    dictation: ids(raw?.dictation, (id) => catalog.has(id)),
  };
}

export function dailySet(bank, study, completed, day = dayKey(), round = 0) {
  const seed = Number(day.replaceAll('-', '')) + round;
  const picked = new Set(
    Object.keys(study.errors)
      .filter((id) => bank.tasks.has(id))
      .slice(0, 2),
  );
  const due = new Set();
  const pool = [];
  const seen = new Set(completed);
  for (const t of bank.tasks.values()) {
    if (t.index == null || t.step.source != null) continue;
    const key = t.word?.en.toLowerCase();
    if (key && study.words[key]?.due <= Date.now() && !due.has(key) && picked.size < 4) {
      picked.add(t.id);
      due.add(key);
    }
    if (seen.size ? seen.has(t.index) : t.index === 0) pool.push(t);
  }
  // Start with a different exercise type each day, preferring neglected modules.
  const types = ['choice', 'order', 'select', 'translation', 'meaning'];
  for (let i = 0; i < 5 && picked.size < 5; i++) {
    const candidates = pool.filter((t) => t.step.type === types[(i + seed) % 5] && !picked.has(t.id));
    const strength = (t) => {
      const s = study.scores[t.module];
      return s?.total ? s.right / s.total : 0;
    };
    candidates.sort((a, b) => strength(a) - strength(b));
    if (candidates.length) {
      const weak = candidates.filter((t) => strength(t) === strength(candidates[0]));
      picked.add(weak[seed % weak.length].id);
    }
  }
  for (const t of pool) if (picked.size < 5) picked.add(t.id);
  return [...picked];
}

export const normalize = (text) =>
  text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9'а-яё]+/gi, ' ')
    .trim();

// Align words so an omission doesn't make every subsequent word look wrong.
export function compareWords(reference, attempt) {
  const parts = (s) => normalize(s).split(' ').filter(Boolean);
  const a = parts(reference),
    b = parts(attempt);
  const table = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      table[i][j] = a[i] === b[j] ? 1 + table[i + 1][j + 1] : Math.max(table[i + 1][j], table[i][j + 1]);
  let i = 0,
    j = 0;
  const diff = [];
  while (i < a.length || j < b.length) {
    if (a[i] === b[j]) {
      diff.push(['same', a[i++]]);
      j++;
    } else if (i === a.length || (j < b.length && table[i][j + 1] >= table[i + 1][j]))
      diff.push(['extra', b[j++]]);
    else diff.push(['missing', a[i++]]);
  }
  return { diff, correct: diff.every(([kind]) => kind === 'same') };
}
