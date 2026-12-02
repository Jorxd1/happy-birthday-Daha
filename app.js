/* ЕГЭ-трекер — клиент. Без фреймворков, данные на сервере (data/state.json). */
'use strict';

// ───────────────────────────── утилиты ─────────────────────────────
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pad2 = (n) => String(n).padStart(2, '0');

const plural = (n, one, few, many) => {
  const a = Math.abs(n) % 10, b = Math.abs(n) % 100;
  if (a === 1 && b !== 11) return one;
  if (a >= 2 && a <= 4 && (b < 10 || b >= 20)) return few;
  return many;
};

const TZ = () => APP.state?.settings?.timezone || 'Asia/Krasnoyarsk';
function todayISO() {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: TZ(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}
function nowHM() {
  try {
    return new Intl.DateTimeFormat('ru-RU', { timeZone: TZ(), hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
  } catch { return '--:--'; }
}
const utc = (d) => Date.parse(d + 'T00:00:00Z');
const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / 86400000);
const addDays = (d, n) => new Date(utc(d) + n * 86400000).toISOString().slice(0, 10);
const MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
function fmtDate(iso) {
  if (!iso) return '—';
  const [, m, d] = iso.split('-');
  return `${Number(d)} ${MONTHS[Number(m) - 1]}`;
}
function fmtDateFull(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${Number(d)} ${MONTHS[Number(m) - 1]} ${y}`;
}
const uid = (p) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

// ── структура КИМ: номера заданий и темы (названия можно править в разделе «Чек-листы») ──
const DEFAULT_CHECKLISTS = {
  rus: [
    'Анализ текста: языковые средства',
    'Средства связи предложений',
    'Стилистический анализ текста',
    'Орфоэпия: ударение',
    'Паронимы',
    'Лексические нормы: плеоназм, тавтология',
    'Морфологические нормы',
    'Синтаксические нормы',
    'Правописание корней',
    'Правописание приставок',
    'Правописание суффиксов',
    'Окончания глаголов и суффиксы причастий',
    'НЕ со словами',
    'Слитно / раздельно / дефис',
    'Н и НН',
    'Запятая в ССП и при однородных',
    'Обособленные члены',
    'Вводные слова и обращения',
    'Знаки препинания в СПП',
    'Сложное предложение с разными видами связи',
    'Пунктуационный анализ',
    'Смысловой анализ текста',
    'Типы речи',
    'Лексический анализ',
    'Средства связи: поиск предложения',
    'Средства выразительности',
    'Сочинение (22 балла)',
  ],
  math: [
    'Планиметрия',
    'Векторы',
    'Стереометрия',
    'Простая теория вероятностей',
    'Сложная вероятность',
    'Простейшие уравнения',
    'Вычисления и преобразования',
    'Производная и первообразная',
    'Прикладная задача',
    'Текстовая задача',
    'Графики функций',
    'Анализ функций (наиб./наим. значение)',
    'Уравнение (развёрнутый ответ)',
    'Стереометрия (развёрнутый ответ)',
    'Неравенство (развёрнутый ответ)',
    'Экономическая задача',
    'Планиметрия (развёрнутый ответ)',
    'Задача с параметром',
    'Числа и их свойства (теория чисел)',
  ],
  inf: [
    'Граф и таблица',
    'Таблицы истинности',
    'Базы данных: поиск и сортировка',
    'Кодирование, условие Фано',
    'Алгоритм с двоичной записью',
    'Исполнитель «Черепаха»',
    'Изображения и звук',
    'Комбинаторика, системы счисления',
    'Электронные таблицы',
    'Маска подсети',
    'Объём сообщений, пароли',
    'Исполнитель «Редактор»',
    'Число программ (анализ алгоритма)',
    'Системы счисления',
    'Логические выражения, отрезки',
    'Рекурсия',
    'Обработка последовательности',
    'Динамика в таблице (робот-сборщик)',
    'Теория игр — 1',
    'Теория игр — 2',
    'Теория игр — 3',
    'Параллельные процессы',
    'Графы: пути и количество маршрутов',
    'Обработка строк',
    'Делители и маски чисел',
    'Сортировка, целочисленная информация',
    'Анализ данных, кластеризация',
  ],
};

const ICONS = {
  grid: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  chart: '<path d="M3 20V10M9 20V4M15 20v-7M21 20V8"/>',
  download: '<path d="M12 3v12m0 0l-4-4m4 4l4-4M4 21h16"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-2.9 1.2 2 2 0 11-4 0 1.7 1.7 0 00-2.9-1.2l-.1.1a2 2 0 11-2.8-2.8l.1-.1A1.7 1.7 0 003 15a2 2 0 010-4 1.7 1.7 0 001.2-2.9l-.1-.1a2 2 0 112.8-2.8l.1.1A1.7 1.7 0 0111 4a2 2 0 014 0 1.7 1.7 0 002.9 1.2l.1-.1a2 2 0 112.8 2.8l-.1.1A1.7 1.7 0 0021 11a2 2 0 010 4z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bell: '<path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0"/>',
  send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
  refresh: '<path d="M21 12a9 9 0 11-3-6.7L21 8M21 3v5h-5"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/>',
  checklist: '<path d="M9 5h12M9 12h12M9 19h12M3.5 5l1.4 1.4L7.5 3.8M3.5 12l1.4 1.4 2.6-2.6M3.5 19l1.4 1.4 2.6-2.6"/>',
};
const icon = (name, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;

// ───────────────────────────── состояние ─────────────────────────────
const APP = {
  state: null,
  view: 'overview',
  filters: { status: 'all', subject: 'all', q: '' },
  importPreview: null,
  importTab: 'csv',
  saving: false,
  saveTimer: null,
  notifShown: new Set(),
  tgChats: [],
  lastCheck: null,
};

// ── хранилище: localStorage. Сайт полностью автономный, сервер не нужен. ──
const STORE_KEY = 'ege-tracker-state-v1';
const IS_FILE = location.protocol === 'file:';
const TG_API = 'https://api.telegram.org';

const clone = (o) => JSON.parse(JSON.stringify(o));

let storageWarned = false;
function persistLocal() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(APP.state));
    return true;
  } catch (e) {
    if (!storageWarned) {
      storageWarned = true;
      toast('Это окно не разрешает сохранение (режим предпросмотра). Откройте файл в браузере напрямую — там всё сохраняется.', 'warn', 8000);
    }
    return false;
  }
}

async function loadState() {
  let raw = null;
  try { raw = localStorage.getItem(STORE_KEY); } catch { /* приватный режим */ }
  if (raw) {
    try { APP.state = JSON.parse(raw); normalizeState(); return; } catch { /* повреждённые данные — берём шаблон */ }
  }
  APP.state = clone(window.EGE_SEED || { subjects: [], topics: [], logs: [], settings: {} });
  normalizeState();
  persistLocal();
}

/** Telegram Bot API через GET — единственный вариант, который браузер не блокирует CORS-ом */
async function tgFetch(method, token, params = {}) {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${TG_API}/bot${encodeURIComponent(token)}/${method}${qs ? '?' + qs : ''}`, { method: 'GET' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) throw new Error(data.description || `Telegram API: HTTP ${res.status}`);
  return data.result;
}
const tgSendText = (token, chatId, text) =>
  tgFetch('sendMessage', token, { chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: 'true' });
function normalizeState() {
  const s = APP.state;
  s.settings = s.settings || {};
  s.settings.telegram = s.settings.telegram || { enabled: false, botToken: '', chatId: '', remindEveryMinutes: 60, digestHour: 8, quietFrom: '23:00', quietTo: '08:00' };
  if (!s.settings.examDate) s.settings.examDate = '2027-06-01';
  if (!s.settings.timezone) s.settings.timezone = 'Asia/Krasnoyarsk';
  s.subjects = s.subjects || [];
  s.topics = (s.topics || []).map((t) => ({ status: 'todo', ...t }));
  s.logs = s.logs || [];
  // чек-листы заданий: создаём по шаблону, сохраняя правки названий и отметки
  if (!s.checklist || typeof s.checklist !== 'object') s.checklist = {};
  for (const sub of s.subjects) {
    const defaults = DEFAULT_CHECKLISTS[sub.id] || [];
    const saved = Array.isArray(s.checklist[sub.id]) ? s.checklist[sub.id] : [];
    s.checklist[sub.id] = defaults.map((name, i) => {
      const n = i + 1;
      const prev = saved.find((x) => Number(x.n) === n) || {};
      return {
        n,
        name: prev.name || name,
        status: prev.status === 'done' ? 'done' : 'todo',
        score: prev.score ?? null,
        date: prev.date || null,
        note: prev.note || '',
      };
    });
  }
}

// ── чек-листы: сводка ──
function checklistStats() {
  const per = {};
  let done = 0, total = 0;
  for (const sub of APP.state.subjects) {
    const list = APP.state.checklist[sub.id] || [];
    const d = list.filter((x) => x.status === 'done').length;
    per[sub.id] = { list, done: d, total: list.length };
    done += d;
    total += list.length;
  }
  return { per, done, total, pct: total ? (done / total) * 100 : 0 };
}

function save({ quiet = false } = {}) {
  clearTimeout(APP.saveTimer);
  APP.saving = true;
  renderSaveIndicator();
  APP.saveTimer = setTimeout(() => {
    const ok = persistLocal();
    APP.saving = false;
    renderSaveIndicator();
    if (!quiet) toast(ok ? 'Сохранено в браузере' : 'Ошибка сохранения', ok ? 'ok' : 'err');
  }, 350);
}
/** Сохраняет немедленно (без debounce) — для действий, где ждать нельзя */
function saveNow() {
  clearTimeout(APP.saveTimer);
  const ok = persistLocal();
  APP.saving = false;
  renderSaveIndicator();
  return ok;
}

function renderSaveIndicator() {
  const el = $('#saveState');
  if (!el) return;
  el.textContent = APP.saving ? 'сохраняю…' : 'всё сохранено';
  el.className = 'badge-soft';
}

// ───────────────────────────── производные данные ─────────────────────────────
const subjectOf = (id) => APP.state.subjects.find((s) => s.id === id) || { name: '—', short: '—', color: '#8892b0', targetScore: 0 };

function derive() {
  const s = APP.state;
  const today = todayISO();
  const exam = s.settings.examDate;
  const topics = s.topics;
  const done = topics.filter((t) => t.status === 'done');
  const overdue = topics.filter((t) => t.status !== 'done' && t.deadline && t.deadline < today)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
  const todayDue = topics.filter((t) => t.status !== 'done' && t.deadline === today);
  const soon = topics.filter((t) => t.status !== 'done' && t.deadline && t.deadline > today && daysBetween(today, t.deadline) <= 7)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
  const inProgress = topics.filter((t) => t.status === 'in_progress');
  const daysLeft = Math.max(0, daysBetween(today, exam));
  const pct = topics.length ? (done.length / topics.length) * 100 : 0;

  const perSubject = s.subjects.map((sub) => {
    const list = topics.filter((t) => t.subjectId === sub.id);
    const d = list.filter((t) => t.status === 'done');
    const od = list.filter((t) => t.status !== 'done' && t.deadline && t.deadline < today);
    const next = list.filter((t) => t.status !== 'done' && t.deadline && t.deadline >= today)
      .sort((a, b) => a.deadline.localeCompare(b.deadline))[0] || null;
    const scores = d.map((t) => Number(t.score)).filter((n) => Number.isFinite(n));
    return {
      ...sub, total: list.length, done: d.length, overdue: od.length, next,
      progress: list.length ? (d.length / list.length) * 100 : 0,
      avgScore: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
    };
  });

  // темп
  const weeksLeft = Math.max(0.15, daysLeft / 7);
  const remaining = topics.length - done.length;
  const needPerWeek = remaining / weeksLeft;
  const last3w = done.filter((t) => t.completedAt && daysBetween(t.completedAt, today) <= 21).length;
  const ratePerWeek = last3w / 3;

  // часы за последние 7 дней
  const weekMinutes = s.logs.filter((l) => daysBetween(l.date, today) >= 0 && daysBetween(l.date, today) < 7)
    .reduce((sum, l) => sum + (Number(l.minutes) || 0), 0);

  // серия дней подряд с занятиями
  let streak = 0;
  const hasLog = (d) => s.logs.some((l) => l.date === d) || done.some((t) => t.completedAt === d);
  let cursor = today;
  if (!hasLog(cursor)) cursor = addDays(cursor, -1);
  while (hasLog(cursor) && streak < 400) { streak++; cursor = addDays(cursor, -1); }

  return { today, exam, topics, done, overdue, todayDue, soon, inProgress, daysLeft, pct, perSubject, remaining, needPerWeek, ratePerWeek, weekMinutes, streak };
}

// ───────────────────────────── графики (чистый SVG) ─────────────────────────────
function ring(pct, color, size = 62, stroke = 6) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const off = c * (1 - clamp(pct, 0, 100) / 100);
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(255,255,255,0.10)" stroke-width="${stroke}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round"
      stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
    <text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" font-size="${size * 0.26}" font-weight="700" fill="#e9edfb">${Math.round(pct)}%</text>
  </svg>`;
}

function lineChart({ labels, series, yMax, height = 210, width = 720 }) {
  const w = width, h = height, padL = 30, padR = 12, padT = 14, padB = 26;
  const iw = w - padL - padR, ih = h - padT - padB;
  const max = Math.max(1, yMax || Math.max(...series.flatMap((s) => s.points.filter((p) => p != null))));
  const x = (i) => padL + (labels.length <= 1 ? iw / 2 : (i / (labels.length - 1)) * iw);
  const y = (v) => padT + ih - (v / max) * ih;

  let grid = '';
  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    const v = (max / steps) * i;
    const yy = y(v);
    grid += `<line x1="${padL}" x2="${w - padR}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
      <text x="${padL - 8}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end" font-size="10" fill="#6d7899">${Math.round(v)}</text>`;
  }

  let ticks = '';
  const step = Math.max(1, Math.ceil(labels.length / 7));
  const shown = [];
  labels.forEach((lab, i) => {
    const isLast = i === labels.length - 1;
    if (i % step !== 0 && !isLast) return;
    if (isLast && shown.length && x(i) - shown[shown.length - 1] < 42) return;
    shown.push(x(i));
    ticks += `<text x="${x(i).toFixed(1)}" y="${h - 7}" text-anchor="middle" font-size="10" fill="#6d7899">${esc(lab)}</text>`;
  });

  let paths = '';
  series.forEach((s) => {
    const pts = s.points.map((v, i) => (v == null ? null : [x(i), y(v)])).filter(Boolean);
    if (!pts.length) return;
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    if (s.area) {
      const base = padT + ih;
      paths += `<path d="${d} L${pts[pts.length - 1][0].toFixed(1)},${base} L${pts[0][0].toFixed(1)},${base} Z" fill="${s.color}" opacity="0.12"/>`;
    }
    paths += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"
      ${s.dashed ? 'stroke-dasharray="6 5" opacity="0.75"' : ''}/>`;
    if (!s.dashed) {
      const last = pts[pts.length - 1];
      paths += `<circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3.6" fill="${s.color}"/>`;
    }
  });

  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="height:auto;display:block" preserveAspectRatio="xMidYMid meet">
    ${grid}${ticks}${paths}</svg>`;
}

function barChart({ labels, values, color = '#6d8bff', height = 170, goal = null }) {
  const w = 720, h = height, padL = 30, padR = 10, padT = 12, padB = 24;
  const iw = w - padL - padR, ih = h - padT - padB;
  const max = Math.max(1, ...values, goal || 0);
  const bw = iw / Math.max(1, values.length);
  let bars = '';
  values.forEach((v, i) => {
    const bh = (v / max) * ih;
    const x = padL + i * bw + bw * 0.2;
    const y = padT + ih - bh;
    bars += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(2, bw * 0.6).toFixed(1)}" height="${Math.max(v > 0 ? 2 : 0, bh).toFixed(1)}"
      rx="4" fill="${v ? color : 'rgba(255,255,255,0.08)'}" opacity="${v ? 0.9 : 1}"><title>${esc(labels[i])}: ${v}</title></rect>`;
  });
  let labelsSvg = '';
  const step = Math.max(1, Math.ceil(labels.length / 8));
  labels.forEach((lab, i) => {
    if (i % step !== 0) return;
    labelsSvg += `<text x="${(padL + i * bw + bw / 2).toFixed(1)}" y="${h - 6}" text-anchor="middle" font-size="9.5" fill="#6d7899">${esc(lab)}</text>`;
  });
  let grid = '';
  [0, 0.5, 1].forEach((f) => {
    const yy = padT + ih - f * ih;
    grid += `<line x1="${padL}" x2="${w - padR}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}" stroke="rgba(255,255,255,0.07)"/>
      <text x="${padL - 7}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end" font-size="10" fill="#6d7899">${Math.round(max * f)}</text>`;
  });
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" style="height:auto;display:block" preserveAspectRatio="xMidYMid meet">${grid}${bars}${labelsSvg}</svg>`;
}

function planFactSeries() {
  const { topics, today, exam } = derive();
  const dates = topics.flatMap((t) => [t.deadline, t.completedAt]).filter(Boolean).sort();
  const start = dates[0] && dates[0] < today ? dates[0] : today;
  const end = exam && exam > start ? exam : addDays(start, 120);
  const weeks = [];
  let cursor = addDays(start, 7 - new Date(utc(start)).getUTCDay() % 7); // ближайшее воскресенье
  if (cursor <= start) cursor = addDays(start, 7);
  while (cursor < end && weeks.length < 40) { weeks.push(cursor); cursor = addDays(cursor, 7); }
  if (!weeks.length || weeks[weeks.length - 1] !== end) weeks.push(end);

  const plan = weeks.map((w) => topics.filter((t) => t.deadline && t.deadline <= w).length);
  const fact = weeks.map((w) => topics.filter((t) => t.status === 'done' && t.completedAt && t.completedAt <= w).length);
  const todayIdx = weeks.findIndex((w) => w >= today);
  const factTrimmed = fact.map((v, i) => (todayIdx >= 0 && i > todayIdx ? null : v));
  return {
    labels: weeks.map((w) => `${Number(w.slice(8, 10))}.${w.slice(5, 7)}`),
    series: [
      { name: 'План', color: '#a78bfa', points: plan, dashed: true },
      { name: 'Факт', color: '#34d399', points: factTrimmed, area: true },
    ],
    yMax: Math.max(4, topics.length),
  };
}

function activitySeries(days = 21) {
  const { today } = derive();
  const labels = [], values = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = addDays(today, -i);
    const mins = APP.state.logs.filter((l) => l.date === d).reduce((s, l) => s + (Number(l.minutes) || 0), 0);
    labels.push(`${Number(d.slice(8, 10))}.${d.slice(5, 7)}`);
    values.push(Math.round(mins));
  }
  return { labels, values };
}

// ───────────────────────────── виджеты ─────────────────────────────
function deadlineChip(t) {
  const today = todayISO();
  if (t.status === 'done') {
    return `<span class="chip chip--ok">✓ ${t.completedAt ? fmtDate(t.completedAt) : 'выполнено'}</span>`;
  }
  if (!t.deadline) return `<span class="chip">без даты</span>`;
  const d = daysBetween(today, t.deadline);
  if (d < 0) return `<span class="chip chip--danger">просрочено на ${Math.abs(d)} ${plural(Math.abs(d), 'день', 'дня', 'дней')}</span>`;
  if (d === 0) return `<span class="chip chip--warn">сегодня</span>`;
  if (d === 1) return `<span class="chip chip--warn">завтра</span>`;
  if (d <= 7) return `<span class="chip chip--warn">через ${d} ${plural(d, 'день', 'дня', 'дней')}</span>`;
  return `<span class="chip">${fmtDate(t.deadline)}</span>`;
}

function topicRow(t, { compact = false } = {}) {
  const sub = subjectOf(t.subjectId);
  const today = todayISO();
  const overdue = t.status !== 'done' && t.deadline && t.deadline < today;
  const dLeft = t.deadline ? daysBetween(today, t.deadline) : null;
  const soon = t.status !== 'done' && dLeft !== null && dLeft >= 0 && dLeft <= 3;
  const cls = overdue ? 'is-overdue' : soon ? 'is-soon' : '';
  const checkCls = t.status === 'done' ? 'is-done' : t.status === 'in_progress' ? 'is-progress' : '';
  return `<div class="topic-row ${cls}">
    <button class="check ${checkCls}" data-action="toggle-done" data-id="${t.id}" title="${t.status === 'done' ? 'Вернуть в работу' : 'Отметить выполненной'}" aria-label="Отметить выполненной">
      ${icon('check', 13)}
    </button>
    <div class="topic-row__main" data-action="edit-topic" data-id="${t.id}" style="cursor:pointer">
      <div class="topic-row__title ${t.status === 'done' ? 'is-done' : ''}">${esc(t.title)}</div>
      <div class="topic-row__sub">
        <span class="chip"><i class="chip__dot" style="background:${sub.color}"></i>${esc(sub.short)}</span>
        ${deadlineChip(t)}
        ${t.status === 'in_progress' ? '<span class="chip chip--warn">в работе</span>' : ''}
        ${Number.isFinite(Number(t.score)) && t.score !== null && t.score !== '' ? `<span>балл: <b>${Number(t.score)}</b></span>` : ''}
        ${t.link ? `<a class="chip chip--link" href="${esc(t.link)}" target="_blank" rel="noopener noreferrer" data-nolink="1" title="${esc(t.link)}">${icon('download', 12)} материал</a>` : ''}
        ${Array.isArray(t.taskNums) && t.taskNums.length ? `<span class="badge-soft">зад. ${t.taskNums.join(', ')}</span>` : ''}
        ${t.source && t.source.startsWith('import') ? `<span class="badge-soft">${esc(t.source.replace('import:', ''))}</span>` : ''}
      </div>
    </div>
    ${overdue && !compact ? `<button class="btn btn--sm btn--ghost" data-action="postpone" data-id="${t.id}" title="Сдвинуть дедлайн на 7 дней">+7 дн</button>` : ''}
    <button class="btn btn--icon btn--ghost" data-action="edit-topic" data-id="${t.id}" title="Изменить">${icon('edit', 15)}</button>
  </div>`;
}

function statCard(label, value, hint, color) {
  return `<div class="card" style="padding:16px">
    <div class="stat__lbl">${esc(label)}</div>
    <div class="stat__num" style="font-size:26px;margin-top:4px;${color ? `color:${color}` : ''}">${value}</div>
    ${hint ? `<div class="stat__lbl" style="margin-top:3px">${hint}</div>` : ''}
  </div>`;
}

// ───────────────────────────── вид: обзор ─────────────────────────────
function viewOverview() {
  const d = derive();
  const s = APP.state;
  const hoursWeek = Math.round((d.weekMinutes / 60) * 10) / 10;
  const goal = Number(s.settings.weeklyGoalHours) || 12;
  const weekPct = clamp((hoursWeek / goal) * 100, 0, 100);

  const pace = d.ratePerWeek === 0
    ? `Стартовый рывок: чтобы успеть всё, нужно <b>${d.needPerWeek.toFixed(1)}</b> ${plural(Math.round(d.needPerWeek), 'тема', 'темы', 'тем')} в неделю. Отметьте первую выполненную тему — и я начну считать ваш темп.`
    : d.ratePerWeek >= d.needPerWeek
      ? `Вы <b style="color:var(--ok)">в графике</b>: ${d.ratePerWeek.toFixed(1)} темы в неделю против нужных ${d.needPerWeek.toFixed(1)}. Осталось ${d.remaining} ${plural(d.remaining, 'тема', 'темы', 'тем')} до ${fmtDateFull(d.exam)}.`
      : `Вы <b style="color:var(--warn)">отстаёте от плана</b>: ${d.ratePerWeek.toFixed(1)} темы в неделю, а нужно ${d.needPerWeek.toFixed(1)}. Стоит добавить ~${Math.max(1, Math.round((d.needPerWeek - d.ratePerWeek) * 90))} мин занятий в неделю.`;

  const focus = [...d.overdue, ...d.todayDue, ...d.soon].slice(0, 6);
  const p = planFactSeries();
  const a = activitySeries(21);

  return `
  ${d.overdue.length ? `<div class="alert-banner">
      ${icon('bell', 19)}
      <div>Просрочено: <b>${d.overdue.length}</b> ${plural(d.overdue.length, 'тема', 'темы', 'тем')} · Telegram-бот напоминает каждые ${s.settings.telegram.remindEveryMinutes} мин, пока не закроете.
        <div style="font-weight:600;color:#ffb9c6;margin-top:3px">${esc(d.overdue[0].title)}${d.overdue.length > 1 ? ` и ещё ${d.overdue.length - 1}` : ''}</div></div>
      <div style="margin-left:auto"><button class="btn btn--sm" data-view="deadlines" data-filter="overdue">Разобрать</button></div>
    </div>` : ''}

  <section class="grid grid--hero">
    <div class="card hero">
      <div class="hero__label">До экзамена</div>
      <div class="hero__count"><b>${d.daysLeft}</b><span>${plural(d.daysLeft, 'день', 'дня', 'дней')} · ${fmtDateFull(d.exam)}</span></div>
      <div class="hero__date">Программа: ${d.done.length} из ${d.topics.length} тем · ${Math.round(d.pct)}% готово</div>
      <div class="bar" style="margin-top:12px"><div class="bar__fill" style="width:${d.pct}%"></div></div>
      <div class="hero__stats">
        <div><div class="stat__num">${Math.round(d.pct)}%</div><div class="stat__lbl">программа</div></div>
        <div><div class="stat__num" style="color:${d.overdue.length ? 'var(--danger)' : 'var(--ok)'}">${d.overdue.length}</div><div class="stat__lbl">просрочено</div></div>
        <div><div class="stat__num">${String(hoursWeek).replace('.', ',')}<span style="font-size:13px;color:var(--muted)"> / ${goal} ч</span></div><div class="stat__lbl">за неделю</div></div>
        <div><div class="stat__num">${d.streak}</div><div class="stat__lbl">дней подряд</div></div>
      </div>
      <div class="bar" style="margin-top:14px;height:6px"><div class="bar__fill ${weekPct >= 100 ? 'bar__fill--ok' : 'bar__fill--warn'}" style="width:${weekPct}%"></div></div>
      <div class="hero__pace">${pace}</div>
    </div>

    <div class="card">
      <div class="card__head">
        <div>
          <div class="card__title">Требует внимания</div>
          <div class="card__hint">просрочка · сегодня · ближайшая неделя</div>
        </div>
        <div class="topbar__spacer"></div>
        <button class="btn btn--sm btn--ghost" data-view="deadlines">Все</button>
      </div>
      <div class="scroll-y" style="display:flex;flex-direction:column;gap:2px">
        ${focus.length ? focus.map((t) => topicRow(t, { compact: true })).join('') : `<div class="empty">Чисто! Просрочек и близких дедлайнов нет 🎉</div>`}
      </div>
    </div>
  </section>

  <section class="grid grid--3">
    ${d.perSubject.map((sub) => `
      <div class="card subject-card">
        <div class="subject-card__top">
          <div>
            <div class="subject-card__name">${esc(sub.name)}</div>
            <div class="subject-card__meta">${sub.done}/${sub.total} тем${sub.avgScore ? ` · средний балл ${sub.avgScore}` : ''}</div>
          </div>
          ${ring(sub.progress, sub.color)}
        </div>
        <div class="bar" style="height:6px"><div class="bar__fill" style="width:${sub.progress}%;background:linear-gradient(90deg,${sub.color},${sub.color}aa)"></div></div>
        <div class="subject-card__foot">
          <span>${sub.next ? `Следующая: <b>${fmtDate(sub.next.deadline)}</b>` : '<span style="color:var(--ok)">все темы закрыты</span>'}</span>
          ${sub.overdue ? `<span class="chip chip--danger">${sub.overdue} просроч.</span>` : `<span class="chip chip--ok">в графике</span>`}
        </div>
        <button class="btn btn--sm btn--ghost" data-view="deadlines" data-filter="subject" data-subject="${sub.id}">Открыть темы →</button>
      </div>`).join('')}
  </section>

  <section class="grid grid--2 grid--wide">
    <div class="card">
      <div class="card__head">
        <div><div class="card__title">План и факт</div><div class="card__hint">накопленные темы по неделям</div></div>
        <div class="topbar__spacer"></div>
        <div class="chart-legend"><span><i style="background:#a78bfa"></i>план</span><span><i style="background:#34d399"></i>факт</span></div>
      </div>
      <div class="chart-wrap">${lineChart(p)}</div>
    </div>
    <div class="card">
      <div class="card__head">
        <div><div class="card__title">Активность</div><div class="card__hint">минуты занятий, 3 недели</div></div>
        <div class="topbar__spacer"></div>
        <button class="btn btn--sm btn--ghost" data-action="add-log">+ занятие</button>
      </div>
      <div class="chart-wrap">${barChart({ ...a, color: '#6d8bff' })}</div>
    </div>
  </section>`;
}

// ───────────────────────────── вид: дедлайны ─────────────────────────────
function viewDeadlines() {
  const d = derive();
  const f = APP.filters;
  const today = d.today;

  const all = [...d.topics].sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999'));
  const q = f.q.trim().toLowerCase();
  let list = all.filter((t) => {
    if (f.subject !== 'all' && t.subjectId !== f.subject) return false;
    if (q && !t.title.toLowerCase().includes(q)) return false;
    if (f.status === 'overdue') return t.status !== 'done' && t.deadline && t.deadline < today;
    if (f.status === 'today') return t.status !== 'done' && t.deadline === today;
    if (f.status === 'week') return t.status !== 'done' && t.deadline && t.deadline >= today && daysBetween(today, t.deadline) <= 7;
    if (f.status === 'todo') return t.status !== 'done';
    if (f.status === 'done') return t.status === 'done';
    return true;
  });

  const counts = {
    all: all.length,
    overdue: d.overdue.length,
    today: d.todayDue.length,
    week: d.soon.length,
    todo: all.filter((t) => t.status !== 'done').length,
    done: d.done.length,
  };
  const F = (id, label) => `<button class="filter ${f.status === id ? 'is-active' : ''}" data-action="set-filter" data-status="${id}">${label}<span class="filter__count">${counts[id]}</span></button>`;

  // группировка
  const groups = [];
  if (f.status === 'all') {
    const overdue = list.filter((t) => t.status !== 'done' && t.deadline && t.deadline < today);
    const todayList = list.filter((t) => t.status !== 'done' && t.deadline === today);
    const week = list.filter((t) => t.status !== 'done' && t.deadline && t.deadline > today && daysBetween(today, t.deadline) <= 7);
    const later = list.filter((t) => t.status !== 'done' && (!t.deadline || (t.deadline > today && daysBetween(today, t.deadline) > 7)));
    const done = list.filter((t) => t.status === 'done');
    if (overdue.length) groups.push(['Просрочено', overdue]);
    if (todayList.length) groups.push(['Сегодня', todayList]);
    if (week.length) groups.push(['Ближайшие 7 дней', week]);
    if (later.length) groups.push(['Дальше по плану', later]);
    if (done.length) groups.push(['Выполнено', done]);
  } else {
    if (list.length) groups.push(['', list]);
  }

  return `
  <div class="card">
    <div class="row" style="justify-content:space-between;gap:12px">
      <div class="filters">${F('all', 'Все')}${F('overdue', 'Просрочено')}${F('today', 'Сегодня')}${F('week', '7 дней')}${F('todo', 'Не закрыто')}${F('done', 'Выполнено')}</div>
      <div class="row">
        <input class="input" style="width:200px;height:33px" placeholder="Поиск темы…" value="${esc(f.q)}" data-input="search" />
        <select class="select" style="width:190px;height:33px" data-input="subject-filter">
          <option value="all">Все предметы</option>
          ${APP.state.subjects.map((s) => `<option value="${s.id}" ${f.subject === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
        </select>
      </div>
    </div>
  </div>

  ${groups.length ? groups.map(([title, items]) => `
    <div class="card">
      ${title ? `<div class="card__head"><div class="card__title">${title}</div><div class="topbar__spacer"></div><span class="card__hint">${items.length}</span></div>` : ''}
      <div style="display:flex;flex-direction:column;gap:2px">${items.map((t) => topicRow(t)).join('')}</div>
    </div>`).join('') : `<div class="card"><div class="empty">Ничего не найдено. <button class="btn btn--sm" data-action="new-topic">Добавить тему</button></div></div>`}`;
}

// ───────────────────────────── вид: статистика ─────────────────────────────
function viewStats() {
  const d = derive();
  const s = APP.state;
  const p = planFactSeries();
  const a = activitySeries(28);
  const totalMinutes = s.logs.reduce((sum, l) => sum + (Number(l.minutes) || 0), 0);

  // прогноз
  const rate = d.ratePerWeek;
  const weeksToFinish = rate > 0 ? d.remaining / rate : Infinity;
  const finishDate = Number.isFinite(weeksToFinish) ? addDays(d.today, Math.round(weeksToFinish * 7)) : null;
  const onTime = finishDate && finishDate <= d.exam;

  // дедлайны по неделям (следующие 10 недель)
  const weekLabels = [], weekValues = [];
  for (let i = 0; i < 10; i++) {
    const start = addDays(d.today, i * 7);
    const end = addDays(start, 6);
    const count = d.topics.filter((t) => t.status !== 'done' && t.deadline && t.deadline >= start && t.deadline <= end).length;
    weekLabels.push(fmtDate(start));
    weekValues.push(count);
  }

  return `
  <section class="grid grid--3">
    ${statCard('Готовность программы', Math.round(d.pct) + '%', `${d.done.length} из ${d.topics.length} тем`)}
    ${statCard('Просрочено', String(d.overdue.length), d.overdue.length ? 'нужно закрыть' : 'всё под контролем', d.overdue.length ? 'var(--danger)' : 'var(--ok)')}
    ${statCard('Часов за всё время', Math.round(totalMinutes / 60), `${s.logs.length} занятий`)}
  </section>

  <div class="card">
    <div class="card__head"><div><div class="card__title">По предметам</div><div class="card__hint">прогресс, темп и ориентир по баллам</div></div></div>
    <table class="table">
      <thead><tr><th>Предмет</th><th>Прогресс</th><th>Тем</th><th>Просрочено</th><th>Средний балл</th><th>Цель</th><th>Ближайший дедлайн</th></tr></thead>
      <tbody>
        ${d.perSubject.map((sub) => `<tr>
          <td><span class="chip"><i class="chip__dot" style="background:${sub.color}"></i>${esc(sub.name)}</span></td>
          <td style="min-width:150px">
            <div class="row" style="gap:9px"><div class="bar" style="flex:1;min-width:70px"><div class="bar__fill" style="width:${sub.progress}%;background:linear-gradient(90deg,${sub.color},${sub.color}aa)"></div></div><b style="font-size:12px">${Math.round(sub.progress)}%</b></div>
          </td>
          <td>${sub.done}/${sub.total}</td>
          <td>${sub.overdue ? `<span class="chip chip--danger">${sub.overdue}</span>` : '—'}</td>
          <td>${sub.avgScore ?? '—'}</td>
          <td>${sub.targetScore ?? '—'}</td>
          <td>${sub.next ? fmtDate(sub.next.deadline) : '<span style="color:var(--ok)">—</span>'}</td>
        </tr>`).join('')}
      </tbody>
    </table>
  </div>

  <div class="card">
    <div class="card__head">
      <div><div class="card__title">План и факт</div><div class="card__hint">накопленное число тем — провал между линиями показывает отставание</div></div>
      <div class="topbar__spacer"></div>
      <div class="chart-legend"><span><i style="background:#a78bfa"></i>план</span><span><i style="background:#34d399"></i>факт</span></div>
    </div>
    <div class="chart-wrap">${lineChart({ ...p, height: 280, width: 1100 })}</div>
  </div>

  <section class="grid grid--2">
    <div class="card">
      <div class="card__head"><div><div class="card__title">Нагрузка по неделям</div><div class="card__hint">сколько дедлайнов впереди</div></div></div>
      <div class="chart-wrap">${barChart({ labels: weekLabels, values: weekValues, color: '#a78bfa', height: 190 })}</div>
    </div>
    <div class="card">
      <div class="card__head"><div><div class="card__title">Занятия</div><div class="card__hint">минуты за 4 недели</div></div><div class="topbar__spacer"></div>
        <button class="btn btn--sm btn--ghost" data-action="add-log">+ занятие</button></div>
      <div class="chart-wrap">${barChart({ ...a, color: '#34d399', height: 190 })}</div>
    </div>
  </section>

  <div class="card">
    <div class="card__head">
      <div><div class="card__title">Чек-листы заданий</div><div class="card__hint">сколько номеров заданий уже пройдено</div></div>
      <div class="topbar__spacer"></div>
      <button class="btn btn--sm btn--ghost" data-view="checklists">Открыть →</button>
    </div>
    ${(() => { const cl = checklistStats(); return APP.state.subjects.map((sub) => {
      const i = cl.per[sub.id];
      const pc = i.total ? Math.round((i.done / i.total) * 100) : 0;
      return `<div class="row" style="gap:10px;padding:7px 0">
        <span class="chip" style="min-width:132px"><i class="chip__dot" style="background:${sub.color}"></i>${esc(sub.short)}</span>
        <div class="bar" style="flex:1"><div class="bar__fill" style="width:${pc}%;background:linear-gradient(90deg,${sub.color},${sub.color}aa)"></div></div>
        <b style="font-size:12.5px;min-width:64px;text-align:right">${i.done}/${i.total} · ${pc}%</b>
      </div>`;
    }).join(''); })()}
  </div>

  <div class="card">
    <div class="card__head"><div class="card__title">Прогноз</div></div>
    <div class="grid grid--2" style="gap:16px">
      <div>
        <div class="note">При текущем темпе <b>${d.ratePerWeek.toFixed(1)}</b> ${plural(Math.round(d.ratePerWeek), 'тема', 'темы', 'тем')} в неделю вы закроете оставшиеся ${d.remaining} ${plural(d.remaining, 'тему', 'темы', 'тем')} ${finishDate ? `к <b>${fmtDateFull(finishDate)}</b>` : '— бесконечно долго'}.</div>
        <div class="hero__pace" style="margin-top:12px;${onTime ? 'border-color:rgba(52,211,153,.4)' : 'border-color:rgba(251,191,36,.4)'}">
          ${Number.isFinite(weeksToFinish) && onTime
            ? `✅ Вы успеваете к экзамену ${fmtDateFull(d.exam)} с запасом ${Math.max(0, daysBetween(finishDate, d.exam))} дней.`
            : `⚠️ При таком темпе не успеваете. Нужно <b>${d.needPerWeek.toFixed(1)}</b> темы в неделю.`}
        </div>
      </div>
      <div class="kv">
        <dt>Осталось дней</dt><dd>${d.daysLeft}</dd>
        <dt>Осталось тем</dt><dd>${d.remaining}</dd>
        <dt>Нужный темп</dt><dd>${d.needPerWeek.toFixed(1)} темы / неделю</dd>
        <dt>Фактический темп</dt><dd>${d.ratePerWeek.toFixed(1)} темы / неделю</dd>
        <dt>Часов за неделю</dt><dd>${(d.weekMinutes / 60).toFixed(1)} ч (цель ${s.settings.weeklyGoalHours || 12} ч)</dd>
        <dt>Дней подряд</dt><dd>${d.streak}</dd>
      </div>
    </div>
  </div>`;
}


// ───────────────────────────── вид: чек-листы заданий ─────────────────────────────
function clRow(sub, x) {
  const done = x.status === 'done';
  return `<div class="topic-row ${done ? '' : ''}">
    <button class="check ${done ? 'is-done' : ''}" data-action="cl-toggle" data-subject="${sub.id}" data-n="${x.n}" title="${done ? 'Снять отметку' : 'Отметить как пройденное'}">${icon('check', 13)}</button>
    <div class="topic-row__main">
      <div class="topic-row__title ${done ? 'is-done' : ''}">
        <span class="cl-num" style="background:${sub.color}22;color:${sub.color};border-color:${sub.color}55">${x.n}</span>
        ${esc(x.name)}
      </div>
      <div class="topic-row__sub">
        ${done ? `пройдено${x.date ? ' · ' + fmtDate(x.date) : ''}` : 'не пройдено'}
        ${x.score != null && x.score !== '' ? ` · ${Number(x.score)} балл(ов)` : ''}
      </div>
    </div>
    <input class="input" style="width:72px;height:30px" type="number" min="0" max="100" placeholder="балл"
      value="${x.score ?? ''}" data-input="cl-score" data-subject="${sub.id}" data-n="${x.n}" title="Сколько баллов получили за задание" />
    <button class="btn btn--icon btn--ghost" data-action="cl-rename" data-subject="${sub.id}" data-n="${x.n}" title="Переименовать">${icon('edit', 14)}</button>
  </div>`;
}

function viewChecklists() {
  const st = checklistStats();
  const f = APP.clFilter || 'all';
  const q = (APP.clQuery || '').trim().toLowerCase();
  const mode = APP.clMode || 'grid';
  const counts = { all: st.total, todo: st.total - st.done, done: st.done };
  const F = (id, label) => `<button class="filter ${f === id ? 'is-active' : ''}" data-action="cl-filter" data-f="${id}">${label}<span class="filter__count">${counts[id]}</span></button>`;

  const cards = APP.state.subjects.map((sub) => {
    const info = st.per[sub.id];
    const list = info.list.filter((x) => {
      if (f === 'todo' && x.status === 'done') return false;
      if (f === 'done' && x.status !== 'done') return false;
      if (q && !(String(x.n) === q || x.name.toLowerCase().includes(q))) return false;
      return true;
    });
    const pct = info.total ? (info.done / info.total) * 100 : 0;
    return `<div class="card">
      <div class="card__head">
        <div>
          <div class="card__title">${esc(sub.name)}</div>
          <div class="card__hint">${info.done} из ${info.total} заданий пройдено${info.done < info.total ? ` · осталось ${info.total - info.done}` : ' · всё закрыто 🎉'}</div>
        </div>
        <div class="topbar__spacer"></div>
        ${ring(pct, sub.color, 54, 5)}
      </div>
      <div class="bar" style="height:6px;margin-bottom:14px"><div class="bar__fill" style="width:${pct}%;background:linear-gradient(90deg,${sub.color},${sub.color}aa)"></div></div>
      ${list.length === 0
        ? `<div class="empty">По этому фильтру ничего нет</div>`
        : mode === 'grid'
          ? `<div class="cl-grid">${list.map((x) => `<button class="cl-tile ${x.status === 'done' ? 'is-done' : ''}"
                data-action="cl-toggle" data-subject="${sub.id}" data-n="${x.n}"
                style="--cl:${sub.color}" title="Задание ${x.n}. ${esc(x.name)} — ${x.status === 'done' ? 'пройдено' : 'не пройдено'}">
                <span>${x.n}</span>
              </button>`).join('')}</div>`
          : `<div style="display:flex;flex-direction:column;gap:2px">${list.map((x) => clRow(sub, x)).join('')}</div>`}
    </div>`;
  }).join('');

  return `
  <div class="card">
    <div class="row" style="justify-content:space-between;gap:12px">
      <div class="filters">${F('all', 'Все')}${F('todo', 'Не пройдено')}${F('done', 'Пройдено')}</div>
      <div class="row">
        <input class="input" style="width:180px;height:33px" placeholder="Номер или тема…" value="${esc(APP.clQuery || '')}" data-input="cl-search" />
        <div class="tabs">
          <button class="tab ${mode === 'grid' ? 'is-active' : ''}" data-action="cl-mode" data-mode="grid">Сетка</button>
          <button class="tab ${mode === 'list' ? 'is-active' : ''}" data-action="cl-mode" data-mode="list">Список</button>
        </div>
        <button class="btn btn--sm" data-action="cl-sync" title="Отметить задания, которые встречаются в выполненных темах">${icon('refresh', 14)} Отметить по темам</button>
      </div>
    </div>
    <div class="hero__pace" style="margin-top:14px">
      Пройдено <b>${st.done}</b> из ${st.total} заданий (${Math.round(st.pct)}%). Нажмите на номер, чтобы отметить задание —
      счётчик попадёт в статистику. В режиме «Список» можно править формулировки под свою школу и ставить баллы.
    </div>
  </div>
  ${cards}`;
}

/** Отмечает задания, номера которых встречаются в названиях выполненных тем («зад. 5», «задания 19–21») */
function syncChecklistFromTopics() {
  const numsOf = (title) => {
    const out = new Set();
    const re = /зад(?:ание|\.|ания|аний)?\s*([0-9]{1,2}(?:\s*[–—\-,]\s*[0-9]{1,2})*)/gi;
    let m;
    while ((m = re.exec(title))) {
      for (const part of m[1].split(',')) {
        const ends = part.split(/[–—\-]/).map((x) => Number(String(x).trim())).filter((n) => Number.isFinite(n));
        if (ends.length === 2) { for (let i = Math.min(...ends); i <= Math.max(...ends); i++) out.add(i); }
        else if (ends.length === 1) out.add(ends[0]);
      }
    }
    return out;
  };
  let marked = 0;
  for (const t of APP.state.topics) {
    if (t.status !== 'done') continue;
    const list = APP.state.checklist[t.subjectId];
    if (!list) continue;
    const nums = new Set([...numsOf(t.title), ...(Array.isArray(t.taskNums) ? t.taskNums.map(Number) : [])]);
    for (const n of nums) {
      const item = list.find((x) => Number(x.n) === n);
      if (item && item.status !== 'done') {
        item.status = 'done';
        item.date = t.completedAt || todayISO();
        marked++;
      }
    }
  }
  saveNow();
  render();
  toast(marked ? `Отмечено ${marked} ${plural(marked, 'задание', 'задания', 'заданий')} по выполненным темам` : 'Новых совпадений не нашлось — отметьте вручную', marked ? 'ok' : 'warn', 5000);
}

// ───────────────────────────── вид: материалы школы ─────────────────────────────
function viewImport() {
  const tab = APP.importTab;
  const prev = APP.importPreview;
  const sources = APP.state.sources || [];

  const tabs = `<div class="tabs">
    <button class="tab ${tab === 'csv' ? 'is-active' : ''}" data-action="import-tab" data-tab="csv">Файл / CSV</button>
    <button class="tab ${tab === 'link' ? 'is-active' : ''}" data-action="import-tab" data-tab="link">Календарь ICS</button>
    <button class="tab ${tab === 'text' ? 'is-active' : ''}" data-action="import-tab" data-tab="text">Текст</button>
  </div>`;

  const body = {
    csv: `<div class="field">
        <label class="field__label">CSV или таблица из школы</label>
        <input type="file" accept=".csv,.txt,.tsv" class="input" style="height:auto;padding:9px" data-input="import-file" />
        <div class="field__hint">Колонки распознаю автоматически: <b>предмет, тема, № задания, дедлайн, ссылка, балл, статус, комментарий</b>. Порядок любой. Excel → «Сохранить как» → <b>CSV UTF-8</b>.</div>
      </div>
      <div class="field">
        <label class="field__label">…или вставьте CSV прямо сюда</label>
        <textarea class="textarea" data-input="import-text" placeholder="предмет;тема;дедлайн;ссылка&#10;Русский;Сочинение: комментарий;2027-02-14;https://example.com/lesson/101&#10;Математика;Параметр;15.03.2027;https://example.com/lesson/102"></textarea>
      </div>`,
    link: `<div class="field">
        <label class="field__label">Ссылка на ICS-календарь школы</label>
        <input class="input" data-input="import-url" placeholder="https://school.ru/calendar/123.ics" value="${esc(sources.find((s) => s.kind === 'ics')?.url || '')}" />
        <div class="field__hint">Подходит любой экспорт календаря в формате .ics — из Google Календаря, Яндекс Календаря или личного кабинета школы. Если ссылка не открывается (у многих календарей стоит защита CORS) — скачайте файл .ics и загрузите его ниже.</div>
        <input type="file" accept=".ics,text/calendar" class="input" data-input="import-ics-file" />
      </div>`,
    text: `<div class="field">
        <label class="field__label">Список тем — по одной в строке</label>
        <textarea class="textarea" data-input="import-text" placeholder="Русский | Правописание НЕ и НИ | 2027-01-20&#10;Информатика | Теория игр | 12.02.2027&#10;Параметр, графический метод 01.03.2027"></textarea>
        <div class="field__hint">Форматы: <code>Предмет | Тема | Дата</code>, <code>Тема | Предмет | Дата</code> или <code>Тема 12.02.2027</code>.</div>
      </div>`,
  }[tab];

  const preview = prev ? `
    <div class="card">
      <div class="card__head">
        <div><div class="card__title">Предпросмотр импорта</div><div class="card__hint">нашёл ${prev.topics.length} ${plural(prev.topics.length, 'тему', 'темы', 'тем')} · проверьте предметы и даты</div></div>
        <div class="topbar__spacer"></div>
        <button class="btn btn--sm btn--ghost" data-action="import-cancel">Отменить</button>
        <button class="btn btn--sm btn--primary" data-action="import-commit">Импортировать выбранные</button>
      </div>
      ${prev.warning ? `<div class="note" style="margin-bottom:10px;color:var(--warn)">${esc(prev.warning)}</div>` : ''}
      <div class="scroll-y" style="max-height:340px">
        <table class="table">
          <thead><tr><th style="width:34px"></th><th>Тема</th><th style="width:170px">Предмет</th><th style="width:140px">Дедлайн</th><th style="width:60px"></th></tr></thead>
          <tbody>
            ${prev.topics.map((t, i) => `<tr>
              <td><input type="checkbox" ${t.include !== false ? 'checked' : ''} data-input="prev-include" data-i="${i}" /></td>
              <td>${esc(t.title)}</td>
              <td><select class="select" style="height:30px" data-input="prev-subject" data-i="${i}">
                ${APP.state.subjects.map((s) => `<option value="${s.id}" ${t.subjectId === s.id ? 'selected' : ''}>${esc(s.short)}</option>`).join('')}
              </select></td>
              <td><input class="input" style="height:30px" type="date" value="${t.deadline || ''}" data-input="prev-date" data-i="${i}" /></td>
              <td>${t.duplicate ? '<span class="chip chip--warn">дубль</span>' : ''}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>` : '';

  return `
  <div class="card">
    <div class="card__head">
      <div><div class="card__title">Материалы и темы из онлайн-школы</div>
      <div class="card__hint">три способа подтянуть программу — выбирайте любой</div></div>
    </div>
    <div class="grid grid--3" style="gap:14px">
      <div class="card" style="background:rgba(255,255,255,0.03)">
        <div class="step"><span class="step__n">1</span><div><b>Экспорт файла.</b> В личном кабинете школы найдите «Расписание / Домашние задания» → выгрузите CSV или Excel. Excel сохраните как CSV UTF-8 и загрузите слева.</div></div>
      </div>
      <div class="card" style="background:rgba(255,255,255,0.03)">
        <div class="step"><span class="step__n">2</span><div><b>Календарь ICS.</b> Если школа даёт календарь (или вы ведёте его в Google/Яндексе) — вставьте ссылку .ics, темы подтянутся с датами автоматически.</div></div>
      </div>
      <div class="card" style="background:rgba(255,255,255,0.03)">
        <div class="step"><span class="step__n">3</span><div><b>Копипаст.</b> Просто скопируйте список тем со страницы курса — я разберу строки, даты и предметы.</div></div>
      </div>
    </div>
    <div class="note" style="margin-top:14px">
      Прямого API у большинства онлайн-школ нет, поэтому «живая» синхронизация возможна через ICS-ссылку (её можно обновлять одной кнопкой) либо импортом файла.
      Знаю, что вы учитесь не в Фоксфорде/Умскул/Сотке — скажите название школы, и я добавлю точный парсер её выгрузки.
    </div>
  </div>

  <div class="card">
    <div class="row" style="justify-content:space-between;margin-bottom:14px">
      ${tabs}
      <div class="row">
        <button class="btn btn--sm" data-action="download-xlsx">${icon('download', 14)} Шаблон Excel</button>
        <button class="btn btn--sm btn--ghost" data-action="download-template">Шаблон CSV</button>
        <button class="btn btn--sm btn--primary" data-action="import-parse" data-type="${tab === 'link' ? 'ics' : tab === 'csv' ? 'csv' : 'text'}">${icon('refresh', 14)} Разобрать</button>
      </div>
    </div>
    <div class="modal__body">${body}</div>
  </div>

  ${preview}

  ${sources.length ? `<div class="card">
    <div class="card__head"><div class="card__title">Сохранённые источники</div></div>
    ${sources.map((s) => `<div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border)">
      <div><div style="font-size:13px">${esc(s.url || s.name || '—')}</div><div class="card__hint">${esc(s.kind)} · обновлено ${s.lastSync ? new Date(s.lastSync).toLocaleString('ru-RU') : '—'}</div></div>
      <button class="btn btn--sm" data-action="sync-source" data-url="${esc(s.url || '')}">Обновить</button>
    </div>`).join('')}
  </div>` : ''}`;
}

// ───────────────────────────── вид: настройки ─────────────────────────────
function viewSettings() {
  const st = APP.state.settings;
  const tg = st.telegram;
  const log = APP.notifLog || [];

  return `
  <div class="card">
    <div class="card__head"><div><div class="card__title">Основное</div><div class="card__hint">экзамен, цель и часовой пояс</div></div><div class="topbar__spacer"></div><span class="badge-soft" id="saveState">всё сохранено</span></div>
    <form id="mainForm" class="form-grid form-grid--3">
      <div class="field"><label class="field__label">Дата экзамена</label><input class="input" type="date" name="examDate" value="${st.examDate}" /></div>
      <div class="field"><label class="field__label">Цель, часов в неделю</label><input class="input" type="number" min="1" max="80" name="weeklyGoalHours" value="${st.weeklyGoalHours || 12}" /></div>
      <div class="field"><label class="field__label">Часовой пояс</label>
        <select class="select" name="timezone">
          ${['Asia/Krasnoyarsk', 'Asia/Novosibirsk', 'Asia/Irkutsk', 'Europe/Moscow', 'Asia/Yekaterinburg', 'UTC'].map((z) => `<option ${st.timezone === z ? 'selected' : ''}>${z}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label class="field__label">Целевые баллы</label>
        <div class="row" style="gap:8px">
          ${APP.state.subjects.map((s) => `<label class="chip" style="padding:5px 9px"><i class="chip__dot" style="background:${s.color}"></i>${esc(s.short)}
            <input class="input" style="width:56px;height:26px;padding:0 6px;margin-left:4px" type="number" min="0" max="100" name="target_${s.id}" value="${s.targetScore ?? ''}" /></label>`).join('')}
        </div>
      </div>
      <div class="field"><label class="field__label">Уведомления в браузере</label>
        <label class="switch"><input type="checkbox" name="browserNotifications" ${st.browserNotifications ? 'checked' : ''} /><span class="switch__track"></span>
          <span class="field__hint">показывать поверх окон, когда вкладка открыта</span></label>
        <button type="button" class="btn btn--sm" data-action="ask-permission">Разрешить уведомления</button>
      </div>
      <div class="field"><label class="field__label">Сейчас в вашем поясе</label><div class="input" style="display:flex;align-items:center">${nowHM()} · ${todayISO()}</div></div>
    </form>
    <div class="row row--end" style="margin-top:14px"><button class="btn btn--primary" data-action="save-main">Сохранить</button></div>
  </div>

  <div class="card">
    <div class="card__head">
      <div><div class="card__title">Telegram-напоминания</div><div class="card__hint">главное: пока дедлайн не закрыт — сообщения повторяются</div></div>
      <div class="topbar__spacer"></div>
      <span class="chip ${tg.enabled && tg.botToken && tg.chatId ? 'chip--ok' : 'chip--warn'}">${tg.enabled && tg.botToken && tg.chatId ? 'подключено' : 'не настроено'}</span>
    </div>

    <div class="grid grid--2" style="gap:18px">
      <div style="display:flex;flex-direction:column;gap:10px">
        <div class="step"><span class="step__n">1</span><div>В Telegram откройте <b>@BotFather</b> → <code>/newbot</code> → придумайте имя. Он выдаст токен вида <code>123456:AA…</code>.</div></div>
        <div class="step"><span class="step__n">2</span><div>Напишите своему боту любое сообщение (иначе он не сможет писать первым).</div></div>
        <div class="step"><span class="step__n">3</span><div>Вставьте токен ниже и нажмите «Узнать chat_id» — я найду ваш чат автоматически.</div></div>
        <div class="step"><span class="step__n">4</span><div>Нажмите «Отправить тест» и включите тумблер напоминаний.</div></div>
      </div>

      <form id="tgForm" class="modal__body">
        <div class="field"><label class="field__label">Токен бота</label>
          <input class="input" type="password" name="botToken" placeholder="123456789:AAH…" value="${esc(tg.botToken || '')}" />
        </div>
        <div class="field"><label class="field__label">chat_id</label>
          <div class="row"><input class="input" name="chatId" placeholder="например 123456789" value="${esc(tg.chatId || '')}" style="flex:1" />
            <button type="button" class="btn btn--sm" data-action="tg-discover">Узнать chat_id</button></div>
          ${APP.tgChats.length ? `<div class="row" style="gap:6px">${APP.tgChats.map((c) => `<button type="button" class="chip" data-action="pick-chat" data-id="${esc(c.id)}">${esc(c.title)} · ${esc(c.id)}</button>`).join('')}</div>` : ''}
        </div>
        <div class="form-grid">
          <div class="field"><label class="field__label">Повторять каждые</label>
            <select class="select" name="remindEveryMinutes">
              ${[[30, '30 минут'], [60, '1 час'], [120, '2 часа'], [180, '3 часа'], [360, '6 часов']].map(([v, l]) => `<option value="${v}" ${Number(tg.remindEveryMinutes) === v ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
          </div>
          <div class="field"><label class="field__label">Дайджест в</label>
            <select class="select" name="digestHour">
              ${Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${Number(tg.digestHour) === h ? 'selected' : ''}>${pad2(h)}:00</option>`).join('')}
            </select>
          </div>
          <div class="field"><label class="field__label">Тихие часы с</label><input class="input" type="time" name="quietFrom" value="${tg.quietFrom || '23:00'}" /></div>
          <div class="field"><label class="field__label">по</label><input class="input" type="time" name="quietTo" value="${tg.quietTo || '08:00'}" /></div>
        </div>
        <label class="switch"><input type="checkbox" name="enabled" ${tg.enabled ? 'checked' : ''} /><span class="switch__track"></span>
          <span style="font-size:13px;font-weight:650">Включить напоминания о просрочке</span></label>
        <div class="row">
          <button type="button" class="btn btn--primary btn--sm" data-action="save-tg">${icon('check', 14)} Сохранить</button>
          <button type="button" class="btn btn--sm" data-action="tg-test">${icon('send', 14)} Отправить тест</button>
          <button type="button" class="btn btn--sm" data-action="tg-check">${icon('bell', 14)} Проверить просрочки</button>
        </div>
        <div class="field__hint">Пока вкладка с трекером открыта, проверка идёт каждую минуту: при просрочке уходит сообщение в Telegram и повторяется с выбранным интервалом (кроме тихих часов), пока тема не отмечена выполненной. Для напоминаний при закрытом браузере используйте GitHub Actions (инструкция в README, файл <code>tools/telegram-check.mjs</code>).</div>
      </form>
    </div>
  </div>

  ${APP.lastCheck ? `<div class="card">
    <div class="card__head"><div class="card__title">Результат последней проверки</div></div>
    <div class="note">Просрочено: <b>${APP.lastCheck.overdue}</b> · на сегодня: <b>${APP.lastCheck.dueToday}</b><br/>
      Отправлено: ${APP.lastCheck.sent.length ? esc(APP.lastCheck.sent.join(', ')) : '—'}<br/>
      ${APP.lastCheck.skipped.length ? `Пропущено: ${esc(APP.lastCheck.skipped.slice(0, 6).join('; '))}` : ''}</div>
  </div>` : ''}

  <div class="card">
    <div class="card__head"><div><div class="card__title">Журнал уведомлений</div><div class="card__hint">последние отправленные сообщения</div></div>
      <div class="topbar__spacer"></div><button class="btn btn--sm btn--ghost" data-action="reload-log">${icon('refresh', 14)} Обновить</button></div>
    ${log.length ? `<div class="scroll-y" style="display:flex;flex-direction:column;gap:8px">
      ${log.slice(0, 20).map((l) => `<div style="padding:9px 11px;border:1px solid var(--border);border-radius:11px;background:rgba(255,255,255,.03)">
        <div class="row" style="justify-content:space-between"><span class="badge-soft">${esc(l.kind)}</span><span class="card__hint">${new Date(l.at).toLocaleString('ru-RU')}</span></div>
        <div class="note" style="margin-top:5px;white-space:pre-wrap">${esc(String(l.text || '').replace(/<[^>]+>/g, ''))}</div>
      </div>`).join('')}
    </div>` : `<div class="empty">Пока ничего не отправлялось.</div>`}
  </div>

  <div class="card">
    <div class="card__head"><div><div class="card__title">Данные</div><div class="card__hint">бэкап и перенос на другое устройство</div></div></div>
    <div class="row">
      <button class="btn btn--sm" data-action="export-json">Скачать бэкап JSON</button>
      <label class="btn btn--sm" style="position:relative;overflow:hidden">Загрузить бэкап
        <input type="file" accept=".json" data-input="restore-json" style="position:absolute;inset:0;opacity:0;cursor:pointer" />
      </label>
      <button class="btn btn--sm btn--ghost" data-action="download-state-json">state.json для GitHub Actions</button>
      <button class="btn btn--sm btn--danger" data-action="reset-template">Сбросить к шаблону ЕГЭ</button>
    </div>
    <div class="note" style="margin-top:12px">
      Все данные хранятся в этом браузере (localStorage) — сервера нет. Чтобы перенести прогресс на телефон,
      скачайте бэкап и загрузите его там. Файл <code>state.json</code> положите в папку <code>data/</code> репозитория —
      так GitHub Actions сможет присылать напоминания, даже когда браузер закрыт.
    </div>
  </div>`;
}

// ───────────────────────────── рендер ─────────────────────────────
const TITLES = {
  overview: ['Обзор', 'главное за сегодня'],
  deadlines: ['Дедлайны', 'все темы и сроки'],
  checklists: ['Чек-листы', 'номера заданий по предметам'],
  stats: ['Статистика', 'прогресс, темп, прогноз'],
  import: ['Материалы школы', 'импорт тем и дедлайнов'],
  settings: ['Настройки', 'экзамен, уведомления, данные'],
};

function render() {
  const d = derive();
  $$('[data-nav]').forEach((el) => el.classList.toggle('is-active', el.dataset.nav === APP.view));
  const [title, sub] = TITLES[APP.view] || TITLES.overview;
  $('#viewTitle').textContent = title;
  $('#viewSub').textContent = `${sub} · ${fmtDateFull(d.today)}`;
  $('#sideDays').textContent = d.daysLeft;
  $('#brandSub').textContent = `${APP.state.subjects.length} ${plural(APP.state.subjects.length, 'предмет', 'предмета', 'предметов')} · ${fmtDate(d.exam)}`;

  const cl = checklistStats();
  const clBadge = $('#navCheck');
  if (clBadge) {
    const left = cl.total - cl.done;
    clBadge.textContent = cl.done + '/' + cl.total;
    clBadge.hidden = false;
    clBadge.className = 'nav__badge nav__badge--muted';
  }

  const badge = $('#navOverdue');
  if (d.overdue.length) { badge.hidden = false; badge.textContent = d.overdue.length; } else badge.hidden = true;

  const tg = APP.state.settings.telegram;
  const tgOn = tg.enabled && tg.botToken && tg.chatId;
  $('#tgDot').className = 'dot' + (tgOn ? ' dot--on' : '');
  $('#tgStateText').textContent = tgOn ? 'Telegram подключён' : 'Telegram не подключён';
  const stEl = $('#storageState');
  if (stEl) stEl.textContent = IS_FILE ? 'локальный файл · данные в браузере' : 'данные в браузере';

  const pills = [];
  pills.push(`<span class="pill ${d.overdue.length ? 'pill--danger' : 'pill--ok'}">${d.overdue.length ? `${icon('bell', 15)} Просрочено: ${d.overdue.length}` : `${icon('check', 15)} Просрочек нет`}</span>`);
  if (d.todayDue.length) pills.push(`<span class="pill pill--warn">${icon('clock', 15)} Сегодня: ${d.todayDue.length}</span>`);
  pills.push(`<span class="pill">${icon('clock', 15)} ${nowHM()}</span>`);
  $('#topbarPills').innerHTML = pills.join('');

  const view = $('#view');
  view.innerHTML = {
    overview: viewOverview, deadlines: viewDeadlines, checklists: viewChecklists,
    stats: viewStats, import: viewImport, settings: viewSettings,
  }[APP.view]();

  $$('[data-icon]').forEach((el) => { el.innerHTML = icon(el.dataset.icon, 17); });
  renderSaveIndicator();
  if (APP.view === 'settings') loadNotifLog();
}

function setView(view, opts = {}) {
  APP.view = view;
  if (opts.filter) APP.filters.status = opts.filter;
  if (opts.subject) APP.filters.subject = opts.subject;
  location.hash = view;
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ───────────────────────────── тосты и модалки ─────────────────────────────
function toast(text, kind = 'ok', ms = 3200) {
  const el = document.createElement('div');
  el.className = `toast toast--${kind}`;
  el.innerHTML = `<div style="flex:1">${esc(text)}</div>`;
  $('#toasts').append(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateY(8px)'; setTimeout(() => el.remove(), 250); }, ms);
}

function openModal(html) {
  const root = $('#modalRoot');
  root.innerHTML = `<div class="modal-back" data-close="1"><div class="modal">${html}</div></div>`;
  root.querySelector('.modal-back').addEventListener('mousedown', (e) => { if (e.target.dataset.close) closeModal(); });
}
function closeModal() { $('#modalRoot').innerHTML = ''; }

function topicModal(id) {
  const t = id ? APP.state.topics.find((x) => x.id === id) : null;
  const today = todayISO();
  const subject = t?.subjectId || APP.state.subjects[0].id;
  openModal(`
    <div class="modal__head"><div class="modal__title">${t ? 'Тема и дедлайн' : 'Новая тема'}</div><div class="topbar__spacer"></div>
      <button class="btn btn--icon btn--ghost" data-action="close-modal">${icon('x', 16)}</button></div>
    <form id="topicForm" class="modal__body" data-id="${t?.id || ''}">
      <div class="field"><label class="field__label">Тема</label>
        <input class="input" name="title" required placeholder="Например: Параметр, графический метод" value="${esc(t?.title || '')}" /></div>
      <div class="form-grid">
        <div class="field"><label class="field__label">Предмет</label>
          <select class="select" name="subjectId">${APP.state.subjects.map((s) => `<option value="${s.id}" ${subject === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>
        <div class="field"><label class="field__label">Дедлайн</label>
          <input class="input" type="date" name="deadline" value="${t?.deadline || addDays(today, 7)}" /></div>
        <div class="field"><label class="field__label">Оценка за тему (0–100)</label>
          <input class="input" type="number" min="0" max="100" name="score" value="${t?.score ?? ''}" placeholder="необязательно" /></div>
        <div class="field"><label class="field__label">Планируемое время, мин</label>
          <input class="input" type="number" min="5" step="5" name="estimateMin" value="${t?.estimateMin || 90}" /></div>
        <div class="field"><label class="field__label">№ задания ЕГЭ</label>
          <input class="input" name="taskNums" placeholder="например 5 или 19-21" value="${esc((t?.taskNums || []).join(', '))}" /></div>
      </div>
      <div class="field"><label class="field__label">Статус</label>
        <select class="select" name="status">
          <option value="todo" ${t?.status === 'todo' || !t ? 'selected' : ''}>Не начата</option>
          <option value="in_progress" ${t?.status === 'in_progress' ? 'selected' : ''}>В работе</option>
          <option value="done" ${t?.status === 'done' ? 'selected' : ''}>Выполнена</option>
        </select></div>
      <div class="field"><label class="field__label">Ссылка на материал из школы</label>
        <input class="input" name="link" placeholder="https://school.ru/lesson/123" value="${esc(t?.link || '')}" />
        <div class="field__hint">Откроется кликом прямо из списка тем. Можно вставить ссылку на вебинар, конспект или домашку.</div>
      </div>
      <div class="field"><label class="field__label">Заметки</label>
        <textarea class="textarea" name="notes" style="min-height:80px" placeholder="Что разобрать, ссылки на материалы…">${esc(t?.notes || '')}</textarea></div>
      <div class="modal__foot">
        ${t ? `<button type="button" class="btn btn--danger btn--sm" data-action="delete-topic" data-id="${t.id}">Удалить</button>` : ''}
        <div style="flex:1"></div>
        <button type="button" class="btn btn--sm" data-action="close-modal">Отмена</button>
        <button class="btn btn--primary btn--sm" data-action="save-topic" data-id="${t?.id || ''}">Сохранить</button>
      </div>
    </form>`);
}

function logModal() {
  const today = todayISO();
  openModal(`
    <div class="modal__head"><div class="modal__title">Добавить занятие</div><div class="topbar__spacer"></div>
      <button class="btn btn--icon btn--ghost" data-action="close-modal">${icon('x', 16)}</button></div>
    <form id="logForm" class="modal__body">
      <div class="form-grid">
        <div class="field"><label class="field__label">Дата</label><input class="input" type="date" name="date" value="${today}" /></div>
        <div class="field"><label class="field__label">Минуты</label><input class="input" type="number" min="5" step="5" name="minutes" value="90" /></div>
      </div>
      <div class="field"><label class="field__label">Предмет</label>
        <select class="select" name="subjectId">${APP.state.subjects.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></div>
      <div class="field"><label class="field__label">Комментарий</label><input class="input" name="note" placeholder="Что делали" /></div>
      <div class="modal__foot"><button type="button" class="btn btn--sm" data-action="close-modal">Отмена</button>
        <button class="btn btn--primary btn--sm" data-action="save-log">Добавить</button></div>
    </form>`);
}

// ───────────────────────────── действия ─────────────────────────────
async function handleAction(action, el) {
  const id = el.dataset.id;
  switch (action) {
    case 'new-topic': topicModal(null); break;
    case 'edit-topic': topicModal(id); break;
    case 'close-modal': closeModal(); break;
    case 'toggle-done': {
      const t = APP.state.topics.find((x) => x.id === id);
      if (!t) break;
      if (t.status === 'done') { t.status = 'todo'; t.completedAt = null; }
      else {
        t.status = 'done'; t.completedAt = todayISO();
        const mins = Number(t.estimateMin) || 90;
        APP.state.logs.push({ id: uid('log'), date: t.completedAt, subjectId: t.subjectId, topicId: t.id, minutes: mins, note: `Пройдено: ${t.title}` });
        toast('Тема закрыта — напоминания по ней остановлены', 'ok');
      }
      saveNow(); render(); break;
    }
    case 'postpone': {
      const t = APP.state.topics.find((x) => x.id === id);
      if (!t) break;
      t.deadline = addDays(t.deadline || todayISO(), 7);
      save({ quiet: true }); render(); toast('Дедлайн сдвинут на 7 дней', 'warn'); break;
    }
    case 'save-topic': {
      const form = $('#topicForm');
      const data = Object.fromEntries(new FormData(form).entries());
      if (!data.title.trim()) { toast('Введите название темы', 'err'); break; }
      const score = data.score === '' ? null : clamp(Number(data.score), 0, 100);
      if (id) {
        const t = APP.state.topics.find((x) => x.id === id);
        Object.assign(t, {
          title: data.title.trim(), subjectId: data.subjectId, deadline: data.deadline, score,
          estimateMin: Number(data.estimateMin) || 90, status: data.status, notes: data.notes,
          link: normalizeLink(data.link || ''), taskNums: parseTaskNums(data.taskNums || ''),
        });
        if (data.status === 'done' && !t.completedAt) t.completedAt = todayISO();
        if (data.status !== 'done') t.completedAt = null;
      } else {
        APP.state.topics.push({
          id: uid('topic'), title: data.title.trim(), subjectId: data.subjectId, deadline: data.deadline,
          score, estimateMin: Number(data.estimateMin) || 90, status: data.status, notes: data.notes,
          link: normalizeLink(data.link || ''), taskNums: parseTaskNums(data.taskNums || ''),
          source: 'manual', completedAt: data.status === 'done' ? todayISO() : null, createdAt: todayISO(),
        });
      }
      closeModal(); save({ quiet: true }); render(); toast('Тема сохранена', 'ok'); break;
    }
    case 'delete-topic': {
      APP.state.topics = APP.state.topics.filter((x) => x.id !== id);
      closeModal(); save({ quiet: true }); render(); toast('Тема удалена', 'warn'); break;
    }
    case 'save-log': {
      const data = Object.fromEntries(new FormData($('#logForm')).entries());
      APP.state.logs.push({ id: uid('log'), date: data.date, subjectId: data.subjectId, minutes: Number(data.minutes) || 0, note: data.note || '' });
      closeModal(); save({ quiet: true }); render(); toast('Занятие добавлено', 'ok'); break;
    }
    case 'add-log': logModal(); break;
    case 'set-filter': APP.filters.status = el.dataset.status; render(); break;
    case 'cl-filter': APP.clFilter = el.dataset.f; render(); break;
    case 'cl-mode': APP.clMode = el.dataset.mode; render(); break;
    case 'cl-toggle': {
      const item = (APP.state.checklist[el.dataset.subject] || []).find((x) => Number(x.n) === Number(el.dataset.n));
      if (!item) break;
      if (item.status === 'done') { item.status = 'todo'; item.date = null; }
      else { item.status = 'done'; item.date = todayISO(); }
      saveNow();
      render();
      break;
    }
    case 'cl-rename': {
      const item = (APP.state.checklist[el.dataset.subject] || []).find((x) => Number(x.n) === Number(el.dataset.n));
      if (!item) break;
      const name = prompt(`Задание ${item.n} — как называется в вашей программе?`, item.name);
      if (name === null) break;
      item.name = name.trim() || item.name;
      saveNow();
      render();
      break;
    }
    case 'cl-sync': syncChecklistFromTopics(); break;
    case 'cl-reset': {
      if (!confirm('Снять все отметки в чек-листах?')) break;
      for (const k of Object.keys(APP.state.checklist)) APP.state.checklist[k].forEach((x) => { x.status = 'todo'; x.date = null; });
      saveNow(); render(); toast('Отметки сняты', 'warn');
      break;
    }
    case 'import-tab': APP.importTab = el.closest('[data-tab]')?.dataset.tab || el.dataset.tab; APP.importPreview = null; render(); break;
    case 'import-parse': await doImport(el.dataset.type); break;
    case 'import-cancel': APP.importPreview = null; render(); break;
    case 'import-commit': await commitImport(); break;
    case 'sync-source': {
      APP.importTab = 'link'; await doImport('ics', el.dataset.url); break;
    }
    case 'download-template': {
      const rows = [
        ['предмет', 'тема', 'номер задания', 'дедлайн', 'ссылка', 'балл', 'статус', 'комментарий'],
        ['Русский язык', 'Сочинение: проблема и комментарий', '27', '14.02.2027', 'https://example.com/lesson/101', '', 'Не начата', 'вебинар 12.02'],
        ['Профильная математика', 'Параметр: графический метод', '18', '15.03.2027', 'https://example.com/lesson/102', '', 'В работе', ''],
        ['Информатика', 'Теория игр: две кучи', '19-21', '02.04.2027', 'https://example.com/lesson/103', '85', 'Выполнена', 'разбор у эксперта'],
      ];
      const csv = '\uFEFF' + rows.map((r) => r.map((c) => /[;\n"]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c).join(';')).join('\n');
      downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'ege-materialy.csv');
      break;
    }
    case 'download-xlsx': {
      if (IS_FILE) {
        toast('Excel-шаблон лежит рядом с приложением: папка templates/ → ege-materialy-shablon.xlsx', 'warn', 7000);
        break;
      }
      const a = document.createElement('a');
      a.href = './templates/ege-materialy-shablon.xlsx';
      a.download = 'ege-materialy-shablon.xlsx';
      a.click();
      break;
    }
    case 'save-main': {
      const f = $('#mainForm');
      const data = Object.fromEntries(new FormData(f).entries());
      APP.state.settings.examDate = data.examDate || APP.state.settings.examDate;
      APP.state.settings.weeklyGoalHours = Number(data.weeklyGoalHours) || 12;
      APP.state.settings.timezone = data.timezone;
      APP.state.settings.browserNotifications = !!data.browserNotifications;
      APP.state.subjects.forEach((s) => { const v = data[`target_${s.id}`]; s.targetScore = v === '' ? null : Number(v); });
      await save({ quiet: true });
      toast('Настройки сохранены', 'ok'); render(); break;
    }
    case 'save-tg': {
      const data = Object.fromEntries(new FormData($('#tgForm')).entries());
      const tg = APP.state.settings.telegram;
      Object.assign(tg, {
        botToken: data.botToken.trim(), chatId: data.chatId.trim(),
        remindEveryMinutes: Number(data.remindEveryMinutes), digestHour: Number(data.digestHour),
        quietFrom: data.quietFrom, quietTo: data.quietTo, enabled: !!data.enabled,
      });
      await save({ quiet: true });
      toast('Telegram-настройки сохранены', 'ok'); render(); break;
    }
    case 'pick-chat': {
      $$('[data-action="pick-chat"]').forEach((b) => b.classList.remove('chip--ok'));
      el.classList.add('chip--ok');
      const input = $('#tgForm [name="chatId"]');
      if (input) input.value = id;
      break;
    }
    case 'tg-discover': {
      const token = $('#tgForm [name="botToken"]').value.trim();
      if (!token) return toast('Сначала вставьте токен бота', 'err');
      try {
        el.disabled = true;
        const updates = await tgFetch('getUpdates', token);
        const chats = new Map();
        for (const upd of updates || []) {
          const chat = upd.message?.chat || upd.channel_post?.chat || upd.edited_message?.chat;
          if (chat) chats.set(String(chat.id), chat.title || [chat.first_name, chat.username].filter(Boolean).join(' ') || 'чат');
        }
        APP.tgChats = [...chats].map(([cid, title]) => ({ id: cid, title }));
        render();
        toast(APP.tgChats.length ? 'Нашёл чаты — выберите нужный' : 'Чатов нет: напишите боту любое сообщение и повторите', APP.tgChats.length ? 'ok' : 'warn', 5000);
      } catch (e) { toast('Telegram: ' + e.message, 'err', 6000); } finally { el.disabled = false; }
      break;
    }
    case 'tg-test': {
      const token = $('#tgForm [name="botToken"]').value.trim();
      const chatId = $('#tgForm [name="chatId"]').value.trim();
      if (!token || !chatId) return toast('Нужны токен и chat_id', 'err');
      try {
        await tgSendText(token, chatId, '✅ <b>Трекер подключён!</b>\nТеперь я напишу, если дедлайн просрочен, и буду напоминать, пока вы не отметите тему выполненной.');
        addNotifLog('test', 'Тестовое сообщение');
        toast('Тестовое сообщение отправлено — проверьте Telegram', 'ok');
      } catch (e) { toast('Ошибка: ' + e.message, 'err', 6000); }
      break;
    }
    case 'tg-check': {
      try {
        APP.lastCheck = await reminderCheck({ force: true });
        const n = APP.lastCheck.sent.length;
        toast(`Проверено. Просрочено: ${APP.lastCheck.overdue}, отправлено: ${n}`, n ? 'ok' : 'warn', 4500);
        render();
      } catch (e) { toast(e.message, 'err'); }
      break;
    }
    case 'ask-permission': {
      if (!('Notification' in window)) return toast('Браузер не поддерживает уведомления', 'err');
      const p = await Notification.requestPermission();
      toast(p === 'granted' ? 'Уведомления разрешены' : 'Разрешение не выдано', p === 'granted' ? 'ok' : 'warn');
      break;
    }
    case 'reload-log': { loadNotifLog(); render(); break; }
    case 'download-state-json': {
      // токен бота в файл не попадает — он уходит только в GitHub Secrets
      const safe = clone(APP.state);
      if (safe.settings?.telegram) { safe.settings.telegram.botToken = ''; safe.settings.telegram.chatId = ''; }
      delete safe.notify;
      delete safe.notifLog;
      downloadBlob(new Blob([JSON.stringify(safe, null, 1)], { type: 'application/json' }), 'state.json');
      toast('state.json сохранён (без токена). Положите его в папку data/ репозитория', 'ok', 6000);
      break;
    }
    case 'reset-template': {
      if (!confirm('Сбросить всё к шаблону ЕГЭ? Ваши темы, оценки и занятия будут удалены.')) break;
      APP.state = clone(window.EGE_SEED);
      normalizeState();
      persistLocal();
      render();
      toast('Данные сброшены к шаблону', 'warn');
      break;
    }
    case 'export-json': {
      downloadBlob(new Blob([JSON.stringify(APP.state, null, 2)], { type: 'application/json' }), `ege-backup-${todayISO()}.json`);
      break;
    }
    default: break;
  }
}

function loadNotifLog() {
  APP.notifLog = Array.isArray(APP.state?.notifLog) ? APP.state.notifLog : [];
}

/** запись в журнал (хранится вместе с данными) */
function addNotifLog(kind, text, extra = {}) {
  APP.state.notifLog = APP.state.notifLog || [];
  APP.state.notifLog.unshift({ kind, text, at: new Date().toISOString(), ...extra });
  APP.state.notifLog = APP.state.notifLog.slice(0, 150);
  APP.notifLog = APP.state.notifLog;
  persistLocal();
}

function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ── импорт ──

// ───────────────────────────── импорт (полностью в браузере) ─────────────────────────────
const SUBJECT_HINTS = [
  { id: 'rus', re: /(русск|литератур|russ)/i },
  { id: 'math', re: /(матем|алгебр|геометр)/i },
  { id: 'inf', re: /(информат|inform|python|питон)/i },
];
const TOPIC_KEYWORDS = [
  { id: 'rus', re: /(орфо|пунктуац|сочинен|пароним|ударен|лексич|морфолог|синтаксич|приставк|суффикс|корн[ея]|запят|тире|вводн|обособл|однородн|грамматич|речев|изложен|фразеолог|антоним|синоним|стил[ьи]|выразительн)/i },
  { id: 'math', re: /(производн|параметр|логариф|тригоном|вероятност|планиметр|стереометр|неравенств|уравнен|функци|график|вектор|координат|кредит|вклад|процент|прогресси|делимост|остатк|многочлен|показательн|степен|корни|площад|объ[её]м|сечени|экономическ)/i },
  { id: 'inf', re: /(python|питон|алгоритм|программ|граф|логик|игр[аы]|кодирован|счислен|бит|байт|sql|баз[аы] данных|таблиц|excel|рекурси|сортиров|массив|строк|файл|ip[- ]|сет[ьи]|динамическ|комбинатор|исполнител|робот|дискрет|хеш)/i },
];

function guessSubject(raw, subjects, title = '') {
  const text = String(raw || '');
  for (const h of SUBJECT_HINTS) {
    if (h.re.test(text)) {
      const found = subjects.find((s) => s.id === h.id);
      if (found) return found.id;
    }
  }
  const byName = subjects.find((s) => s.name.toLowerCase() === text.trim().toLowerCase());
  if (byName) return byName.id;
  const full = `${text} ${title}`;
  for (const h of TOPIC_KEYWORDS) {
    if (h.re.test(full)) {
      const found = subjects.find((s) => s.id === h.id);
      if (found) return found.id;
    }
  }
  return subjects[0]?.id || 'rus';
}

function normalizeDate(raw) {
  const str = String(raw || '').trim();
  let m = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/.exec(str);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = /^(\d{1,2})[-./](\d{1,2})[-./](\d{4})/.exec(str);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const t = Date.parse(str);
  return Number.isNaN(t) ? '' : new Date(t).toISOString().slice(0, 10);
}

/** Приводит ссылку к виду https://… (школы часто выгружают «site.ru/lesson/1») */
function normalizeLink(raw) {
  const v = String(raw || '').trim().replace(/^[<"(\s]+|[>")]\s*$/g, '');
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v;
  if (/^www\./i.test(v) || /^[\w-]+\.[a-z]{2,}\//i.test(v)) return 'https://' + v;
  return ''; // не ссылка — игнорируем
}

/** «5», «19-21», «5, 7, 12» → [5,7,12,19,20,21] */
function parseTaskNums(raw) {
  const out = new Set();
  String(raw || '').split(/[,;]/).forEach((part) => {
    const ends = String(part).match(/\d{1,2}/g);
    if (!ends) return;
    const nums = ends.map(Number).filter((n) => n > 0 && n <= 40);
    if (nums.length === 2 && /[–—-]/.test(part)) {
      for (let i = Math.min(...nums); i <= Math.max(...nums); i++) out.add(i);
    } else nums.forEach((n) => out.add(n));
  });
  return [...out].sort((a, b) => a - b);
}

function parseCSV(text, subjects) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  // разделитель определяем по заголовку: иначе запятая внутри темы ломает колонки
  const head = (text.split('\n')[0] || '');
  const countOf = (ch) => head.split(ch).length - 1;
  const delim = countOf(';') >= countOf('\t') && countOf(';') >= countOf(',') ? ';'
    : countOf('\t') > countOf(',') ? '\t' : ',';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const clean = rows.filter((r) => r.some((x) => String(x).trim() !== ''));
  if (!clean.length) return [];
  const header = clean[0].map((h) => h.toLowerCase().trim());
  const hasHeader = header.some((h) => /(тема|задан|предмет|дедлайн|дата|topic|subject)/.test(h));
  // ищем колонки по смыслу заголовка; excludes нужны, чтобы «Номер задания» не спутать с «Темой»
  const findCol = (re, exclude = []) => header.findIndex((h) => re.test(h) && !exclude.some((e) => e.test(h)));
  const idx = {
    subject: findCol(/(предмет|subject|курс)/),
    topic: findCol(/(тема|назван|topic|title|урок|задани)/, [/номер/, /№/]),
    task: findCol(/(номер задани|№|task|number|зад\.)/),
    link: findCol(/(ссылк|link|url|материал|видео|конспект)/),
    deadline: findCol(/(дедлайн|дата|срок|deadline|date|due)/),
    score: findCol(/(балл|оценк|score|result)/),
    status: findCol(/(статус|status|выполн)/),
    minutes: findCol(/(минут|время|minute|hours|час)/),
    notes: findCol(/(коммент|заметк|note|примеч)/),
  };
  const dataRows = hasHeader ? clean.slice(1) : clean;
  return dataRows.map((r, i) => {
    const pick = (k, fallbackIdx) => {
      const at = idx[k] >= 0 ? idx[k] : fallbackIdx;
      return at >= 0 ? String(r[at] ?? '').trim() : '';
    };
    const title = pick('topic', 1) || `Тема ${i + 1}`;
    const scoreRaw = pick('score', -1).replace(',', '.');
    const statusRaw = pick('status', -1).toLowerCase();
    return {
      title,
      subjectId: guessSubject(pick('subject', 0), subjects, title),
      deadline: normalizeDate(pick('deadline', 2)),
      score: scoreRaw ? Number(scoreRaw) : null,
      status: /(done|выполн|готов|сдано|пройд|сдела)/.test(statusRaw) ? 'done' : 'todo',
      estimateMin: Number(pick('minutes', -1)) || 90,
      link: normalizeLink(pick('link', -1)),
      taskNums: parseTaskNums(pick('task', -1)),
      notes: pick('notes', -1),
      source: 'import:csv',
    };
  }).filter((t) => t.title);
}

function parseICS(text, subjects) {
  const unfolded = text.replace(/\r\n[ \t]/g, '').replace(/\r/g, '');
  const out = [];
  for (const block of unfolded.split('BEGIN:VEVENT').slice(1)) {
    const body = block.split('END:VEVENT')[0];
    const grab = (key) => {
      const m = new RegExp('^' + key + '[^:\\n]*:(.*)$', 'm').exec(body);
      return m ? m[1].trim() : '';
    };
    const summary = grab('SUMMARY').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\n/g, ' ');
    const desc = grab('DESCRIPTION').replace(/\\n/g, ' ').replace(/\\,/g, ',');
    const dm = /(\d{4})(\d{2})(\d{2})/.exec(grab('DTSTART'));
    if (!summary || !dm) continue;
    out.push({
      title: summary,
      subjectId: guessSubject(desc, subjects, summary),
      deadline: `${dm[1]}-${dm[2]}-${dm[3]}`,
      score: null, status: 'todo', estimateMin: 90,
      notes: desc.slice(0, 300), source: 'import:ics',
    });
  }
  return out;
}

function parsePastedText(text, subjects) {
  return text.split(/\n+/).map((l) => l.trim()).filter(Boolean).map((line) => {
    const parts = line.split(/\s*[|;\t]\s*/);
    if (parts.length >= 2) {
      const [first, second, third] = parts;
      const subjectLooksRight = SUBJECT_HINTS.some((h) => h.re.test(first));
      const title = subjectLooksRight ? second : first;
      const linkCell = parts.slice(1).find((x) => /^https?:\/\//i.test(x.trim()));
      return {
        title,
        subjectId: guessSubject(subjectLooksRight ? first : second, subjects, title),
        deadline: normalizeDate(third || second) || '',
        link: normalizeLink(linkCell || ''),
        taskNums: parseTaskNums(title),
        score: null, status: 'todo', estimateMin: 90, source: 'import:text',
      };
    }
    const urlMatch = /(https?:\/\/\S+)/i.exec(line);
    const withoutUrl = urlMatch ? line.replace(urlMatch[0], '').trim() : line;
    const m = /(.+?)\s+(\d{1,2}[.\-/]\d{1,2}[.\-/]\d{2,4}|\d{4}-\d{2}-\d{2})\s*$/.exec(withoutUrl);
    const title = (m ? m[1] : withoutUrl).trim();
    return {
      title,
      subjectId: guessSubject(title, subjects, title),
      deadline: m ? normalizeDate(m[2]) : '',
      link: normalizeLink(urlMatch ? urlMatch[1] : ''),
      taskNums: parseTaskNums(title),
      score: null, status: 'todo', estimateMin: 90, source: 'import:text',
    };
  }).filter((t) => t.title).slice(0, 500);
}

async function doImport(type, urlOverride) {
  let content = '';
  let kind = type === 'link' ? 'ics' : type;

  if (urlOverride) {
    content = urlOverride;
    kind = 'ics';
  } else if (kind === 'ics') {
    content = ($('[data-input="import-url"]')?.value || '').trim();
    if (!content) return toast('Вставьте ссылку на календарь или загрузите файл .ics', 'err');
    if (content.startsWith('http')) {
      try {
        const r = await fetch(content, { redirect: 'follow' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        content = await r.text();
      } catch (e) {
        return toast('Браузер не смог открыть ссылку (защита CORS у сервера календаря). Скачайте файл .ics и загрузите его кнопкой «Файл .ics».', 'err', 9000);
      }
    }
  } else {
    const ta = $('[data-input="import-text"]');
    content = (ta?.value || '').trim();
    if (!content) return toast('Вставьте список тем или выберите файл', 'err');
  }

  try {
    const isICS = /BEGIN:VCALENDAR/i.test(content);
    const topics = isICS ? parseICS(content, APP.state.subjects)
      : kind === 'text' ? parsePastedText(content, APP.state.subjects)
        : parseCSV(content, APP.state.subjects);

    topics.forEach((t) => {
      t.include = true;
      t.duplicate = APP.state.topics.some((x) => x.title.toLowerCase() === t.title.toLowerCase() && x.subjectId === t.subjectId);
    });
    if (!topics.length) return toast('Не удалось распознать ни одной темы', 'warn', 5000);

    const warning = kind === 'csv' && isICS ? 'Это календарь ICS — разобрал как ICS' : '';
    APP.importPreview = { type: isICS ? 'ics' : kind, topics, warning };

    if (content.trim().startsWith('http')) {
      APP.state.sources = APP.state.sources || [];
      const existing = APP.state.sources.find((x) => x.url === content.trim());
      if (existing) existing.lastSync = new Date().toISOString();
      else APP.state.sources.push({ kind: 'ics', url: content.trim(), lastSync: new Date().toISOString() });
      save({ quiet: true });
    }
    render();
  } catch (e) { toast('Ошибка импорта: ' + e.message, 'err', 6000); }
}

async function commitImport() {
  const prev = APP.importPreview;
  if (!prev) return;
  let added = 0;
  prev.topics.forEach((t) => {
    if (t.include === false) return;
    if (t.duplicate) return;
    APP.state.topics.push({
      id: uid('topic'), title: t.title, subjectId: t.subjectId, deadline: t.deadline || '',
      status: t.status === 'done' ? 'done' : 'todo', estimateMin: Number(t.estimateMin) || 90, score: t.score ?? null,
      notes: t.notes || '', link: t.link || '', taskNums: Array.isArray(t.taskNums) ? t.taskNums : [],
      source: t.source || 'import',
      completedAt: t.status === 'done' ? (t.deadline || todayISO()) : null, createdAt: todayISO(),
    });
    added++;
  });
  APP.importPreview = null;
  await save({ quiet: true });
  render();
  toast(added ? `Импортировано ${added} ${plural(added, 'тема', 'темы', 'тем')}` : 'Новых тем не добавлено (всё уже есть)', added ? 'ok' : 'warn', 4000);
}

// ───────────────────────────── напоминания (пока открыта вкладка) ─────────────────────────────
const notifyState = () => (APP.state.notify = APP.state.notify || { lastSent: {}, lastDigest: '' });

function quietHoursNow() {
  const tg = APP.state.settings.telegram || {};
  const toMin = (v, dflt) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(v || ''));
    return m ? Math.min(1439, Number(m[1]) * 60 + Number(m[2])) : dflt;
  };
  const [nh, nm] = nowHM().split(':').map(Number);
  const cur = nh * 60 + nm;
  const a = toMin(tg.quietFrom, 23 * 60), b = toMin(tg.quietTo, 8 * 60);
  if (a === b) return false;
  return a < b ? (cur >= a && cur < b) : (cur >= a || cur < b);
}

/** Проверка дедлайнов: браузерные уведомления + Telegram. Повторы — пока тема не закрыта. */
async function reminderCheck({ force = false } = {}) {
  const d = derive();
  const st = APP.state.settings;
  const tg = st.telegram || {};
  const ns = notifyState();
  const [nh, nm] = nowHM().split(':').map(Number);
  const cur = nh * 60 + nm;
  const quiet = quietHoursNow();
  const tgReady = !!(tg.enabled && tg.botToken && tg.chatId);
  const out = { checkedAt: `${d.today} ${nowHM()}`, overdue: d.overdue.length, dueToday: d.todayDue.length, sent: [], skipped: [] };
  if (!tgReady) out.skipped.push('Telegram не настроен');

  // утренний дайджест
  const digestHour = Math.min(23, Math.max(0, Number(tg.digestHour ?? 8)));
  if (tgReady && ns.lastDigest !== d.today && cur >= digestHour * 60 && (!quiet || force)) {
    const lines = [`📅 <b>План на ${d.today}</b>`];
    if (d.todayDue.length) {
      lines.push(`\n🔥 Сегодня дедлайн: ${d.todayDue.length}`);
      d.todayDue.slice(0, 8).forEach((t) => lines.push(`• ${esc(t.title)}`));
    } else {
      lines.push('\nНа сегодня дедлайнов нет — можно закрыть хвосты.');
    }
    if (d.overdue.length) {
      lines.push(`\n⚠️ <b>Просрочено: ${d.overdue.length}</b>`);
      d.overdue.slice(0, 8).forEach((t) => {
        const days = daysBetween(t.deadline, d.today);
        lines.push(`• ${esc(t.title)} — ${days} ${plural(days, 'день', 'дня', 'дней')} просрочки`);
      });
    }
    try {
      await tgSendText(tg.botToken, tg.chatId, lines.join('\n'));
      ns.lastDigest = d.today;
      addNotifLog('digest', lines.join('\n'));
      persistLocal();
      out.sent.push('дайджест');
    } catch (e) { out.skipped.push('дайджест: ' + e.message); }
  }

  // напоминания по просроченным темам
  const intervalMs = Math.max(1, Number(tg.remindEveryMinutes) || 60) * 60000;
  for (const topic of d.overdue) {
    const last = Number(ns.lastSent[topic.id] || 0);
    if (!force && Date.now() - last < intervalMs) { out.skipped.push(topic.title + ': ждём интервал'); continue; }
    if (quiet && !force) { out.skipped.push(topic.title + ': тихие часы'); continue; }
    if (!tgReady) continue;
    const days = daysBetween(topic.deadline, d.today);
    const sub = subjectOf(topic.subjectId);
    const text = [
      '🚨 <b>Просрочен дедлайн</b>',
      `Предмет: ${esc(sub.name)}`,
      `Тема: <b>${esc(topic.title)}</b>`,
      `Дедлайн был: ${topic.deadline} (${days} ${plural(days, 'день', 'дня', 'дней')} назад)`,
      '',
      'Отметьте тему выполненной в трекере — и напоминания прекратятся.',
    ].join('\n');
    try {
      await tgSendText(tg.botToken, tg.chatId, text);
      ns.lastSent[topic.id] = Date.now();
      addNotifLog('overdue', text, { topicId: topic.id });
      persistLocal();
      out.sent.push(topic.title);
    } catch (e) { out.skipped.push(topic.title + ': ' + e.message); break; }
  }
  return out;
}

// ── уведомления в браузере ──
function browserNotifyCheck() {
  const st = APP.state?.settings;
  if (!st?.browserNotifications) return;
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const d = derive();
  const tg = st.telegram || {};
  const [qh1, qm1] = String(tg.quietFrom || '23:00').split(':').map(Number);
  const [qh2, qm2] = String(tg.quietTo || '08:00').split(':').map(Number);
  const [nh, nm] = nowHM().split(':').map(Number);
  const cur = nh * 60 + nm, a = qh1 * 60 + qm1, b = qh2 * 60 + qm2;
  const quiet = a === b ? false : a < b ? cur >= a && cur < b : cur >= a || cur < b;
  if (quiet) return;
  d.overdue.forEach((t) => {
    if (APP.notifShown.has(t.id)) return;
    APP.notifShown.add(t.id);
    try {
      new Notification('Просрочен дедлайн', { body: `${t.title} · дедлайн был ${fmtDate(t.deadline)}`, tag: 'ege-' + t.id });
    } catch { /* игнор */ }
  });
}

// ───────────────────────────── события ─────────────────────────────
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-nolink]')) { e.stopPropagation(); return; }
  const nav = e.target.closest('[data-nav]');
  if (nav) { setView(nav.dataset.nav); return; }
  const viewBtn = e.target.closest('[data-view]');
  if (viewBtn) {
    setView(viewBtn.dataset.view, { filter: viewBtn.dataset.filter === 'overdue' ? 'overdue' : undefined, subject: viewBtn.dataset.subject });
    return;
  }
  const act = e.target.closest('[data-action]');
  if (act) { e.preventDefault(); handleAction(act.dataset.action, act); }
});

document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.matches('[data-input="subject-filter"]')) { APP.filters.subject = el.value; render(); }
  if (el.matches('[data-input="prev-include"]')) { APP.importPreview.topics[Number(el.dataset.i)].include = el.checked; }
  if (el.matches('[data-input="prev-subject"]')) { APP.importPreview.topics[Number(el.dataset.i)].subjectId = el.value; }
  if (el.matches('[data-input="prev-date"]')) { APP.importPreview.topics[Number(el.dataset.i)].deadline = el.value; }
  if (el.matches('[data-input="import-ics-file"]')) {
    const file = el.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => { await doImport('ics', String(reader.result)); };
    reader.readAsText(file, 'utf-8');
  }
  if (el.matches('[data-input="import-file"]')) {
    const file = el.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { APP.importTab = 'csv'; render(); setTimeout(() => { $('[data-input="import-text"]').value = String(reader.result); }, 30); toast('Файл загружен — нажмите «Разобрать»', 'ok'); };
    reader.readAsText(file, 'utf-8');
  }
  if (el.matches('[data-input="restore-json"]')) {
    const file = el.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (!Array.isArray(data.topics)) throw new Error('это не файл трекера');
        APP.state = data; normalizeState();
        await save({ quiet: true }); render();
        toast('Бэкап восстановлен', 'ok');
      } catch (err) { toast('Не получилось: ' + err.message, 'err'); }
    };
    reader.readAsText(file, 'utf-8');
  }
});

document.addEventListener('input', (e) => {
  if (e.target.matches('[data-input="cl-score"]')) {
    const item = (APP.state.checklist[e.target.dataset.subject] || []).find((x) => Number(x.n) === Number(e.target.dataset.n));
    if (item) {
      const v = e.target.value === '' ? null : clamp(Number(e.target.value), 0, 100);
      item.score = v;
      saveNow();
    }
    return;
  }
  if (e.target.matches('[data-input="cl-search"]')) {
    APP.clQuery = e.target.value;
    clearTimeout(APP._clTimer);
    APP._clTimer = setTimeout(() => render(), 220);
  }
  if (e.target.matches('[data-input="search"]')) {
    APP.filters.q = e.target.value;
    clearTimeout(APP._searchTimer);
    APP._searchTimer = setTimeout(() => { render(); }, 220);
  }
});

window.addEventListener('pagehide', () => { if (APP.saving) saveNow(); });
window.addEventListener('beforeunload', () => { if (APP.saving) saveNow(); });

window.addEventListener('hashchange', () => {
  const v = location.hash.replace('#', '');
  if (TITLES[v] && v !== APP.view) { APP.view = v; render(); }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
  if (e.key === 'n' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); topicModal(null); }
});

// ───────────────────────────── старт ─────────────────────────────
async function boot() {
  const hash = location.hash.replace('#', '');
  if (TITLES[hash]) APP.view = hash;
  try {
    await loadState();
  } catch (e) {
    $('#view').innerHTML = `<div class="card"><div class="card__title">Не удалось загрузить данные</div>
      <div class="note" style="margin-top:8px">${esc(e.message)}<br/>Проверьте, что сервер запущен: <code>node server.mjs</code> в папке ege-tracker.</div></div>`;
    return;
  }
  render();
  loadNotifLog();
  const tick = () => { browserNotifyCheck(); reminderCheck().catch(() => {}); };
  tick();
  setInterval(tick, 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tick(); });
  setInterval(() => { const d = derive(); if (d.today !== APP._lastDay) { APP._lastDay = d.today; render(); } }, 30000);
  if ('serviceWorker' in navigator && !IS_FILE) navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
}
boot();
