import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const START_MARKER = '<!-- progress:start -->';
const END_MARKER = '<!-- progress:end -->';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dataPath = resolve(root, 'data/questions.js');
const readmePath = resolve(root, 'README.md');

function loadData() {
  const source = readFileSync(dataPath, 'utf8');
  const data = vm.runInNewContext(`${source}\nDATA;`, {}, { timeout: 1000 });
  if (!Array.isArray(data)) {
    throw new Error('DATA must be an array in data/questions.js');
  }
  return data;
}

function formatPercent(value, total) {
  if (!total) return '0,0';
  return ((value / total) * 100).toFixed(1).replace('.', ',');
}

function makeBar(completed, pending) {
  const total = completed + pending;
  const width = 30;
  const filled = total ? Math.round((completed / total) * width) : 0;
  return '█'.repeat(filled) + '░'.repeat(width - filled);
}

function renderProgress(data) {
  const total = data.length;
  const pending = data.filter((question) => Boolean(question.pending)).length;
  const completed = total - pending;
  const tests = data.reduce(
    (sum, question) => sum + (Array.isArray(question.tests) ? question.tests.length : 0),
    0,
  );
  const pieRows = [];
  if (completed > 0) pieRows.push(`    "Завершено" : ${completed}`);
  if (pending > 0) pieRows.push(`    "Осталось" : ${pending}`);
  const pie =
    pieRows.length > 0
      ? ['```mermaid', 'pie showData', '    title Прогресс тем', ...pieRows, '```'].join('\n')
      : ['```text', 'Нет данных о темах.', '```'].join('\n');

  return [
    '### Сводка данных',
    '',
    `- **Всего вопросов:** ${total}`,
    `- **Завершено тем:** ${completed}`,
    `- **Осталось тем:** ${pending}`,
    `- **Заданий с вариантами ответа:** ${tests}`,
    '',
    pie,
    '',
    '```text',
    `Темы    ${makeBar(completed, pending)}  ${completed} завершено (${formatPercent(completed, total)}%) · ${pending} осталось`,
    `Тесты   ${tests} заданий в данных`,
    '```',
    '',
    'Эта сводка описывает наполнение репозитория, а не личный прогресс пользователя. «Завершено» — статус темы в `DATA`, а не полная математическая проверка. Личный прогресс хранится в `localStorage`.',
  ].join('\n');
}

const data = loadData();
const readme = readFileSync(readmePath, 'utf8');
const start = readme.indexOf(START_MARKER);
const end = readme.indexOf(END_MARKER, start + START_MARKER.length);
if (start === -1 || end === -1) {
  throw new Error(`README must contain ${START_MARKER} and ${END_MARKER}`);
}

const updated =
  readme.slice(0, start) +
  `${START_MARKER}\n\n${renderProgress(data)}\n\n${END_MARKER}` +
  readme.slice(end + END_MARKER.length);

if (updated !== readme) {
  writeFileSync(readmePath, updated);
  console.log('README progress section updated.');
} else {
  console.log('README progress section is up to date.');
}
