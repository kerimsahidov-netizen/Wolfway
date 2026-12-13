// Each module contributes one short reading and one conversation in addition
// to the three tasks sampled from distinct lesson banks for each attempt.
const situations = `
Hi, I'm Leo. This is my cat, Pip. Как зовут кота?|Pip|Leo|В тексте нет имени
Could you say that again, please?|Of course. My name is Sam.|Good night!|You're welcome.
My name is Amy Bell. I'm from Spain but I live in London. Где Эми живёт сейчас?|В Лондоне|В Испании|Во Франции
How do you spell your last name?|B-E-L-L.|I'm fine, thanks.|I'm from China.
We meet at half past six on Friday. The film starts at seven. Во сколько встреча?|В 6:30|В 7:00|В 7:30
When is your birthday?|In April.|I'm twelve.|At home.
Nina is my mum's sister. Her daughter is Kate. Кем мне приходится Нина?|Тётей|Сестрой|Бабушкой
Who is the tall man in the photo?|He's my uncle.|It's his phone.|He's at work.
My keys are in my bag. My bag is on the sofa. Где искать ключи в первую очередь?|В сумке|Под диваном|На кухне
Is there a shower in the flat?|Yes, there is.|Yes, they do.|Yes, I am.
I get up at six. I have breakfast at home and walk to work at eight. Как человек добирается до работы?|Пешком|На машине|На велосипеде
How often do you play tennis?|Twice a week.|At the park.|With my sister.
The blue coat is £40. The black coat is £55. I have £45. Какое пальто мне по карману?|Только синее|Только чёрное|Оба сразу
Can I try these shoes on?|Of course. What size do you need?|At half past five.|No, I don't drink tea.
Ben has some cheese and bread. He needs two tomatoes for lunch. Что осталось купить?|Помидоры|Сыр|Хлеб
Would you like tea or coffee?|Tea without sugar, please.|Two tickets, please.|I work at a cafe.
Go past the bank. Turn left at the bridge. The library is next to the park. Где нужно повернуть?|У моста|У банка|У библиотеки
A return ticket to York, please.|Here you are. Platform two.|It is in the kitchen.|I like my town.
It's sunny but cold. Take a sweater. You don't need an umbrella. Что советуют взять?|Свитер|Зонт|Купальник
Do you have a single room for tonight?|Yes, with a sea view.|No, he isn't.|It's sunny today.
Our English class is on Monday. Bring your dictionary. The maths test is on Friday. Что будет в пятницу?|Проверочная по математике|Урок английского|Собрание
May I borrow your pencil?|Sure, here you are.|It's on Friday.|I study history.
Tom usually plays football on Sundays. Today he's reading at home. Чем Том занят сейчас?|Читает|Играет в футбол|Готовит обед
Would you like to join us at the cinema tonight?|I'd love to. What time?|It was yesterday.|She can swim.
My head hurts. I have an appointment with Dr Lee at four. Почему человек идёт к врачу?|Болит голова|Болит нога|Болит зуб
How are you feeling now?|Much better, thanks.|I'm seventeen.|At the clinic.
We went to the market yesterday. We bought apples but didn't buy milk. Что купили?|Яблоки|Молоко|Яблоки и молоко
Did you enjoy the concert?|Yes, I did. It was great!|Yes, I do every week.|I'm going tomorrow.
We're going to visit Grandma on Sunday. On Saturday we're going to buy her flowers. Когда состоится визит?|В воскресенье|В субботу|В пятницу
Could we meet another day?|Sure. How about Monday?|At the main entrance.|No, it wasn't.
My phone has five percent left. I have a cable but I can't find a socket. Что ищет человек?|Розетку|Кабель|Телефон
Your microphone is off. Can you hear me?|Yes. I'll turn it on now.|At the station.|Two hours ago.
You can keep the book until Friday. The library is closed on Saturday. Когда нужно вернуть книгу самое позднее?|В пятницу|В субботу|В воскресенье
Can I exchange this shirt for a smaller one?|Yes. Do you have the receipt?|No, it's my phone.|He is my brother.
We saw a fox at the bridge and two deer near the cabin. Где были олени?|У домика|У моста|В поле
Shall we stop for a picnic?|Yes, let's sit in the shade.|It was last week.|No, it isn't blue.
`
  .trim()
  .split(/\r?\n/);

export function buildBank(level) {
  const tasks = new Map(),
    slots = [];
  level.lessons.forEach((lesson, index) =>
    lesson.steps.forEach((step, position) => {
      if (!step.answer) return;
      const id = lesson.id + ':' + position;
      const source = level.lessons[step.source ?? index];
      const word = source.words.find((w) =>
        step.type === 'translation' ? w.en === step.prompt : step.type === 'select' && w.en === step.answer,
      );
      tasks.set(id, { id, index, position, step, module: source.moduleId, word });
    }),
  );
  for (const module of level.modules) {
    const pool = [...tasks.values()].filter((t) => t.module === module.id && t.step.source == null);
    for (const types of [['translation', 'select'], ['choice'], ['order']]) {
      slots.push(pool.filter((t) => types.includes(t.step.type)).map((t) => t.id));
    }
    for (const [j, type] of ['reading', 'dialogue'].entries()) {
      const [prompt, ...options] = situations[2 * (module.id - 1) + j].split('|');
      const id = type + module.id;
      tasks.set(id, { id, module: module.id, step: { type, prompt, options, answer: options[0] } });
      slots.push([id]);
    }
  }
  return { tasks, slots };
}

export const band = (p) =>
  p < 60
    ? 'Нужна подготовка'
    : p < 75
      ? 'Начальный результат'
      : p < 85
        ? 'A1 почти освоен'
        : p < 95
          ? 'Хороший уровень A1'
          : 'Уверенное прохождение внутренней проверки A1';

export function report(bank, attempt) {
  const modules = {},
    errors = [];
  attempt.ids.forEach((id, i) => {
    const task = bank.tasks.get(id),
      answer = attempt.answers[i];
    const score = (modules[task.module] ??= { right: 0, total: 0 });
    score.total++;
    if (matches(task.step, answer)) score.right++;
    else errors.push({ ...task, answer });
  });
  const percent = Math.floor((100 * (attempt.ids.length - errors.length)) / attempt.ids.length);
  return { percent, grade: band(percent), modules, errors };
}

export const matches = (step, value) => step.answer === value || Boolean(step.alternates?.includes(value));
export const makeExam = (bank) => ({
  ids: bank.slots.map((ids) => ids[Math.floor(Math.random() * ids.length)]),
  answers: [],
});

export function reviewIds(bank, start, end, stride = 1) {
  const ids = [];
  for (let i = start; i < end; i += stride) {
    const type = ['choice', 'translation', 'order', 'select', 'meaning'][i % 5];
    const pool = [...bank.tasks.values()].filter(
      (t) => t.index === i && t.step.type === type && t.step.source == null,
    );
    ids.push(pool[Math.floor(Math.random() * pool.length)].id);
  }
  return ids;
}

const day = 86400000;
export function status(record, now = Date.now()) {
  if (!record) return 'Новые';
  if (record.due <= now) return 'Требуют повторения';
  return record.stage >= 4 ? 'Освоены' : 'Изучаются';
}

export function recordAnswer(study, task, answer, mode, now = Date.now()) {
  const ok = matches(task.step, answer);
  const score = (study.scores[task.module] ??= { right: 0, total: 0 });
  score.total++;
  if (ok) score.right++;
  if (!ok) study.errors[task.id] = answer;
  else if (mode === 'errors') delete study.errors[task.id];
  if (task.word) {
    const key = task.word.en.toLowerCase(),
      old = study.words[key];
    // An immediate retry is not evidence of long-term recall.
    if (!ok || !old || old.due <= now) {
      const stage = ok ? Math.min(5, (old?.stage || 0) + 1) : 0;
      study.words[key] = { stage, due: now + [0, 1, 3, 7, 14, 30][stage] * day };
    }
  }
}

export function restore(bank, value = {}) {
  const study = { words: {}, errors: {}, scores: {}, exam: null, last: null };
  for (const [id, answer] of Object.entries(value?.errors ?? {})) {
    if (bank.tasks.has(id) && typeof answer === 'string') study.errors[id] = answer.slice(0, 400);
  }
  for (const [key, item] of Object.entries(value?.words ?? {})) {
    if (
      key !== '__proto__' &&
      Number.isInteger(item?.stage) &&
      item.stage >= 0 &&
      item.stage <= 5 &&
      Number.isFinite(item.due)
    )
      study.words[key] = item;
  }
  for (const [id, s] of Object.entries(value?.scores ?? {})) {
    if (
      /^(?:[1-9]|1[0-8])$/.test(id) &&
      Number.isSafeInteger(s?.right) &&
      Number.isSafeInteger(s?.total) &&
      s.right >= 0 &&
      s.total >= s.right
    )
      study.scores[id] = s;
  }
  for (const field of ['exam', 'last']) {
    const a = value?.[field];
    if (
      Array.isArray(a?.ids) &&
      (a.ids.length === bank.slots.length || a.ids.length === 75) &&
      a.ids.every((id, i) => bank.slots[i].includes(id)) &&
      Array.isArray(a.answers) &&
      a.answers.every((v) => typeof v === 'string' && v.length <= 400) &&
      (field === 'last' ? a.answers.length === a.ids.length : a.answers.length < a.ids.length)
    )
      study[field] = a;
  }
  return study;
}
