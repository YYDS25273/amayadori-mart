#!/usr/bin/env node
// 雨夜便利店街角 · 构建脚本
// 用 esbuild 把 src/ 下的 Three.js 场景打成 IIFE，内联进 template.html，
// 生成自包含的 index.html（无任何外部请求，可直接双击打开 / 丢到任意静态托管）。
//
// 用法：
//   npm install
//   npm run build        # 压缩版 index.html
//   npm run build:dev    # 未压缩，方便调试
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const minify = args.includes('--minify');
const quiet = args.includes('--quiet');

const result = await build({
  absWorkingDir: root,
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true,
  format: 'iife',
  write: false,
  minify,
  target: ['chrome90', 'safari15'],
  logLevel: 'warning',
  legalComments: 'inline',
});

const js = result.outputFiles[0].text;
let html = fs.readFileSync(path.join(root, 'template.html'), 'utf8');
if (!html.includes('/*__BUNDLE__*/')) throw new Error('template.html 缺少 /*__BUNDLE__*/ 占位符');
html = html.replace('/*__BUNDLE__*/', () => js);

const outPath = path.join(root, 'index.html');
fs.writeFileSync(outPath, html);
if (!quiet) {
  console.log(`built ${path.relative(process.cwd(), outPath) || 'index.html'} · ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB${minify ? ' (minified)' : ''}`);
}
