import { sfx } from '../core/audio.js';

export const $ = (id) => document.getElementById(id);

export const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

export function button(text, fn, cls = '') {
  const b = el('button', cls, text);
  b.type = 'button';
  b.onclick = fn;
  return b;
}

export function toast(text) {
  const t = el('div', 'toast', text);
  $('toasts').append(t);
  setTimeout(() => t.remove(), 3200);
}

let onClose = null;
export const modalOpen = () => !$('modal').hidden;
export const modalLocked = () => $('modalClose').hidden;

export function openModal(title, build, opts = {}) {
  onClose = opts.onClose || null;
  const box = $('modalBody');
  box.replaceChildren();
  $('modalTitle').textContent = title;
  $('modalBox').className = opts.cls || '';
  $('modalClose').hidden = !!opts.locked;
  $('modal').hidden = false;
  build(box);
}

export function closeModal() {
  if ($('modal').hidden) return;
  $('modal').hidden = true;
  const f = onClose;
  onClose = null;
  f?.();
}

export function inspect(title, paragraphs, extra) {
  sfx.click();
  openModal(title, (body) => {
    if (extra) body.append(extra);
    for (const p of paragraphs) body.append(el('p', '', p));
    body.append(button('Close', closeModal, 'primary'));
  });
}
