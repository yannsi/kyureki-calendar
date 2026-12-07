// src/ の暦の計算と画面を、1つの index.html にまとめる（ネットがなくても動くように）
// 使い方: node build.mjs
import { readFileSync, writeFileSync } from 'node:fs';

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
console.log(`index.html を作りました（${(html.length / 1024).toFixed(0)}KB）`);
