import { scenes } from './a1-scenes.js';
import { route } from './a1-data.js';
import { pronunciation } from './a1-sounds.js';

const pair = (line) => {
  const [en, ru] = line.split('=');
  return { en, ru };
};

function parseLesson(line, originals, module, position) {
  const [name, detail, vocabulary, text] = line.split('|');
  const legacy = name.startsWith('@') ? Number(name.slice(1)) : null;
  const old = originals[legacy];
  const title = old?.title ?? name;
  const goal = old ? detail : name;
  const words = [
    ...(old?.words || []),
    ...vocabulary.split(',').map((entry) => {
      const space = entry.indexOf(' ');
      return { en: entry.slice(0, space).replaceAll('_', ' '), ru: entry.slice(space + 1) };
    }),
  ].map((w) => ({ ...w, pron: pronunciation[w.en] }));
  const [marked, ...rest] = text.split(';').map(pair);
  const marker = marked.en.match(/\[([^\]]+)\]/);
  const options = marker?.[1].split('/');
  const first = old ? marked : { ...marked, en: marked.en.replace(marker[0], options[0]) };
  const examples = [...(old?.rule.examples || []), first, ...rest];
  const rule = { title, text: old?.rule.text ?? detail, examples };
  const practice = old?.practice ?? [
    {
      type: 'choice',
      prompt: marked.en.replace(marker[0], '___') + ' (' + first.ru + ')',
      options,
      answer: options[0],
      explanation: rule.text,
    },
    { type: 'order', prompt: rest[1].ru, answer: rest[1].en },
  ];
  const [gap] = practice;
  const mistake = gap.options.find((option) => option !== gap.answer);
  rule.correction = [mistake, gap.answer].map((value) => gap.prompt.replace('___', value).split(' (')[0]);
  const id = 'a1-' + module.id + '-' + position;
  return {
    id,
    originalCount: old?.words.length ?? 0,
    module: module.title,
    moduleId: module.id,
    legacy,
    title,
    goal,
    subtitle: old
      ? goal
      : words
          .slice(0, 3)
          .map((w) => w.en)
          .join(' · '),
    words,
    rule,
    practice,
  };
}

function vocabularyStep(words, index) {
  const word = words[index];
  const choices = [
    ...new Set([word.ru, ...words.slice(index + 1).map((w) => w.ru), ...words.map((w) => w.ru)]),
  ].slice(0, 3);
  return { type: 'translation', prompt: word.en, options: choices, answer: word.ru };
}

export function buildRoute(originals) {
  const lessons = [],
    modules = [];
  for (const block of route
    .trim()
    .slice(1)
    .split(/\r?\n#/)) {
    const [title, ...lines] = block.trim().split(/\r?\n/);
    const module = { id: modules.length + 1, title, start: lessons.length, count: lines.length };
    modules.push(module);
    lines.forEach((line, i) => lessons.push(parseLesson(line, originals, module, i + 1)));
  }
  if (scenes.length !== lessons.length) throw Error('Неполные тексты A1');
  lessons.forEach((lesson, i) => {
    lesson.scene = pair(scenes[i]);
  });
  const contexts = new Map();
  const tokens = (s) =>
    s
      .toLowerCase()
      .replaceAll('’', "'")
      .replace(/[.,!?]/g, '');
  for (const { rule, practice } of lessons) {
    for (const example of [...rule.examples, { en: practice[1].answer, ru: practice[1].prompt }]) {
      const parts = tokens(example.en).split(' ');
      for (let i = 0; i < parts.length; i++) {
        for (let n = 1; n <= Math.min(5, parts.length - i); n++) {
          const key = parts.slice(i, i + n).join(' ');
          if (!contexts.has(key) && key !== tokens(example.en)) contexts.set(key, example);
        }
      }
    }
  }
  lessons.forEach((lesson, i) => {
    const {
      words,
      rule: { examples },
      practice: [gap, order],
    } = lesson;
    for (const word of words) {
      const key = tokens(word.en);
      const local = [...examples, lesson.scene].find((e) =>
        (' ' + tokens(e.en) + ' ').includes(' ' + key + ' '),
      );
      const match = local ?? contexts.get(key) ?? contexts.get(key + 's');
      word.context =
        match && tokens(match.en) !== key
          ? match
          : word.en.split(' ').length > 2 && /[.!?]$/.test(word.en)
            ? { en: word.en, ru: word.ru }
            : lesson.scene;
    }
    const target = lesson.scene;
    const meaning = {
      type: 'meaning',
      prompt: target.en,
      answer: target.ru,
      options: [0, 1, 2].map((n) => lessons[i - (i % 10) + (((i % 10) + n) % 10)].scene.ru),
    };
    const word = words.at(-1);
    const choose = {
      type: 'select',
      prompt: word.ru,
      answer: word.en,
      options: [word.en, words[1].en, words[2].en],
    };
    // Recall a word after two lessons and carry earlier modules into new ones.
    const recalls = [2, 11]
      .filter((n) => i >= n)
      .map((n) => {
        const prior = lessons[i - n];
        return { ...vocabularyStep(prior.words, i % prior.words.length), source: i - n };
      });
    lesson.steps = [
      { type: 'rule' },
      ...words.map((word) => ({ type: 'word', word })),
      ...words.slice(0, -1).map((_, j) => vocabularyStep(words, j)),
      choose,
      gap,
      meaning,
      ...recalls,
      order,
    ];
  });
  const vocabulary = new Set(lessons.flatMap((l) => l.words.map((w) => w.en.toLowerCase())));
  if (
    modules.length !== 15 ||
    lessons.length !== 150 ||
    vocabulary.size < 900 ||
    lessons.some((l) => l.words.length < 5 || l.rule.examples.length < 3 || !l.steps.length)
  )
    throw Error('Неполные данные маршрута A1');
  return { modules, lessons };
}
