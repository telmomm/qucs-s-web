# Your files

## Where your files are kept

Qucs-S Web keeps your projects and documents in **your browser's own
storage** for this site (IndexedDB). It is **not a temporary folder**:
the files are still there after you close the tab, restart the browser or
switch off the computer, and every visit finds them where you left them.

Inside the app this storage looks like a home folder, `/home/web_user`, with
the usual `QucsWorkspace` folder for your projects. That folder only exists
inside the browser: a web page cannot use a real folder on your disk such as
`$HOME/QucsWorkspace`. The *File* and *Browser* menus copy files between the
two (see below).

The storage belongs to **this browser, on this computer, at this address**:

- Another browser, another computer or a private window starts empty.
- **Clearing this site's data** in the browser settings (or "clear browsing
  data" including site data and cookies) **deletes your files**.
- Your files are never uploaded anywhere: there is no server or account.

### Persistent storage

Browsers may clear a site's storage when the disk runs low. To prevent it,
Qucs-S Web asks the browser for **persistent storage**. The *Browser* menu
shows the answer: "Browser storage: persistent", or "may be cleared when
disk space is low".

- **Firefox** may ask you to allow it: accept.
- **Chrome and Edge** decide on their own; they grant it more readily to sites
  you bookmark or install.

Even with persistent storage, [back up your work](#back-up-your-work).

## Saving

**Save** (Ctrl+S) stores the document in browser storage. A document that
has no name yet asks only for its **name**: there is no folder to choose. It
is saved in the open project, or in `QucsWorkspace` when no project is open.
The same happens when you close or simulate a document that was never saved.

If you close or reload the tab while a document has **unsaved changes**, the
browser asks for confirmation first. Edits only reach browser storage when
you save.

## Opening and saving files on your computer

The *File* menu connects browser storage with the files on your computer:

| Action | What it does |
|---|---|
| **Open...** (Ctrl+O) | Opens files from your computer. They are copied into `QucsWorkspace` and opened. Pick several files at once (a schematic with its subcircuits, symbols or `.lib` files), or a project `.zip`, which is unpacked |
| **Open from browser storage...** | The usual Qucs-S Open dialog, on the files already in browser storage |
| **Save** (Ctrl+S) / **Save All** | Saves into browser storage. In Chrome and Edge, a file you opened from your computer is **also written back to that file** (the browser asks for permission the first time) |
| **Save as...** | Saves under a new name in browser storage |
| **Save to computer...** | Saves the document and puts a copy on your computer: a save dialog in Chrome and Edge (that file is then kept up to date by *Save*), a download in Firefox and Safari |

**Firefox and Safari** cannot write to files on your computer. There,
*Save* only updates browser storage: use *Save to computer...* to take your
work out of the browser.

If browser storage already holds a different version of a file you open,
Qucs-S Web asks whether to replace it.

## Back up your work

The *Browser* menu moves whole projects in and out:

| Action | What it does |
|---|---|
| **Upload from computer...** | Copies a file into `QucsWorkspace`. A `.zip` is unpacked, so you can upload a whole project folder zipped. Unsafe entries in a zip are skipped |
| **Download file to computer...** | Pick any file in browser storage; your browser downloads it |
| **Download folder as .zip...** | Downloads a whole folder, for example a project `*_prj`, as a `.zip` |

A good habit: when you finish a session of work that matters, use
**Download folder as .zip** on your project, or *Save to computer* on the
documents you changed.

## Working with desktop Qucs-S

The files are exactly the same as desktop Qucs-S files. You can move
projects between Qucs-S Web and desktop Qucs-S 26.1.x in both directions: zip
the project folder on the desktop and upload it here, or download it here as
a `.zip` and unzip it into your desktop `QucsWorkspace`.
