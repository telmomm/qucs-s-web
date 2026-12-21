# Getting started

## Open the app

Go to **<https://telmomm.github.io/qucs-s-web/qucs-s.html>**. After a short
loading screen you are in the usual Qucs-S main window, with an empty
schematic. There is nothing to install and no account.

## Supported browsers

| Browser | Status |
|---|---|
| Chrome, Edge, Brave and other Chromium-based browsers | Supported. The most complete experience: *Save* can write back to files on your computer, and full screen gives Qucs-S all its desktop shortcuts |
| Firefox | Supported |
| Safari | Not validated yet: it may work, but it has not been tested |
| Phones and small tablets | Not supported: Qucs-S needs a mouse and a desktop-sized screen |

## What is downloaded, and when

| When | What | Size (compressed) |
|---|---|---|
| First visit | Qucs-S itself, its component library and examples | about 12 MB |
| First ngspice simulation | ngspice | about 1.8 MB |
| First Qucsator simulation | Qucsator-RF | about 0.5 MB |
| First Xyce simulation | Xyce | about 6.7 MB |
| First time the Octave window opens | GNU Octave | about 24 MB |

Later visits use the browser cache, so they start faster and work with a
slow connection. Everything runs on your computer's processor: once loaded,
simulations do not depend on your connection.

## Which version am I using?

The version is shown at the bottom left of the page, for example
*Qucs-S Web 0.3.1*. The bottom right shows the Qucs-S version it is built
from. Mention both when you report a problem.

## Coming from desktop Qucs-S

Most things work exactly as you know them. The differences, each explained
in this manual:

- **Files** live in your browser's storage. *File > Open* and *File > Save to
  computer* move them between the browser and your computer
  ([Your files](files.md)).
- **Saving** a new document only asks for a name, not for a folder
  ([Saving](files.md#saving)).
- **Ctrl+W** (wire) and a few other shortcuts are kept by the browser: use
  **Ctrl+Alt+W** (on a Mac, **Control+W**), or full screen in Chrome and
  Edge
  ([Keyboard shortcuts](shortcuts.md)).
- **Tools** (filter synthesis, line calculation, ...) open in windows inside
  the page ([Tools](tools.md)).
- **Printing** and external programs are not available
  ([Limits](limitations.md)).
