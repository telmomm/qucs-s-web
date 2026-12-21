// SPDX-License-Identifier: GPL-3.0-or-later
//
// Keyboard and clipboard fixes for Qucs-S Web (see
// adapters/browser/qucsweb_shortcuts.cpp).
//
// The browser keeps some Qucs-S shortcuts for itself (Ctrl+W closes the tab),
// so the adapters give those commands a second shortcut with Alt added:
// Ctrl+Alt+W, which on a Mac is Cmd+Option+W. Qt for WebAssembly takes the
// key from KeyboardEvent.key, and on a Mac Option changes it ("∑" instead of
// "w"), so Qt would never see Cmd+Option+W. With Cmd held a key never types
// text, so for Cmd+Option+<letter or digit> this script hands Qt the plain
// key, taken from KeyboardEvent.code.
//
// Elsewhere nothing changes: on Windows and Linux Ctrl+Alt is also AltGr,
// which types characters such as "@" on many keyboard layouts.
//
// Loaded as an ES module by the HTML shell. Never blocks start-up.

const isMac = /Mac/.test(navigator.platform || navigator.userAgentData?.platform || '');

function plainKey(event) {
  const m = /^(?:Key([A-Z])|Digit([0-9]))$/.exec(event.code || '');
  if (!m) return null;
  return m[1] ? (event.shiftKey ? m[1] : m[1].toLowerCase()) : m[2];
}

function fixOptionKey(event) {
  if (!event.isTrusted || !event.metaKey || !event.altKey) return;
  const key = plainKey(event);
  if (!key || event.key === key) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  event.target.dispatchEvent(new KeyboardEvent(event.type, {
    key, code: event.code, location: event.location, repeat: event.repeat,
    ctrlKey: event.ctrlKey, altKey: event.altKey, shiftKey: event.shiftKey, metaKey: event.metaKey,
    bubbles: true, cancelable: true, composed: true,
  }));
}

if (isMac) {
  window.addEventListener('keydown', fixOptionKey, true);
  window.addEventListener('keyup', fixOptionKey, true);
}

// Ctrl+V (Cmd+V) outside Chromium.
//
// Qt hands Ctrl+V to the browser and pastes when the browser's "paste" event
// arrives. In Chromium (window.chrome) it listens on the document. Elsewhere
// (Firefox, Safari) Qt 6.10 listens on each window's <canvas>, but keyboard
// focus is on a sibling element of that canvas (.qt-window-focus-helper), so
// the event never reaches Qt and nothing is pasted. Take the event here and
// leave its text for the adapters (qucsweb_shortcuts.cpp), which put it on
// Qt's clipboard and send Qt the Ctrl+V key, as Qt itself does in Chromium.
// Pasting into a text field (Qt's input element) already works and is left
// alone.
const clipboard = (globalThis.qucsWebClipboard ??= { pending: null });

function takePaste(event) {
  if (!event.isTrusted || !event.clipboardData) return;
  const path = event.composedPath();
  const origin = path[0];
  if (!(origin instanceof Element) || origin.tagName === 'INPUT' || origin.tagName === 'TEXTAREA') return;
  if (!path.some((n) => n instanceof Element && n.classList.contains('qt-window'))) return;
  const text = event.clipboardData.getData('text/plain');
  const html = event.clipboardData.getData('text/html');
  if (!text && !html) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  clipboard.pending = { text, html };
}

if (typeof window.chrome === 'undefined')
  document.addEventListener('paste', takePaste, true);
