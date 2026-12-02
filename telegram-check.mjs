#!/usr/bin/env node
/**
 * Напоминания без сервера: скрипт для GitHub Actions.
 * Читает data/state.json из репозитория и отправляет в Telegram сообщения
 * о просроченных дедлайнах. Запускается по расписанию (см. .github/workflows).
 *
 * Переменные окружения (задаются как GitHub Secrets):
 *   TG_TOKEN — токен бота от @BotFather
 *   TG_CHAT  — chat_id получателя
 *
 * Локальный запуск:  TG_TOKEN=... TG_CHAT=... node tools/telegram-check.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const STATE_FILE = process.env.STATE_FILE || 'data/state.json';
const TG_BASE = process.env.TG_API_BASE || 'https://api.telegram.org';
const token = process.env.TG_TOKEN;
const chatId = process.env.TG_CHAT;

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const plural = (n, one, few, many) => {
  const a = Math.abs(n) % 10, b = Math.abs(n) % 100;
  if (a === 1 && b !== 11) return one;
  if (a >= 2 && a <= 4 && (b < 10 || b >= 20)) return few;
  return many;
};

function localToday(tz = 'Asia/Krasnoyarsk') {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);

async function send(text) {
  const res = await fetch(`${TG_BASE}/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) throw new Error(data.description || `HTTP ${res.status}`);
}

const main = async () => {
  if (!token || !chatId) {
    console.error('Не заданы TG_TOKEN / TG_CHAT');
    process.exit(1);
  }
  const state = JSON.parse(await fs.readFile(path.resolve(STATE_FILE), 'utf8'));
  const tz = state.settings?.timezone || 'Asia/Krasnoyarsk';
  const today = localToday(tz);
  const subjects = state.subjects || [];
  const topics = state.topics || [];
  const overdue = topics
    .filter((t) => t.status !== 'done' && t.deadline && t.deadline < today)
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
  const dueToday = topics.filter((t) => t.status !== 'done' && t.deadline === today);

  if (!overdue.length && !dueToday.length) {
    console.log(`[${today}] Просрочек и дедлайнов на сегодня нет — сообщение не отправляем.`);
    return;
  }

  const lines = [`📅 <b>План на ${today}</b>`];
  if (dueToday.length) {
    lines.push(`\n🔥 Сегодня дедлайн: ${dueToday.length}`);
    dueToday.slice(0, 10).forEach((t) => lines.push(`• ${esc(t.title)}`));
  }
  if (overdue.length) {
    lines.push(`\n🚨 <b>Просрочено: ${overdue.length}</b>`);
    overdue.slice(0, 10).forEach((t) => {
      const sub = subjects.find((s) => s.id === t.subjectId);
      const d = daysBetween(t.deadline, today);
      lines.push(`• ${esc(t.title)} <i>(${esc(sub?.short || '—')}, ${d} ${plural(d, 'день', 'дня', 'дней')})</i>`);
    });
    lines.push('\nОтметьте темы выполненными — напоминания прекратятся.');
  }

  await send(lines.join('\n'));
  console.log(`[${today}] Отправлено: просрочено ${overdue.length}, на сегодня ${dueToday.length}`);
};

main().catch((e) => { console.error('Ошибка:', e.message); process.exit(1); });
