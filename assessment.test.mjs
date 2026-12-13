import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { getLevel } from './curriculum.js';
import { buildBank, makeExam, report, band, restore, recordAnswer, status, reviewIds } from './assessment.js';

const level = getLevel('A1'),
  bank = buildBank(level);

test('A1 has 180 authored lessons across 18 modules and preserves 30 legacy topics', () => {
  const lessons = level.lessons;
  assert.equal(level.modules.length, 18);
  assert.ok(level.modules.every((m) => m.count === 10));
  assert.equal(lessons.length, 180);
  for (const key of ['id', 'title', 'goal']) assert.equal(new Set(lessons.map((l) => l[key])).size, 180);
  assert.equal(new Set(lessons.map((l) => l.scene.en)).size, 180);
  assert.deepEqual(
    lessons
      .map((l) => l.legacy)
      .filter((i) => i != null)
      .sort((a, b) => a - b),
    Array.from({ length: 30 }, (_, i) => i),
  );
  const words = new Set();
  for (const l of lessons) {
    assert.ok(l.goal && l.rule.text && l.rule.examples.length >= 3 && l.rule.examples.length <= 8);
    assert.ok(l.scene.en && l.scene.ru && l.rule.correction[0] !== l.rule.correction[1]);
    assert.ok(l.words.length >= 5 && l.words.length <= 12, l.title);
    for (const w of l.words) {
      assert.ok(w.en && w.ru && w.pron && !w.pron.includes('?') && w.context.en && w.context.ru, w.en);
      assert.ok(
        l.steps.some(
          (s) =>
            (s.type === 'translation' && s.prompt === w.en && s.answer === w.ru) ||
            (s.type === 'select' && s.answer === w.en),
        ),
        w.en,
      );
      words.add(w.en.toLowerCase());
    }
    for (const example of l.rule.examples) assert.ok(example.en && example.ru && !example.en.includes('['));
    for (const t of ['select', 'translation', 'choice', 'order', 'meaning'])
      assert.ok(
        l.steps.some((s) => s.type === t),
        l.title,
      );
    const gap = l.practice[0];
    assert.ok(gap.prompt.includes('___'));
    if (l.legacy == null)
      assert.equal(gap.prompt.replace('___', gap.answer).split(' (')[0], l.rule.examples[0].en);
  }
  assert.ok(words.size >= 900);
});

test('each task has one answer and review checkpoints sample all five exercise types', () => {
  for (const { step } of bank.tasks.values()) {
    assert.ok(step.answer && step.prompt);
    if (step.type === 'order') {
      assert.ok(step.answer.split(' ').length > 1);
      continue;
    }
    assert.equal(new Set(step.options).size, 3);
    assert.equal(step.options.filter((a) => a === step.answer).length, 1);
  }
  for (let i = 0; i < 180; i += 5) {
    const ids = reviewIds(bank, i, i + 5);
    assert.equal(new Set(ids.map((id) => bank.tasks.get(id).step.type)).size, 5);
  }
});

test('90 exam tasks, grading, resumption, topic scores and boundaries', () => {
  const a = makeExam(bank);
  assert.equal(new Set(a.ids).size, 90);
  for (const module of level.modules) {
    const tasks = a.ids.map((id) => bank.tasks.get(id)).filter((t) => t.module === module.id);
    assert.equal(tasks.length, 5);
    for (const type of ['reading', 'dialogue', 'order', 'choice'])
      assert.ok(tasks.some((t) => t.step.type === type));
  }
  a.answers.push('ошибка');
  assert.deepEqual(restore(bank, { exam: a }).exam, a);
  a.answers.push(...a.ids.slice(1).map((id) => bank.tasks.get(id).step.answer));
  const result = report(bank, a);
  assert.equal(result.errors.length, 1);
  assert.equal(result.percent, 98);
  assert.deepEqual(result.modules[1], { right: 4, total: 5 });
  assert.equal(restore(bank, { exam: a }).exam, null);
  assert.deepEqual(restore(bank, { last: a }).last, a);
  for (const limit of [60, 75, 85, 95]) assert.notEqual(band(limit - 1), band(limit));
  assert.equal(band(95), band(100));
  assert.equal(restore(bank, { exam: { ids: ['bad'], answers: [] } }).exam, null);
});

test('errors survive normal retries and spaced review advances only when due', () => {
  const study = restore(bank);
  const task = [...bank.tasks.values()].find((t) => t.word);
  const key = task.word.en.toLowerCase();
  const right = task.step.answer;
  let now = 1000;
  assert.equal(status(study.words[key], now), 'Новые');
  recordAnswer(study, task, 'ошибка', 'lesson', now);
  assert.equal(status(study.words[key], now), 'Требуют повторения');
  recordAnswer(study, task, right, 'lesson', now);
  assert.equal(status(study.words[key], now), 'Изучаются');
  assert.ok(restore(bank, study).errors[task.id]);
  recordAnswer(study, task, right, 'errors', now);
  assert.equal(study.errors[task.id], undefined);
  assert.equal(study.words[key].stage, 1);
  for (let i = 0; i < 3; i++) {
    now = study.words[key].due;
    assert.equal(status(study.words[key], now), 'Требуют повторения');
    recordAnswer(study, task, right, 'due', now);
  }
  assert.equal(status(study.words[key], now), 'Освоены');
});

test('static assets use relative paths, secrets stay outside the client', () => {
  const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
  assert.match(read('.gitignore'), /^\.env\.\*$/m);
  for (const file of readdirSync(new URL('.', import.meta.url)).filter((f) => /\.(js|html|css)$/.test(f))) {
    assert.doesNotMatch(
      read(file),
      /(?:src|href)=["']\/|fetch\(["']\/|ZUKKO_API_KEY|sk-[A-Za-z0-9_-]{20,}|Bearer [A-Za-z0-9_-]{12,}/,
      file,
    );
  }
});
