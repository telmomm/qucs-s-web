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
//   The request is made on the first click or key press, not at load:
//   Firefox answers it with a permission prompt, which should follow a user
//   action. The result goes to qucsWebSession.persisted (true / false; null
//   while pending, e.g. while Firefox's prompt is open); the adapters show it
//   in the Browser menu.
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
    if (await storage.persisted()) {
      session.persisted = true;
      return;
    }
  } catch { /* ask below */ }
  const ask = async () => {
    window.removeEventListener('pointerdown', ask, true);
    window.removeEventListener('keydown', ask, true);
    try {
      session.persisted = await storage.persist();
    } catch {
      session.persisted = false;
    }
  };
  window.addEventListener('pointerdown', ask, true);
  window.addEventListener('keydown', ask, true);
}

requestPersistence();
