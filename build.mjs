import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { copyFileSync } from 'node:fs';

const out = await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false, legalComments: 'eof' });
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const page = readFileSync('src/page.html', 'utf8') + `<script>\n${js}</script>\n`;
mkdirSync('dist', { recursive: true });
writeFileSync('dist/page.html', page);                       // for hosting inside a wrapper
writeFileSync('dist/DeadSignal.html',                        // standalone: double-click to play
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}[hidden]{display:none!important}</style></head><body>\n${page}</body></html>\n`);
copyFileSync('dist/DeadSignal.html', 'dist/index.html');
console.log('built', (page.length / 1024).toFixed(0), 'KB');
console.log('built', (page.length / 1024).toFixed(0), 'KB');
