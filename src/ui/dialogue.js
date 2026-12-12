import { sfx } from '../core/audio.js';
import { $ } from './dom.js';

let queue = [];
let cur = null;

export const talking = () => !!cur;

export function say(lines, done) {
  queue.push(...lines.map((l) => ({ ...l })));
  if (done) queue.push({ done });
  if (!cur) advance();
}

export function clearDialogue() {
  queue = [];
  cur = null;
  $('dialogue').hidden = true;
}

function advance() {
  cur = queue.shift() || null;
  while (cur?.done) {
    cur.done();
    cur = queue.shift() || null;
  }
  $('dialogue').hidden = !cur;
  if (!cur) return;
  cur.n = 0;
  cur.hold = 1.8 + cur.text.length * 0.04;
  $('speaker').textContent = cur.who;
  $('dialogue').dataset.who = cur.who === 'NOVA' ? 'nova' : 'crew';
  $('line').textContent = '';
  cur.onStart?.();
}

export function skipLine() {
  if (!cur) return;
  if (cur.n < cur.text.length) {
    cur.n = cur.text.length;
    $('line').textContent = cur.text;
  } else {
    advance();
  }
}

export function updateDialogue(dt) {
  if (!cur) return;
  if (cur.n < cur.text.length) {
    const before = Math.floor(cur.n);
    cur.n = Math.min(cur.text.length, cur.n + dt * 55);
    $('line').textContent = cur.text.slice(0, Math.floor(cur.n));
    if (cur.who === 'NOVA' && Math.floor(cur.n / 3) !== Math.floor(before / 3)) sfx.blip();
  } else if ((cur.hold -= dt) <= 0) {
    advance();
  }
}
