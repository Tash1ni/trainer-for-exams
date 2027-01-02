import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const START_MARKER = '<!-- progress:start -->';
const END_MARKER = '<!-- progress:end -->';
const COLORS = {
  background: '#000000',
  completed: '#4CAF50',
  pending: '#9E9E9E',
  text: '#FFFFFF',
};
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dataPath = resolve(root, 'data/questions.js');
const readmePath = resolve(root, 'README.md');
const svgPath = resolve(root, 'docs/progress.svg');

function loadData() {
  const source = readFileSync(dataPath, 'utf8');
  const data = vm.runInNewContext(`${source}\nDATA;`, {}, { timeout: 1000 });
  if (!Array.isArray(data)) {
    throw new Error('DATA must be an array in data/questions.js');
  }
  return data;
}

function getStats(data) {
  const total = data.length;
  const pending = data.filter((question) => Boolean(question.pending)).length;
  return {
    total,
    pending,
    completed: total - pending,
    tests: data.reduce(
      (sum, question) => sum + (Array.isArray(question.tests) ? question.tests.length : 0),
      0,
    ),
  };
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

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function point(cx, cy, radius, angle) {
  const radians = (angle * Math.PI) / 180;
  return `${(cx + radius * Math.cos(radians)).toFixed(2)} ${(cy + radius * Math.sin(radians)).toFixed(2)}`;
}

function slicePath(cx, cy, radius, startAngle, endAngle) {
  const start = point(cx, cy, radius, startAngle);
  const end = point(cx, cy, radius, endAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${start} A ${radius} ${radius} 0 ${largeArc} 1 ${end} Z`;
}

function renderSvg({ total, completed, pending }) {
  const cx = 145;
  const cy = 125;
  const radius = 78;
  const completedAngle = total ? (completed / total) * 360 : 0;
  const completedPercent = formatPercent(completed, total);
  const pendingPercent = formatPercent(pending, total);
  let slices = '';

  if (total > 0 && pending === 0) {
    slices = `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${COLORS.completed}" />`;
  } else if (!total || completed === 0) {
    slices = `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${COLORS.pending}" />`;
  } else {
    slices = [
      `<path d="${slicePath(cx, cy, radius, -90, -90 + completedAngle)}" fill="${COLORS.completed}" stroke="${COLORS.background}" stroke-width="2" />`,
      `<path d="${slicePath(cx, cy, radius, -90 + completedAngle, 270)}" fill="${COLORS.pending}" stroke="${COLORS.background}" stroke-width="2" />`,
    ].join('\n    ');
  }

  const description = `Завершено ${completed} из ${total} тем; осталось ${pending}.`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 250" role="img" aria-labelledby="progress-title progress-description">
  <title id="progress-title">Прогресс тем</title>
  <desc id="progress-description">${escapeXml(description)}</desc>
  <rect width="640" height="250" fill="${COLORS.background}" />
  <text x="320" y="36" text-anchor="middle" fill="${COLORS.text}" font-family="Arial, sans-serif" font-size="24" font-weight="700">Прогресс тем</text>
  <g>
    ${slices}
    <circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${COLORS.text}" stroke-width="2" />
  </g>
  <text x="${cx}" y="225" text-anchor="middle" fill="${COLORS.text}" font-family="Arial, sans-serif" font-size="15">Всего: ${total} тем</text>
  <g font-family="Arial, sans-serif" font-size="17" fill="${COLORS.text}">
    <rect x="290" y="91" width="18" height="18" rx="3" fill="${COLORS.completed}" />
    <text x="320" y="106">Завершено: ${completed} (${completedPercent}%)</text>
    <rect x="290" y="137" width="18" height="18" rx="3" fill="${COLORS.pending}" />
    <text x="320" y="152">Осталось: ${pending} (${pendingPercent}%)</text>
  </g>
</svg>
`;
}

function renderProgress({ total, completed, pending, tests }) {
  return [
    '### Сводка данных',
    '',
    `- **Всего вопросов:** ${total}`,
    `- **Завершено тем:** ${completed}`,
    `- **Осталось тем:** ${pending}`,
    `- **Заданий с вариантами ответа:** ${tests}`,
    '',
    `![Круговая диаграмма прогресса тем: ${completed} завершено, ${pending} осталось](docs/progress.svg)`,
    '',
    'Зелёный сектор — завершённые темы; серый — оставшиеся.',
    '',
    '```text',
    `Темы    ${makeBar(completed, pending)}  ${completed} завершено (${formatPercent(completed, total)}%) · ${pending} осталось`,
    `Тесты   ${tests} заданий в данных`,
    '```',
    '',
    'Эта сводка описывает наполнение репозитория, а не личный прогресс пользователя. «Завершено» — статус темы в `DATA`, а не полная математическая проверка. Личный прогресс хранится в `localStorage`.',
  ].join('\n');
}

function writeIfChanged(path, content) {
  if (existsSync(path) && readFileSync(path, 'utf8') === content) return false;
  writeFileSync(path, content);
  return true;
}

const stats = getStats(loadData());
mkdirSync(dirname(svgPath), { recursive: true });
const svgUpdated = writeIfChanged(svgPath, renderSvg(stats));
const readme = readFileSync(readmePath, 'utf8');
const start = readme.indexOf(START_MARKER);
const end = readme.indexOf(END_MARKER, start + START_MARKER.length);
if (start === -1 || end === -1) {
  throw new Error(`README must contain ${START_MARKER} and ${END_MARKER}`);
}

const updated =
  readme.slice(0, start) +
  `${START_MARKER}\n\n${renderProgress(stats)}\n\n${END_MARKER}` +
  readme.slice(end + END_MARKER.length);
const readmeUpdated = writeIfChanged(readmePath, updated);

if (svgUpdated || readmeUpdated) {
  console.log('README progress section and docs/progress.svg updated.');
} else {
  console.log('README progress section and docs/progress.svg are up to date.');
}
