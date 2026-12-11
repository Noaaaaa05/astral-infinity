// =============================================================
// DOM ヘルパー・トースト・モーダル
// =============================================================
import { audio } from '../core/audio.js';
import { icon } from '../render/icons.js';

/**
 * 要素生成。h('div.card.big#id', {onclick, style, html}, [children])
 */
export function h(sel, attrs, children) {
  if (Array.isArray(attrs) || typeof attrs === 'string' || attrs instanceof Node) { children = attrs; attrs = null; }
  const m = sel.match(/^([a-z0-9-]+)?((?:[.#][\w-]+)*)$/i);
  const el = document.createElement((m && m[1]) || 'div');
  if (m && m[2]) {
    for (const part of m[2].match(/[.#][\w-]+/g)) {
      if (part[0] === '.') el.classList.add(part.slice(1));
      else el.id = part.slice(1);
    }
  }
  if (attrs) {
    for (const k in attrs) {
      const v = attrs[k];
      if (v === undefined || v === null || v === false) continue;
      if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'style' && typeof v === 'object') {
        // カスタムプロパティ（--xxx）は Object.assign では設定できないため setProperty を使う
        for (const sk in v) {
          if (v[sk] === undefined || v[sk] === null) continue;
          if (sk.startsWith('--')) el.style.setProperty(sk, v[sk]);
          else el.style[sk] = v[sk];
        }
      }
      else if (k.startsWith('on') && typeof v === 'function') {
        const ev = k.slice(2);
        if (ev === 'tap') onTap(el, v);
        else el.addEventListener(ev, v);
      } else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k === 'cls') el.className += ' ' + v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  append(el, children);
  return el;
}
export function append(el, children) {
  if (children === undefined || children === null || children === false) return el;
  if (!Array.isArray(children)) children = [children];
  for (const c of children) {
    if (c === undefined || c === null || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else if (c instanceof Node) el.appendChild(c);
    else el.appendChild(document.createTextNode(String(c)));
  }
  return el;
}
export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

/** クリック（タップ）：音つき。二重発火防止。 */
export function onTap(el, fn, sfx = 'click') {
  el.addEventListener('click', (e) => {
    if (el.disabled || el.classList.contains('disabled-soft')) { /* soft-disabled はハンドラ側で理由表示 */ }
    if (sfx && !el.dataset.nosfx) audio.sfx(sfx);
    fn(e);
  });
}

/** ボタン */
export function btn(label, fn, cls = '', opts = {}) {
  const b = h('button.btn' + (cls ? '.' + cls.split(' ').join('.') : ''), { type: 'button', html: (opts.icon ? icon(opts.icon) : '') + '<span>' + label + '</span>' });
  if (opts.disabled) b.disabled = true;
  if (opts.sub) b.appendChild(h('small.btn-sub', { html: opts.sub }));
  if (opts.nosfx) b.dataset.nosfx = '1';
  if (fn) onTap(b, fn, opts.sfx === undefined ? 'click' : opts.sfx);
  return b;
}

// ---- トースト ----
let toastBox = null;
export function toast(msg, type = 'info', ms = 2200) {
  if (!toastBox) { toastBox = h('div#toasts'); document.body.appendChild(toastBox); }
  const t = h('div.toast.' + type, { html: msg });
  toastBox.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, ms);
  if (type === 'error') audio.sfx('error');
}

// ---- モーダル ----
const stack = [];
export function modal(content, opts = {}) {
  const wrap = h('div.modal-wrap' + (opts.cls ? '.' + opts.cls : ''));
  const box = h('div.modal');
  if (opts.title) box.appendChild(h('div.modal-title', { html: opts.title }));
  const body = h('div.modal-body');
  append(body, content);
  box.appendChild(body);
  let closeFn;
  const close = (v) => {
    if (wrap.dataset.closed) return;
    wrap.dataset.closed = '1';
    wrap.classList.remove('show');
    const i = stack.indexOf(wrap); if (i >= 0) stack.splice(i, 1);
    setTimeout(() => wrap.remove(), 200);
    if (opts.onClose) opts.onClose(v);
    if (closeFn) closeFn(v);
  };
  if (opts.buttons) {
    const bar = h('div.modal-buttons');
    for (const b of opts.buttons) bar.appendChild(btn(b.label, () => { if (b.fn && b.fn() === false) return; close(b.value); }, b.cls || '', { disabled: b.disabled, sfx: b.sfx }));
    box.appendChild(bar);
  }
  if (opts.closable !== false) {
    const x = h('button.modal-x', { type: 'button', html: icon('close'), 'aria-label': '閉じる' });
    onTap(x, () => close(null), 'back');
    box.appendChild(x);
    wrap.addEventListener('click', (e) => { if (e.target === wrap) { audio.sfx('back'); close(null); } });
  }
  wrap.appendChild(box);
  document.getElementById('overlay').appendChild(wrap);
  stack.push(wrap);
  requestAnimationFrame(() => wrap.classList.add('show'));
  const p = new Promise((res) => { closeFn = res; });
  return { el: wrap, body, close, done: p };
}
export function closeAllModals() { for (const w of stack.slice()) { w.classList.remove('show'); w.remove(); } stack.length = 0; }
export function modalOpen() { return stack.length > 0; }

export function confirmBox(msg, okLabel = 'OK', cancelLabel = 'キャンセル', danger = false) {
  const m = modal(h('div.confirm-msg', { html: msg }), {
    title: '確認',
    buttons: [{ label: cancelLabel, value: false, cls: 'ghost', sfx: 'back' }, { label: okLabel, value: true, cls: danger ? 'danger' : 'gold' }],
  });
  return m.done.then((v) => v === true);
}
export function alertBox(msg, title = 'お知らせ') {
  const m = modal(h('div.confirm-msg', { html: msg }), { title, buttons: [{ label: 'OK', value: true, cls: 'gold' }] });
  return m.done;
}

/** 数値の短いアニメーション（カウントアップ） */
export function countUp(el, to, fmtFn, ms = 700) {
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / ms);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmtFn(to * e);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
