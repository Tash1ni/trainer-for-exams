const $ = (s) => document.querySelector(s);
const key = 'agila40-v1';
let state;
try {
  state = JSON.parse(localStorage.getItem(key)) || {};
} catch {
  state = {};
}
state.marks = state.marks || [];
state.quiz = state.quiz || {};
state.drafts = state.drafts || {};
state.self = state.self || {};
state.five = state.five || {};
state.fiveHistory = state.fiveHistory || [];
if (!state.fiveHistoryMigrated) {
  Object.entries(state.five).forEach(([id, text]) => {
    if (String(text).trim() && DATA[+id - 1])
      state.fiveHistory.push({
        key: 'legacy-' + id,
        id: +id,
        text: String(text),
        date: null,
        assessment: '',
      });
  });
  state.five = {};
  state.fiveHistoryMigrated = true;
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch (e) {}
}
state.remedial = state.remedial || {};
state.words = state.words || {};
state.short = state.short || {};
if (state.mainQuizRevision !== 1) {
  state.quiz = {};
  state.mainQuizRevision = 1;
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch (e) {}
}
if (state.questionRevision !== 3) {
  state.remedial = {};
  state.short = {};
  state.words = {};
  state.questionRevision = 3;
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch (e) {}
}
for (let i = 1; i <= 40; i++) {
  if (state.quiz[i] && !state.quiz[i + ':0']) {
    state.quiz[i + ':0'] = state.quiz[i];
    delete state.quiz[i];
  }
}
let fiveIds = [],
  current = 1,
  testIndex = 0,
  remIndex = 0,
  tab = 'quiz',
  filter = 'all',
  selected = null,
  checked = false,
  revealed = false;
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch (e) {
    alert('Не удалось сохранить данные в браузере.');
  }
}
function esc(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}
function renderAnswerCheck(result) {
  return (
    `<b>Локальная проверка по ключевым словам</b>` +
    `<p>Совпало ${result.matched.length} из ${result.total} терминов (${result.coverage}%).</p>` +
    `<p><b>Найдено:</b> ${esc(result.matched.join(', ') || 'нет')}</p>` +
    `<p><b>Стоит добавить:</b> ${esc(result.missing.join(', ') || 'нет')}</p>` +
    `<div class="warning">Сравнение по словам не оценивает смысл, формулы и правильность ответа.</div>`
  );
}
function showAnswerCheck(box, answer, q) {
  const text = String(answer || '');
  if (!text.trim()) {
    box.className = 'feedback bad';
    box.innerHTML = '<b>Сначала напиши ответ.</b>';
    return;
  }
  const result = compareAnswerWithNotes(text, q);
  box.className = 'feedback';
  box.innerHTML = result.total
    ? renderAnswerCheck(result)
    : '<b>В конспекте не найдено ключевых слов для сравнения.</b>';
}
function topic(id) {
  return id <= 16
    ? 'ВЕКТОРЫ'
    : id <= 23
      ? 'ПРЯМЫЕ И ПЛОСКОСТИ'
      : id <= 34
        ? 'КРИВЫЕ ВТОРОГО ПОРЯДКА'
        : id <= 41
          ? 'ПОВЕРХНОСТИ'
          : id <= 57
            ? 'МАТРИЦЫ И ОПРЕДЕЛИТЕЛИ'
            : id <= 64
              ? 'СИСТЕМЫ УРАВНЕНИЙ'
              : id <= 75
                ? 'ЛИНЕЙНЫЕ ПРОСТРАНСТВА'
                : id <= 91
                  ? 'ЛИНЕЙНЫЕ ОПЕРАТОРЫ'
                  : id <= 100
                    ? 'БИЛИНЕЙНЫЕ И КВАДРАТИЧНЫЕ ФОРМЫ'
                    : 'ЕВКЛИДОВЫ И УНИТАРНЫЕ ПРОСТРАНСТВА';
}
function renderList() {
  let text = $('#search').value.toLowerCase();
  let arr = DATA.filter(
    (q) =>
      (filter === 'all' ||
        (filter === 'marked' && state.marks.includes(q.id)) ||
        (filter === 'mistakes' &&
          q.tests.some((_, i) => state.quiz[q.id + ':' + i] === 'wrong'))) &&
      (q.text.toLowerCase().includes(text) || String(q.id).includes(text)),
  );
  $('#list').innerHTML = arr.length
    ? arr
        .map(
          (q) =>
            `<button class="item ${current === q.id ? 'active' : ''}" data-id="${q.id}"><b>${String(q.id).padStart(2, '0')}</b><span>${esc(q.text)}</span></button>`,
        )
        .join('')
    : '<div class="empty">Здесь пока ничего нет</div>';
  document.querySelectorAll('.item').forEach(
    (b) =>
      (b.onclick = () => {
        current = +b.dataset.id;
        testIndex = 0;
        remIndex = 0;
        selected = null;
        checked = false;
        revealed = false;
        render();
      }),
  );
}
function shell(q, body) {
  return (
    `<div class="meta">` +
    `<span>ПРАКТИКА / ВОПРОС ${String(q.id).padStart(2, '0')}` +
    `</span>` +
    `<button class="bookmark ${state.marks.includes(q.id) ? 'on' : ''}` +
    `" id="mark">${state.marks.includes(q.id) ? '★ На повторении' : '☆ На повторение'}` +
    `</button>` +
    `</div>` +
    `<span class="tag">${topic(q.id)}` +
    `</span>` +
    `<h2>${esc(q.text)}` +
    `</h2>` +
    `<div class="caption">Экзаменационный вопрос №${q.id}` +
    ` · 2026/27</div>${body}` +
    `<div class="nav">` +
    `<button id="prev">← Предыдущий</button>` +
    `<span>${q.id}` +
    ` / ${DATA.length}` +
    `</span>` +
    `<button id="next">Следующий →</button>` +
    `</div>`
  );
}
function motion(el, name) {
  if (!el) return;
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}
function render() {
  document
    .querySelectorAll('[data-tab]')
    .forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  $('#mainGrid').classList.toggle('hidden', !['quiz', 'written'].includes(tab));
  $('#other').classList.toggle('hidden', ['quiz', 'written'].includes(tab));
  if (tab === 'notes') return renderNotes();
  if (tab === 'five') return renderFive();
  if (tab === 'history') return renderHistory();
  if (tab === 'progress') return renderProgress();
  if (filter === 'mistakes' && tab === 'quiz') {
    let bad = DATA.filter((q) => q.tests.some((_, i) => state.quiz[q.id + ':' + i] === 'wrong'));
    if (!bad.length) {
      renderList();
      $('#content').innerHTML =
        '<div class="eyebrow">РАБОТА НАД ОШИБКАМИ</div><h2>Пока ошибок нет</h2><p>Когда в обычном тесте появится неверный ответ, здесь будут новые задания по этой теме.</p>';
      return;
    }
    if (!bad.some((q) => q.id === current)) current = bad[0].id;
  }
  renderList();
  let q = DATA[current - 1],
    body = '';
  if (q.pending) {
    $('#content').innerHTML = shell(
      q,
      '<div class="warning"><b>Вопрос не завершён.</b> Теория и задания будут добавлены после подготовки и сверки.</div>',
    );
    $('#mark').onclick = () => {
      state.marks = state.marks.includes(current)
        ? state.marks.filter((i) => i !== current)
        : [...state.marks, current];
      save();
      render();
    };
    $('#prev').onclick = () => go(Math.max(1, current - 1));
    $('#next').onclick = () => go(Math.min(DATA.length, current + 1));
    return;
  }
  if (tab === 'quiz' && filter === 'mistakes') {
    let r = q.remedial[remIndex];
    body =
      `<div class="task">` +
      `<div class="eyebrow">РАБОТА НАД ОШИБКАМИ · НОВОЕ ЗАДАНИЕ ${remIndex + 1}` +
      ` ИЗ ${q.remedial.length}` +
      `</div>` +
      `<p class="caption">Другие утверждения по той же теме. Определи, верно ли каждое из них.</p>` +
      `<div class="test-picker">${q.remedial
        .map(
          (_, i) =>
            `<button data-rem="${i}` +
            `" class="${i === remIndex ? 'active' : ''}` +
            `">${i + 1}` +
            `${state.remedial[current + ':' + i] === 'correct' ? ' ✓' : state.remedial[current + ':' + i] === 'wrong' ? ' ·' : ''}` +
            `</button>`,
        )
        .join('')}` +
      `</div>` +
      `<h3>${esc(r.text)}` +
      `</h3>${['Верно', 'Неверно']
        .map(
          (x, i) =>
            `<button class="option ${selected === i ? 'selected' : ''}` +
            ` ${checked && i === (r.correct ? 0 : 1) ? 'correct' : ''}` +
            ` ${checked && selected === i && i !== (r.correct ? 0 : 1) ? 'wrong' : ''}` +
            `" data-rem-opt="${i}` +
            `">` +
            `<span class="letter">${i === 0 ? '✓' : '×'}` +
            `</span>` +
            `<span>${x}` +
            `</span>` +
            `</button>`,
        )
        .join('')}` +
      `<button class="primary" id="checkRem" ${selected === null || checked ? 'disabled' : ''}` +
      `>Проверить ответ</button>${
        checked
          ? `<div class="feedback ${selected !== (r.correct ? 0 : 1) ? 'bad' : ''}` +
            `">` +
            `<b>${selected === (r.correct ? 0 : 1) ? 'Правильно!' : 'Не совсем.'}` +
            `</b> Утверждение ${r.correct ? 'верное' : 'неверное'}` +
            `.<br>` +
            `<br>` +
            `<b>Повторение темы:</b> ${esc(q.theory)}` +
            `<br>` +
            `<br>${esc(q.detail)}` +
            `</div>` +
            `<button class="secondary" id="nextRem">${remIndex + 1 < q.remedial.length ? 'Следующее задание →' : 'К первому заданию'}` +
            `</button>`
          : ''
      }` +
      `<p class="caption">Эти результаты сохраняются отдельно. Тема остаётся в разделе ошибок, пока в основном тесте есть неверный последний ответ.</p>` +
      `</div>`;
  } else if (tab === 'quiz') {
    let t = q.tests[testIndex],
      multi = t.type === 'multi',
      chosen = multi
        ? Array.isArray(selected)
          ? selected
          : []
        : selected === null
          ? []
          : [selected],
      correct = multi ? t.correct : [t.correct],
      isRight = chosen.length === correct.length && correct.every((x) => chosen.includes(x));
    body =
      `<div class="task">` +
      `<div class="eyebrow">ТЕСТОВОЕ ЗАДАНИЕ ${testIndex + 1}` +
      ` ИЗ ${q.tests.length}` +
      ` · ${multi ? 'ВЫБЕРИ ВСЕ ВЕРНЫЕ: ОДИН ИЛИ НЕСКОЛЬКО' : 'ОДИН ПРАВИЛЬНЫЙ ОТВЕТ'}` +
      `</div>` +
      `<div class="test-picker">${q.tests
        .map(
          (_, i) =>
            `<button data-test="${i}` +
            `" class="${i === testIndex ? 'active' : ''}` +
            `" aria-label="Задание ${i + 1}` +
            `">${i + 1}` +
            `${state.quiz[current + ':' + i] === 'correct' ? ' ✓' : state.quiz[current + ':' + i] === 'wrong' ? ' ·' : ''}` +
            `</button>`,
        )
        .join('')}` +
      `</div>` +
      `<h3>${esc(t.prompt)}` +
      `</h3>${t.options
        .map(
          (x, i) =>
            `<button class="option ${chosen.includes(i) ? 'selected' : ''}` +
            ` ${checked && correct.includes(i) ? 'correct' : ''}` +
            ` ${checked && chosen.includes(i) && !correct.includes(i) ? 'wrong' : ''}` +
            `" data-opt="${i}` +
            `" aria-pressed="${chosen.includes(i)}` +
            `">` +
            `<span class="letter">${'АБВГДЕ'[i]}` +
            `</span>` +
            `<span>${esc(x)}` +
            `</span>` +
            `</button>`,
        )
        .join('')}` +
      `<button class="primary" id="check" ${chosen.length === 0 || checked ? 'disabled' : ''}` +
      `>Проверить ответ</button>${
        checked
          ? `<div class="feedback ${!isRight ? 'bad' : ''}` +
            `">` +
            `<b>${isRight ? 'Верно!' : 'Не совсем верно.'}` +
            `</b>` +
            `<br>Правильные варианты: ${correct.map((i) => esc(t.options[i])).join('; ')}` +
            `.<br>` +
            `<br>` +
            `<b>Повторение темы:</b> ${esc(q.note)}` +
            `</div>` +
            `<button class="secondary" id="retryTest">Попробовать снова</button> <button class="secondary" id="nextTest">${testIndex + 1 < q.tests.length ? 'Следующее задание →' : current < DATA.length ? 'К следующей теме →' : 'Вернуться к началу темы'}` +
            `</button>`
          : ''
      }` +
      `<p class="caption">Каждое задание проверяет лишь часть экзаменационной темы. Для полного ответа используй конспект.</p>${
        q.word
          ? `<div class="word-test">` +
            `<div class="eyebrow">ДОПОЛНИТЕЛЬНО · ОТВЕТ СЛОВОМ</div>` +
            `<h3>${esc(q.word.prompt)}` +
            `</h3>` +
            `<p class="caption">Введите термин; проверка учитывает заранее записанные варианты, а не смысл свободного ответа.</p>` +
            `<input class="search" id="wordInput" placeholder="Введите ответ…" value="${esc((state.words[q.id] || {}).text || '')}` +
            `">` +
            `<button class="secondary" id="wordCheck">Проверить слово</button>` +
            `<div class="status" id="wordResult">${state.words[q.id]?.ok === true ? 'Верно!' : state.words[q.id]?.ok === false ? 'Пока неверно. Правильный вариант: ' + esc(q.word.answers[0]) : ''}` +
            `</div>` +
            `</div>`
          : ''
      }` +
      `<div class="short-group">` +
      `<div class="eyebrow">ЕЩЁ ДВА ЗАДАНИЯ · КОРОТКИЙ ОТВЕТ</div>` +
      `<p class="caption">Впиши слово, термин или число. Проверка сравнивает с допустимыми вариантами написания, не с полным ответом по смыслу.</p>${q.short
        .map(
          (w, i) =>
            `<div class="short-item">` +
            `<label for="short-${i}` +
            `">` +
            `<b>${i + 1}` +
            `.</b> ${esc(w.prompt)}` +
            `</label>` +
            `<input class="search" id="short-${i}` +
            `" data-short-input="${i}` +
            `" autocomplete="off" placeholder="Твой ответ" value="${esc((state.short[q.id + ':' + i] || {}).text || '')}` +
            `">` +
            `<button class="secondary" data-short-check="${i}` +
            `">Проверить</button>` +
            `<div class="status" data-short-result="${i}` +
            `" role="status">${state.short[q.id + ':' + i]?.ok === true ? 'Верно!' : state.short[q.id + ':' + i]?.ok === false ? 'Пока не совпадает. Возможный ответ: ' + esc(w.answers[0]) : ''}` +
            `</div>` +
            `</div>`,
        )
        .join('')}` +
      `</div>` +
      `</div>`;
  } else {
    body =
      `<div class="task">` +
      `<div class="eyebrow">Ответ своими словами</div>` +
      `<h3>Попробуй объяснить тему</h3>` +
      `<p class="caption">Напиши ответ, затем сравни его с кратким конспектом. Локальная проверка по ключевым словам не оценивает смысл ответа.</p>` +
      `<details class="plan">` +
      `<summary>Показать план ответа до написания</summary>` +
      `<p>${esc(q.plan)}` +
      `</p>` +
      `</details>` +
      `<textarea id="draft" placeholder="Напиши определение, формулы и основные свойства…">${esc(state.drafts[q.id] || '')}` +
      `</textarea>` +
      `<div style="margin-top:14px">` +
      `<button class="secondary" id="checkAnswer">Сравнить с конспектом</button> ` +
      `<button class="primary" id="reveal">${revealed ? 'Скрыть ориентир' : 'Показать ориентир'}` +
      `</button>` +
      `</div>` +
      `<div id="answerCheck" aria-live="polite"></div>` +
      `${
        revealed
          ? `<div class="feedback">` +
            `<b>Краткий ориентир, не полный ответ:</b> ${esc(q.note)}` +
            `<div class="warning">Конспект краткий: он не заменяет подробное доказательство или полный ответ на экзамене.</div>` +
            `<b>Оцени себя самостоятельно:</b>` +
            `<div class="self-buttons">${[
              ['known', 'Понял'],
              ['partial', 'Частично'],
              ['repeat', 'Повторить'],
            ]
              .map(
                ([v, l]) =>
                  `<button data-self="${v}" class="${state.self[q.id] === v ? 'chosen' : ''}">${l}</button>`,
              )
              .join('')}` +
            `</div>` +
            `</div>`
          : ''
      }` +
      `<div class="status">Черновик сохраняется в этом браузере.</div>` +
      `</div>`;
  }
  $('#content').innerHTML = shell(q, body);
  $('#mark').onclick = () => {
    state.marks = state.marks.includes(current)
      ? state.marks.filter((i) => i !== current)
      : [...state.marks, current];
    save();
    render();
    motion($('#mark'), 'motion-bookmark');
  };
  $('#prev').onclick = () => {
    if (filter === 'mistakes' && tab === 'quiz') {
      let a = DATA.filter((x) =>
        x.tests.some((_, i) => state.quiz[x.id + ':' + i] === 'wrong'),
      ).map((x) => x.id);
      go(a[Math.max(0, a.indexOf(current) - 1)]);
    } else go(Math.max(1, current - 1));
    motion($('#content'), 'motion-prev');
  };
  $('#next').onclick = () => {
    if (filter === 'mistakes' && tab === 'quiz') {
      let a = DATA.filter((x) =>
        x.tests.some((_, i) => state.quiz[x.id + ':' + i] === 'wrong'),
      ).map((x) => x.id);
      go(a[Math.min(a.length - 1, a.indexOf(current) + 1)]);
    } else go(Math.min(DATA.length, current + 1));
    motion($('#content'), 'motion-next');
  };
  if (tab === 'quiz' && filter === 'mistakes') {
    document.querySelectorAll('[data-rem]').forEach(
      (b) =>
        (b.onclick = () => {
          remIndex = +b.dataset.rem;
          selected = null;
          checked = false;
          render();
        }),
    );
    document.querySelectorAll('[data-rem-opt]').forEach(
      (b) =>
        (b.onclick = () => {
          if (!checked) {
            selected = +b.dataset.remOpt;
            render();
          }
        }),
    );
    $('#checkRem').onclick = () => {
      if (selected === null) return;
      checked = true;
      state.remedial[current + ':' + remIndex] =
        selected === (q.remedial[remIndex].correct ? 0 : 1) ? 'correct' : 'wrong';
      let ok = state.remedial[current + ':' + remIndex] === 'correct';
      save();
      render();
      motion(document.querySelector('.feedback'), ok ? 'motion-good' : 'motion-bad');
    };
    if ($('#nextRem'))
      $('#nextRem').onclick = () => {
        remIndex = (remIndex + 1) % q.remedial.length;
        selected = null;
        checked = false;
        render();
      };
  } else if (tab === 'quiz') {
    document.querySelectorAll('[data-short-check]').forEach(
      (btn) =>
        (btn.onclick = () => {
          let i = +btn.dataset.shortCheck,
            w = q.short[i],
            input = document.querySelector('[data-short-input="' + i + '"]'),
            value = input.value.trim(),
            out = document.querySelector('[data-short-result="' + i + '"]');
          if (!value) {
            out.textContent = 'Введите ответ.';
            return;
          }
          let norm = (x) =>
            x
              .toLowerCase()
              .replace(/ё/g, 'е')
              .replace(/[−–—]/g, '-')
              .replace(/\s+/g, ' ')
              .replace(/[.!?]+$/g, '')
              .trim();
          let ok = w.answers.some((a) => norm(a) === norm(value));
          state.short[q.id + ':' + i] = { text: value, ok };
          save();
          out.textContent = ok ? 'Верно!' : 'Пока не совпадает. Возможный ответ: ' + w.answers[0];
        }),
    );
    document.querySelectorAll('[data-short-input]').forEach(
      (input) =>
        (input.oninput = () => {
          let k = q.id + ':' + input.dataset.shortInput;
          state.short[k] = { text: input.value };
          save();
          let out = document.querySelector(
            '[data-short-result="' + input.dataset.shortInput + '"]',
          );
          if (out) out.textContent = '';
        }),
    );
    if (q.word && $('#wordCheck'))
      $('#wordCheck').onclick = () => {
        let value = $('#wordInput').value.trim();
        if (!value) {
          $('#wordResult').textContent = 'Введите ответ.';
          return;
        }
        let norm = (x) =>
          x
            .toLowerCase()
            .replace(/ё/g, 'е')
            .replace(/[.,!?]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
        let ok = q.word.answers.some((a) => norm(a) === norm(value));
        state.words[q.id] = { text: value, ok };
        save();
        $('#wordResult').textContent = ok
          ? 'Верно!'
          : 'Пока неверно. Правильный вариант: ' + q.word.answers[0];
      };
    document.querySelectorAll('[data-test]').forEach(
      (b) =>
        (b.onclick = () => {
          testIndex = +b.dataset.test;
          selected = null;
          checked = false;
          render();
        }),
    );
    if ($('#nextTest'))
      $('#nextTest').onclick = () => {
        if (testIndex + 1 < q.tests.length) {
          testIndex++;
          selected = null;
          checked = false;
          render();
        } else if (current < DATA.length) {
          go(current + 1);
        } else {
          testIndex = 0;
          selected = null;
          checked = false;
          render();
        }
      };
    if ($('#retryTest'))
      $('#retryTest').onclick = () => {
        selected = null;
        checked = false;
        render();
      };
    document.querySelectorAll('[data-opt]').forEach(
      (b) =>
        (b.onclick = () => {
          if (!checked) {
            let i = +b.dataset.opt,
              t = q.tests[testIndex];
            if (t.type === 'multi') {
              let arr = Array.isArray(selected) ? selected : [];
              selected = arr.includes(i) ? arr.filter((x) => x !== i) : [...arr, i];
            } else selected = i;
            render();
            motion(document.querySelector('[data-opt="' + i + '"]'), 'motion-select');
          }
        }),
    );
    $('#check').onclick = () => {
      let t = q.tests[testIndex],
        arr =
          t.type === 'multi'
            ? Array.isArray(selected)
              ? selected
              : []
            : selected === null
              ? []
              : [selected],
        right = t.type === 'multi' ? t.correct : [t.correct];
      if (!arr.length) return;
      checked = true;
      let ok = arr.length === right.length && right.every((x) => arr.includes(x));
      state.quiz[current + ':' + testIndex] = ok ? 'correct' : 'wrong';
      save();
      render();
      motion(document.querySelector('.feedback'), ok ? 'motion-good' : 'motion-bad');
    };
  } else {
    $('#draft').oninput = (e) => {
      state.drafts[current] = e.target.value;
      save();
      $('#answerCheck').className = '';
      $('#answerCheck').innerHTML = '';
    };
    $('#checkAnswer').onclick = () => {
      showAnswerCheck($('#answerCheck'), $('#draft').value, q);
    };
    $('#reveal').onclick = () => {
      revealed = !revealed;
      render();
    };
    document.querySelectorAll('[data-self]').forEach(
      (b) =>
        (b.onclick = () => {
          state.self[current] = b.dataset.self;
          save();
          render();
        }),
    );
  }
}
function go(id) {
  current = id;
  testIndex = 0;
  remIndex = 0;
  selected = null;
  checked = false;
  revealed = false;
  render();
}
function formatTheory(text) {
  let html = esc(text).replace(
    /(ОПРЕДЕЛЕНИЯ?|ТЕОРЕМА(?: В КООРДИНАТАХ)?|НАЗВАНИЯ СВОЙСТВ|СВОЙСТВА|ПОЯСНЕНИЕ|ПРИМЕР(?: РАБОТЫ)?|ИДЕЯ ДОКАЗАТЕЛЬСТВА|ИДЕЯ ЕДИНСТВЕННОСТИ|ВЫВОД(?: И УСЛОВИЯ)?|МЕТОД ИССЛЕДОВАНИЯ|ПАРАЛЛЕЛЬНЫЕ СЕЧЕНИЯ|ОБОЗНАЧЕНИЯ|ТЕРМИНЫ|ОГОВОРКА|ПРЕДУПРЕЖДЕНИЕ|ВАЖНО|ДРУГИЕ ФОРМЫ|КЛАССИФИКАЦИЯ|ВЫЧИСЛЕНИЕ|ОРИЕНТАЦИЯ|НОТАЦИЯ|ПРИЗНАКИ|ПРЯМАЯ|ЧЕРЕЗ ДВЕ ТОЧКИ|ГЕОМЕТРИЯ|ЛИНЕЙНОСТЬ|ОПРЕДЕЛИТЕЛИ|СМЫСЛ ЭКСЦЕНТРИСИТЕТА|ОБРАТНОЕ ПРЕОБРАЗОВАНИЕ|ПОЧЕМУ ФОРМУЛА РАБОТАЕТ)(\.)/g,
    '<strong class="theory-heading">$1$2</strong>',
  );
  html = html.replace(
    /(Свойства:)([^.]*)(\.|$)/g,
    (_, heading, items, end) =>
      '<strong class="theory-heading">' +
      heading +
      '</strong><ul class="property-list">' +
      items
        .split(';')
        .map((x) => '<li>' + x.trim() + '</li>')
        .join('') +
      '</ul>' +
      end,
  );
  let property =
    /((?:Коммутативность|Ассоциативность|Переместительность|Сочетательность|Антикоммутативность|Антисимметричность|Симметричность|Линейность|Положительная определённость|Распределительность по векторам|Распределительность по числам|Распределительность|Существование нуля|Существование противоположного|Самопроизведение|Однородность|Единица)):/g;
  html = html.replace(property, '<br><b class="property-name">$1:</b>');
  return html.replace(/\n/g, '<br>');
}
function formatDefinition(q) {
  const text = String(q.theory || '');
  const highlight = String(q.highlight || '');
  const index = highlight ? text.toLocaleLowerCase().indexOf(highlight.toLocaleLowerCase()) : -1;
  if (index < 0) {
    return (highlight ? '<strong>' + esc(highlight) + '.</strong> ' : '') + formatTheory(text);
  }
  return (
    formatTheory(text.slice(0, index)) +
    '<strong>' +
    esc(text.slice(index, index + highlight.length)) +
    '</strong>' +
    formatTheory(text.slice(index + highlight.length))
  );
}
function renderProperties(q) {
  if (!q.properties?.length) return '';
  return (
    '<div class="theory-extra"><b class="theory-heading">СВОЙСТВА И УСЛОВИЯ.</b>' +
    '<ul class="property-list">' +
    q.properties.map((item) => '<li>' + esc(item) + '</li>').join('') +
    '</ul></div>'
  );
}
const NOTE_DIAGRAM_IDS = new Set([
  61, 63, 64, 68, 69, 71, 72, 74, 75, 76, 78, 85, 89, 91, 93, 97, 103, 107, 113, 119, 120,
]);
function renderNoteDiagrams(q) {
  if (q.pending) return '';
  if (q.id >= 61 && (!q.properties || !NOTE_DIAGRAM_IDS.has(q.id))) return '';
  const diagrams = (q.diagrams || (q.diagram ? [q.diagram] : [])).filter(Boolean);
  return diagrams
    .map(
      (g) =>
        '<figure class="scheme">' +
        g.svg +
        '<figcaption>' +
        esc(g.title) +
        ' · схема, не в масштабе</figcaption></figure>',
    )
    .join('');
}
function renderNotes() {
  $('#other').innerHTML =
    `<div class="card content">` +
    `<div class="eyebrow">Справочник · 120 вопросов: часть ещё не завершена</div>` +
    `<h2>Конспект</h2>` +
    `<p>Ключевые идеи для повторения. Подробные определения, свойства, формулы и пояснения. Конспект составлен по темам экзамена; это не дословная перепечатка учебников. Не все доказательства приведены — сверяй формулировки и обозначения с лекциями и пособиями.</p>` +
    `<input class="search" id="noteSearch" placeholder="Искать по конспекту…" aria-label="Поиск по конспекту">` +
    `<div class="notes-all" id="notesList">` +
    `</div>` +
    `</div>`;
  let draw = () => {
    let s = $('#noteSearch').value.toLowerCase();
    let arr = DATA.filter((q) =>
      (q.text + ' ' + q.note + ' ' + q.theory + ' ' + q.detail + ' ' + q.id)
        .toLowerCase()
        .includes(s),
    );
    $('#notesList').innerHTML = arr.length
      ? arr
          .map(
            (q) =>
              `<article>` +
              `<div class="eyebrow">${String(q.id).padStart(2, '0')}` +
              ` / ${topic(q.id)}` +
              `</div>` +
              `<h3>${esc(q.text)}` +
              `</h3>` +
              (q.pending
                ? '<div class="warning"><b>Вопрос не завершён.</b> ' + esc(q.note) + '</div>'
                : '') +
              `<div class="scheme-gallery">${renderNoteDiagrams(q)}` +
              `</div>` +
              `<div class="theory-text">` +
              `<b class="definition-label">Определения и основные сведения.</b> ${formatDefinition(q)}` +
              `</div>` +
              renderProperties(q) +
              `<div class="theory-extra">${formatTheory(q.detail)}` +
              `</div>` +
              `<div class="note-plan">` +
              `<b>План ответа:</b> ${esc(q.plan)}` +
              `</div>` +
              `<button class="secondary" data-goto="${q.id}` +
              `" style="margin-top:12px">Перейти к вопросу →</button>` +
              `</article>`,
          )
          .join('')
      : 'Ничего не найдено';
    document.querySelectorAll('[data-goto]').forEach(
      (b) =>
        (b.onclick = () => {
          tab = 'quiz';
          go(+b.dataset.goto);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }),
    );
  };
  $('#noteSearch').oninput = draw;
  draw();
}
let fiveDrafts = {},
  fiveAssessments = {},
  fiveRun = '';
function newFive() {
  let a = DATA.filter((q) => !q.pending).map((q) => q.id);
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  fiveIds = a.slice(0, 5);
  fiveDrafts = {};
  fiveAssessments = {};
  fiveRun = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
}
function saveFiveEntry(id) {
  let text = fiveDrafts[id] || '',
    entryKey = fiveRun + '-' + id,
    idx = state.fiveHistory.findIndex((x) => x.key === entryKey);
  if (!text.trim()) {
    if (idx !== -1) state.fiveHistory.splice(idx, 1);
  } else {
    let entry = {
      key: entryKey,
      id: +id,
      text,
      date: new Date().toISOString(),
      assessment: fiveAssessments[id] || '',
    };
    if (idx < 0) state.fiveHistory.push(entry);
    else state.fiveHistory[idx] = entry;
  }
  save();
}
function renderFive() {
  if (!fiveIds.length) newFive();
  $('#other').innerHTML =
    `<div class="card content">` +
    `<div class="eyebrow">Практика без подсказки ИИ</div>` +
    `<h2>Случайная пятёрка</h2>` +
    `<p>Пять разных завершённых экзаменационных вопросов; незавершённые вопросы исключены. Пиши ответы в любом порядке, при необходимости открывай план и сравнивай с ориентиром. Для самопроверки есть кнопка «Сравнить с конспектом»: это сравнение по ключевым словам, не оценка смысла.</p>` +
    `<button class="secondary" id="newFive">⇄ Новая пятёрка</button>` +
    `<div class="warning">При новой подборке ответы и самооценки в карточках будут пустыми, даже если вопрос повторится. Непустые ответы автоматически сохраняются во вкладке «История ответов».</div>` +
    `<div class="five-list">${fiveIds
      .map((id, i) => {
        let q = DATA[id - 1];
        return (
          `<article class="five-card">` +
          `<div class="eyebrow">ВОПРОС ${i + 1}` +
          ` ИЗ 5 · № ${id}` +
          `</div>` +
          `<h3>${esc(q.text)}` +
          `</h3>` +
          `<details class="plan">` +
          `<summary>Показать план ответа</summary>` +
          `<p>${esc(q.plan)}` +
          `</p>` +
          `</details>` +
          `<textarea data-five="${id}` +
          `" placeholder="Напиши ответ своими словами…">${esc(fiveDrafts[id] || '')}` +
          `</textarea>` +
          `<button class="secondary" data-five-check="${id}" style="margin-top:10px">Сравнить с конспектом</button>` +
          `<div data-five-result="${id}" aria-live="polite"></div>` +
          `<details class="plan answer-hint">` +
          `<summary>Показать краткий ориентир для самопроверки</summary>` +
          `<p>${esc(q.note)}` +
          `</p>` +
          `<small>Это не полный ответ и не доказательство.</small>` +
          `</details>` +
          `<div class="five-self">${[
            ['known', 'Понял'],
            ['partial', 'Частично'],
            ['repeat', 'Повторить'],
          ]
            .map(
              ([v, l]) =>
                `<button data-five-self="${id}" data-value="${v}" class="${fiveAssessments[id] === v ? 'chosen' : ''}">${l}</button>`,
            )
            .join('')}` +
          `</div>` +
          `</article>`
        );
      })
      .join('')}` +
    `</div>` +
    `</div>`;
  $('#newFive').onclick = () => {
    newFive();
    renderFive();
  };
  document.querySelectorAll('[data-five]').forEach(
    (el) =>
      (el.oninput = () => {
        let id = el.dataset.five;
        fiveDrafts[id] = el.value;
        saveFiveEntry(id);
        const result = document.querySelector('[data-five-result="' + id + '"]');
        if (result) {
          result.className = '';
          result.innerHTML = '';
        }
      }),
  );
  document.querySelectorAll('[data-five-check]').forEach(
    (b) =>
      (b.onclick = () => {
        const id = b.dataset.fiveCheck;
        const input = document.querySelector('[data-five="' + id + '"]');
        const result = document.querySelector('[data-five-result="' + id + '"]');
        showAnswerCheck(result, input.value, DATA[+id - 1]);
      }),
  );
  document.querySelectorAll('[data-five-self]').forEach(
    (b) =>
      (b.onclick = () => {
        let id = b.dataset.fiveSelf;
        fiveAssessments[id] = b.dataset.value;
        state.self[id] = b.dataset.value;
        saveFiveEntry(id);
        document
          .querySelectorAll('[data-five-self="' + id + '"] ')
          .forEach((x) => x.classList.toggle('chosen', x === b));
      }),
  );
}
function renderHistory() {
  let labels = { known: 'Понял', partial: 'Частично', repeat: 'Повторить' };
  $('#other').innerHTML =
    `<div class="card content">` +
    `<div class="eyebrow">Личные записи</div>` +
    `<h2>История ответов</h2>` +
    `<p>Непустые ответы из случайных пятёрок сохраняются автоматически на этом устройстве в этом браузере. Отдельная запись создаётся при каждом новом появлении вопроса. Старые черновики перенесены без даты, если они были.</p>` +
    `<div class="filters" style="flex-wrap:wrap;gap:8px">` +
    `<input class="search" id="historySearch" placeholder="Номер, тема или текст ответа" aria-label="Поиск в истории">` +
    `<input class="search" type="date" id="historyDate" aria-label="Дата ответа">` +
    `<select class="search" id="historyAssessment" aria-label="Самооценка">` +
    `<option value="">Любая самооценка</option>` +
    `<option value="known">Понял</option>` +
    `<option value="partial">Частично</option>` +
    `<option value="repeat">Повторить</option>` +
    `<option value="none">Без самооценки</option>` +
    `</select>` +
    `</div>` +
    `<p>` +
    `<button class="secondary" id="historyClear">Очистить всю историю</button>` +
    `</p>` +
    `<div id="historyList">` +
    `</div>` +
    `</div>`;
  let draw = () => {
    let search = $('#historySearch').value.trim().toLowerCase(),
      date = $('#historyDate').value,
      assessment = $('#historyAssessment').value;
    let entries = state.fiveHistory
      .slice()
      .reverse()
      .filter((e) => {
        let q = DATA[e.id - 1];
        if (!q) return false;
        let dt = e.date ? new Date(e.date) : null,
          localDate = dt
            ? [
                dt.getFullYear(),
                String(dt.getMonth() + 1).padStart(2, '0'),
                String(dt.getDate()).padStart(2, '0'),
              ].join('-')
            : '';
        return (
          (!search ||
            (String(e.id) + ' ' + q.text + ' ' + e.text).toLowerCase().includes(search)) &&
          (!date || localDate === date) &&
          (!assessment || (assessment === 'none' ? !e.assessment : e.assessment === assessment))
        );
      });
    $('#historyList').innerHTML = entries.length
      ? entries
          .map((e) => {
            let q = DATA[e.id - 1];
            return (
              `<article class="five-card">` +
              `<div class="eyebrow">ВОПРОС № ${e.id}` +
              ` · ${e.date ? esc(new Date(e.date).toLocaleString('ru-RU')) : 'дата неизвестна'}` +
              ` · ${esc(labels[e.assessment] || 'Без самооценки')}` +
              `</div>` +
              `<h3>${esc(q.text)}` +
              `</h3>` +
              `<div style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(e.text)}` +
              `</div>` +
              `<p>` +
              `<button class="secondary" data-history-delete="${esc(e.key)}` +
              `">Удалить запись</button>` +
              `</p>` +
              `</article>`
            );
          })
          .join('')
      : '<p>Записей по выбранным параметрам нет.</p>';
    document.querySelectorAll('[data-history-delete]').forEach(
      (b) =>
        (b.onclick = () => {
          if (confirm('Удалить эту запись из истории?')) {
            state.fiveHistory = state.fiveHistory.filter((e) => e.key !== b.dataset.historyDelete);
            save();
            draw();
          }
        }),
    );
  };
  ['historySearch', 'historyDate', 'historyAssessment'].forEach(
    (id) => ($('#' + id).oninput = draw),
  );
  $('#historyClear').onclick = () => {
    if (confirm('Удалить всю историю ответов? Остальной прогресс не изменится.')) {
      state.fiveHistory = [];
      save();
      draw();
    }
  };
  draw();
}
function renderProgress() {
  const totalTests = DATA.filter((q) => !q.pending).reduce((sum, q) => sum + q.tests.length, 0);
  const activeResults = Object.entries(state.quiz)
    .filter(([key]) => {
      const [id, index] = key.split(':').map(Number);
      const q = DATA[id - 1];
      return q && !q.pending && Number.isInteger(index) && index >= 0 && index < q.tests.length;
    })
    .map(([, value]) => value);
  const c = activeResults.filter((value) => value === 'correct').length;
  const w = activeResults.filter((value) => value === 'wrong').length;
  $('#other').innerHTML =
    `<div class="card content">` +
    `<div class="eyebrow">Твой маршрут</div>` +
    `<h2>Прогресс подготовки</h2>` +
    `<p>Из ${totalTests} заданий с вариантами показан последний результат каждого задания, а не число всех попыток.</p>` +
    `<div class="progress stats">` +
    `<div>` +
    `<b>${c}` +
    `</b>` +
    `<span>верно в тесте</span>` +
    `</div>` +
    `<div>` +
    `<b>${w}` +
    `</b>` +
    `<span>ошибки в тесте</span>` +
    `</div>` +
    `<div>` +
    `<b>${Object.values(state.remedial).filter((v) => v === 'correct').length}` +
    `</b>` +
    `<span>верно в работе над ошибками</span>` +
    `</div>` +
    `<div>` +
    `<b>${state.marks.length}` +
    `</b>` +
    `<span>на повторение</span>` +
    `</div>` +
    `<div>` +
    `<b>${Object.keys(state.self).length}` +
    `</b>` +
    `<span>самооценок</span>` +
    `</div>` +
    `</div>` +
    `<p>Текстовые ответы и самооценка учитываются отдельно от тестов. Всё хранится только на этом устройстве в этом браузере.</p>` +
    `<button id="reset" class="secondary">Сбросить весь прогресс</button>` +
    `</div>`;
  $('#reset').onclick = () => {
    if (confirm('Удалить весь прогресс, включая историю ответов?')) {
      state = {
        marks: [],
        quiz: {},
        drafts: {},
        self: {},
        five: {},
        fiveHistory: [],
        fiveHistoryMigrated: true,
        remedial: {},
        words: {},
        short: {},
        questionRevision: 3,
        mainQuizRevision: 1,
      };
      fiveIds = [];
      fiveDrafts = {};
      fiveAssessments = {};
      save();
      render();
    }
  };
}
document.querySelectorAll('[data-tab]').forEach(
  (b) =>
    (b.onclick = () => {
      tab = b.dataset.tab;
      selected = null;
      checked = false;
      revealed = false;
      render();
      motion(['quiz', 'written'].includes(tab) ? $('#mainGrid') : $('#other'), 'motion-section');
    }),
);
document.querySelectorAll('[data-filter]').forEach(
  (b) =>
    (b.onclick = () => {
      filter = b.dataset.filter;
      selected = null;
      checked = false;
      remIndex = 0;
      testIndex = 0;
      document
        .querySelectorAll('[data-filter]')
        .forEach((x) => x.classList.toggle('active', x === b));
      if (filter === 'mistakes') {
        let first = DATA.find((q) =>
          q.tests.some((_, i) => state.quiz[q.id + ':' + i] === 'wrong'),
        );
        if (!first) {
          $('#content').innerHTML =
            '<div class="eyebrow">РАБОТА НАД ОШИБКАМИ</div><h2>Пока ошибок нет</h2><p>Когда в обычном тесте появится неверный ответ, здесь будут новые задания по этой теме.</p>';
          renderList();
          return;
        }
        current = first.id;
      }
      render();
    }),
);
$('#search').oninput = renderList;
render();
