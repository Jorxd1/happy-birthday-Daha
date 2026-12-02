#!/usr/bin/env node
/**
 * Сборка одностраничной версии: стили, шаблон и логика инлайнятся в один HTML-файл.
 * Такой файл работает по двойному клику (file://), без сервера и без интернета.
 *
 * Запуск: node tools/build-standalone.mjs [выходной-файл]
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outFile = path.resolve(process.argv[2] || path.join(root, '..', 'ege-tracker.html'));

const read = (f) => fs.readFile(path.join(root, f), 'utf8');
// защита от преждевременного закрытия тега <script>
const safe = (code) => code.replace(/<\/script/gi, '<\\/script');

const [html, css, seed, app] = await Promise.all([
  read('index.html'), read('styles.css'), read('seed-data.js'), read('app.js'),
]);

let out = html
  .replace(/<link rel="manifest"[^>]*>\s*/, '')
  .replace(/<link rel="icon"[^>]*>\s*/, '')
  .replace(/<link rel="apple-touch-icon"[^>]*>\s*/, '')
  // ВАЖНО: заменяем функциями, иначе String.replace съедает «$$» в коде ($ — спецсимвол)
  .replace(/<link rel="stylesheet" href="\.\/styles\.css" \/>/, () => `<style>\n${css}\n</style>`)
  .replace(
    /<script src="\.\/seed-data\.js"><\/script>\s*<script src="\.\/app\.js"><\/script>/,
    () => `<script>\n${safe(seed)}\n</script>\n<script>\n${safe(app)}\n</script>`
  )
  .replace('<title>', () => '<!-- Автономная версия: один файл, работает офлайн. -->\n<title>');

// иконка в data-URI, чтобы файл был полностью самодостаточным
try {
  const icon = await read('icon.svg');
  out = out.replace('</title>', () => `</title>\n<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon)}" />`);
} catch { /* необязательно */ }

await fs.writeFile(outFile, out, 'utf8');
const kb = (Buffer.byteLength(out, 'utf8') / 1024).toFixed(0);
console.log(`✅ собрано: ${outFile} (${kb} КБ) — открывается двойным кликом, без сервера`);
