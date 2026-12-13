import test from 'node:test';
import assert from 'node:assert/strict';
import { getLevel } from './curriculum.js';
import { buildBank, makeExam, restore } from './assessment.js';
import { resultView } from './study-view.js';
import { stories, traps } from './practice-data.js';
import { compareWords, makeCatalog, dailySet, restorePractice, recentDays } from './practice-core.js';
const level = getLevel('A1'),
  bank = buildBank(level),
  catalog = makeCatalog(level);

test('all story paths have distinct choices, feedback, a saved phrase and an ending', () => {
  assert.equal(stories.length, 8);
  assert.equal(new Set(stories.flatMap((s) => s.paths.map((p) => p.ending))).size, 16);
  stories.forEach((s, i) => {
    assert.ok(s.title && s.en && s.ru);
    assert.equal(s.paths.length, 2);
    assert.notEqual(s.paths[0].question, s.paths[1].question);
    s.paths.forEach((p, j) => {
      assert.ok(Object.values(p).every(Boolean));
      assert.equal(new Set([p.answer, p.wrong, p.other]).size, 3);
      assert.equal(catalog.get('story-' + i + '-' + j).en, p.answer);
    });
  });
  assert.equal(traps.length, 18);
  for (const t of traps) assert.ok(t.why && t.ru && t.en !== t.wrong);
});

test('dictation aligns insertions and omissions and accepts punctuation variants', () => {
  assert.ok(compareWords("I'm at home.", '  I’m AT home! ').correct);
  assert.deepEqual(compareWords('We walk to school.', 'We often walk school').diff, [
    ['same', 'we'],
    ['extra', 'often'],
    ['same', 'walk'],
    ['missing', 'to'],
    ['same', 'school'],
  ]);
  assert.equal(compareWords('I am here', 'I am not here').correct, false);
  assert.equal(compareWords('I see a big tree.', '').correct, false);
  assert.equal(compareWords('I play tennis', 'Я играю').correct, false);
});

test('daily set prioritizes actual errors, due words and previously seen lessons', () => {
  const study = restore(bank);
  const error = [...bank.tasks.values()].find((t) => t.module === 18);
  const due = [...bank.tasks.values()].find((t) => t.word?.en === 'apple');
  study.errors[error.id] = 'wrong';
  study.words.apple = { stage: 0, due: 0 };
  const ids = dailySet(bank, study, [40], '2026-12-11');
  assert.equal(ids.length, 5);
  assert.equal(new Set(ids).size, 5);
  assert.deepEqual(ids.slice(0, 2), [error.id, due.id]);
  assert.ok(ids.slice(2).every((id) => bank.tasks.get(id).index === 40));
  assert.ok(dailySet(bank, restore(bank), []).every((id) => bank.tasks.get(id).index === 0));
});

test('catalog, practice state and weekly activity survive year boundaries and malformed input', () => {
  assert.equal([...catalog.values()].filter((t) => t.kind === 'e').length, 540);
  const data = restorePractice(
    {
      badges: ['story-0-0', 'trap-2', 'unknown'],
      saved: ['a1-18-10:w0', 'bogus', 'a1-18-10:w0'],
      days: ['invalid', '2026-12-31'],
    },
    catalog,
  );
  assert.deepEqual(data.badges, ['story-0-0', 'trap-2']);
  assert.deepEqual(data.saved, ['a1-18-10:w0']);
  assert.deepEqual(data.days, ['2026-12-31']);
  assert.equal(recentDays(new Date(2027, 0, 1))[0].key, '2026-12-26');
  assert.deepEqual(restorePractice(JSON.parse(JSON.stringify(data)), catalog), data);
});

test('existing 75-question attempts can resume and display results without scoring new modules', () => {
  const attempt = makeExam(bank);
  attempt.ids = attempt.ids.slice(0, 75);
  attempt.answers = attempt.ids.slice(0, 9).map((id) => bank.tasks.get(id).step.answer);
  const exam = restore(bank, { exam: attempt }).exam;
  assert.deepEqual(exam, attempt);
  exam.answers = exam.ids.map((id) => bank.tasks.get(id).step.answer);
  const last = restore(bank, { last: exam, scores: { 18: { total: 9, right: 8 } } });
  assert.equal(last.scores[18].right, 8);
  const html = resultView(level, bank, last.last);
  assert.match(html, /100%/);
  assert.doesNotMatch(html, /В поход с Луми/);
  assert.equal(makeExam(bank).ids.length, 90);
});
