# Troubleshooting and questions

## Are my files kept in a temporary folder?

No. The `/home/web_user/QucsWorkspace` path you may see is a folder inside
the browser's own storage, which is kept between visits. It is cleared only
if you clear this site's data, or if the browser runs out of disk space and
storage is not persistent. See [Your files](files.md).

## My files are gone

- Are you in the **same browser, on the same computer**, and not in a
  private window? Each browser keeps its own storage.
- Did you, or a cleaning tool, **clear site data** (cookies and site data)?
  That deletes the files.
- Check *Browser* menu: if storage is not "persistent", the browser may have
  cleared it when the disk was full.

Files that were cleared cannot be recovered from the browser: keep copies
on your computer ([Back up your work](files.md#back-up-your-work)).

## Ctrl+W closes the tab

The browser keeps Ctrl+W for itself. Use **Ctrl+Alt+W**, or on a Mac
**Control+W** (the Control key, not Cmd), or *View > Full Screen with Desktop Shortcuts* in Chrome and Edge.
See [Keyboard shortcuts](shortcuts.md).

## A tool window disappeared

Tool windows stay above the schematic. If you cannot see one, choose it
again in the *Tools* menu: the open window comes to the front.

## The app does not respond

Reload the page (F5, or Cmd+R on macOS). Saved files are kept; changes
not yet saved are lost. If it happens again, please
[report it](#reporting-a-problem) with the steps that lead to it.

## I see an old version after an update

The version is shown at the bottom left of the page. The site is cached for
a few minutes; if an old version persists, reload without the cache:
Ctrl+Shift+R (Cmd+Shift+R on macOS).

## A Qucsator or Xyce schematic shows missing components

Select the simulator in the toolbar **before** opening the schematic, then
open it again. Components that only one simulator has are not loaded while
another one is selected.

## The first simulation takes a while to start

The simulator is downloaded the first time it is used (ngspice about
1.8 MB, Qucsator about 0.5 MB, Xyce about 6.7 MB). Later runs start at once.

## Reporting a problem

Open an issue at
<https://github.com/telmomm/qucs-s-web/issues>. Include the Qucs-S Web
version (bottom left of the page), your browser and operating system, and
the steps to reproduce it. If you can, attach the schematic.
