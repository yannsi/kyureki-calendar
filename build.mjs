// src/ の暦の計算と画面を、1つの index.html にまとめる（ネットがなくても動くように）
// 使い方: node build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const strip = (s) => s
  .replace(/^import .*$/gm, '')
  .replace(/^export (const|function|let)/gm, '$1');

const script = [
  strip(readFileSync('src/koyomi-data.mjs', 'utf8')),
  strip(readFileSync('src/koyomi.mjs', 'utf8')),
  readFileSync('src/app.js', 'utf8'),
].join('\n');

const html = readFileSync('src/index.html', 'utf8').replace('/*__SCRIPT__*/', () => script);
writeFileSync('index.html', html);

// オフライン用の仕組み。中身が変わったら版の名前も変わり、端末に保存した古い版が入れ替わる
const sw = readFileSync('src/sw.js', 'utf8');
const h = createHash('sha1').update(html).update(sw);
for (const f of ['manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png']) h.update(readFileSync(f));
writeFileSync('sw.js', sw.replace('__VERSION__', h.digest('hex').slice(0, 10)));
console.log(`index.html と sw.js を作りました（${(html.length / 1024).toFixed(0)}KB）`);
