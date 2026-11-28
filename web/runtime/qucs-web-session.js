// SPDX-License-Identifier: GPL-3.0-or-later
//
// Session guards for Qucs-S Web (adapters/browser/qucsweb_session.cpp):
//
// - Unsaved changes: the adapters publish the modified documents in
//   globalThis.qucsWebSession.unsaved (refreshed every second from Qt). When
//   the list is not empty, closing or reloading the tab asks for confirmation
//   (the browser shows its own generic text).
// - Persistent storage: asks the browser to keep the site's storage (the
//   projects in IndexedDB) instead of evicting it under storage pressure.
//   The result goes to qucsWebSession.persisted (true / false; null while
//   pending or unsupported); the adapters show it in the Browser menu.
//
// Loaded as an ES module by the HTML shell. Never blocks start-up.

const session = (globalThis.qucsWebSession ??= { unsaved: [], persisted: null });

window.addEventListener('beforeunload', (event) => {
  if (!session.unsaved || session.unsaved.length === 0) return;
  event.preventDefault();
  event.returnValue = '';   // older browsers need a (now ignored) message
});

async function requestPersistence() {
  const storage = navigator.storage;
  if (!storage || typeof storage.persist !== 'function') {
    session.persisted = false;
    session.persistSupported = false;
    return;
  }
  session.persistSupported = true;
  try {
    session.persisted = (await storage.persisted()) || (await storage.persist());
  } catch {
    session.persisted = false;
  }
}

requestPersistence();
