import { tracks } from './tracks.js';

const opening = {
  A0: ['Буквы и знакомство', 'Первые предложения'],
  A2: ['События и планы', 'Опыт и советы', 'Повседневные задачи'],
  B1: ['Рассказываем истории', 'Условия и чужая речь', 'Диалоги и письма'],
  B2: ['Аргументы и предположения', 'Сообщения и просьбы', 'Числа и тенденции'],
  C1: ['Точность и акценты', 'Стиль и связность', 'Контраргументы'],
  C2: [],
};

function example(line) {
  const [en, ru] = line.split('=').map((s) => s.trim());
  const mark = /\[([^\]]+)\]/;
  const context = { en: en.replace(mark, '$1'), ru: ru.replace(mark, '$1') };
  const word = { en: en.match(mark)[1], ru: ru.match(mark)[1], context };
  return { context, word, gap: en.replace(mark, '___') };
}

function situation(group, n, history) {
  const main = group.items[n];
  const contrast = group.items[(n + 1) % 5];
  // Revisit a previous topic and alternate the direction of recall.
  const review = history.at(-6) || group.items[(n + 3) % 5];
  const pool = [main, contrast, review, ...group.items];
  const words = [main.word, contrast.word, review.word];
  const options = (correct, field) => [...new Set([correct, ...pool.map(field)])].slice(0, 3);
  const rule = { text: group.rule, examples: [main.context, contrast.context] };
  const practice = [
    {
      type: 'choice',
      prompt: main.gap + ' · ' + main.context.ru,
      answer: main.word.en,
      options: options(main.word.en, (x) => x.word.en),
      explanation: main.context.en,
    },
    { type: 'order', prompt: main.context.ru, answer: main.context.en, explanation: group.rule },
  ];
  const steps = [
    { type: 'rule' },
    ...words.map((word) => ({ type: 'word', word })),
    {
      type: 'translation',
      prompt: review.context.en,
      answer: review.context.ru,
      options: options(review.context.ru, (x) => x.context.ru),
    },
    {
      type: 'translation',
      prompt: main.word.en,
      answer: main.word.ru,
      options: options(main.word.ru, (x) => x.word.ru),
      explanation: main.context.en,
    },
    {
      type: 'select',
      prompt: contrast.context.ru,
      answer: contrast.context.en,
      options: options(contrast.context.en, (x) => x.context.en),
    },
    ...practice,
  ];
  return {
    title: group.title + ' · ' + main.word.en,
    subtitle: main.context.ru,
    rule,
    words,
    practice,
    steps,
    focus: main.context,
  };
}

export function extend(levels) {
  levels.push({
    id: 'C2',
    name: 'Владение в совершенстве',
    description: 'Подтекст, точность перевода и стилистика',
    place: 'Горизонт мастерства',
    lessons: [],
  });
  for (const section of tracks.trim().slice(1).split('@')) {
    const [code, ...blocks] = section.trim().split('#');
    const level = levels.find((l) => l.id === code.trim());
    const units = (level.units = []);
    const add = (start, count, title) => {
      const id = units.length + 1;
      units.push({ id, start, count, title });
      level.lessons.slice(start, start + count).forEach((l, i) => {
        l.id = level.id + '-' + (start + i + 1);
        l.module = level.id + ' · ' + title;
        l.moduleId = level.id + ':' + id;
      });
    };
    opening[level.id].forEach((title, i) => add(i * 10, Math.min(10, level.lessons.length - i * 10), title));
    const history = [];
    const groups = blocks.map((block) => {
      const [heading, ...lines] = block.trim().split(/\r?\n/);
      const [title, rule] = heading.split('|');
      return { title, rule, items: lines.map(example) };
    });
    for (let i = 0; i < groups.length; i += 2) {
      const pair = groups.slice(i, i + 2);
      const start = level.lessons.length;
      for (const group of pair) {
        group.items.forEach((item, n) => {
          level.lessons.push(situation(group, n, history));
          history.push(item);
        });
      }
      add(start, level.lessons.length - start, pair.map((g) => g.title).join(' · '));
    }
  }
}
