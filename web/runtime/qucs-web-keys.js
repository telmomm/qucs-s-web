// SPDX-License-Identifier: GPL-3.0-or-later
//
// Clipboard fix for Qt for WebAssembly (see
// adapters/browser/qucsweb_shortcuts.cpp, which also handles the shortcuts
// the browser keeps for itself, such as Ctrl+W).
//
// Keys cannot be fixed here: Qt for WebAssembly ignores keyboard events made
// in JavaScript, so the shortcut fixes are done inside Qt.
//
// Loaded as an ES module by the HTML shell. Never blocks start-up.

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
