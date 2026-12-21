# Open a circuit from a link

A link can open a circuit as soon as the page loads. Use it in lab sheets,
course material, books, forum posts and bug reports: whoever clicks it gets
the circuit open and ready to simulate, with nothing to download or install.

## The three kinds of link

| Link | Opens |
|---|---|
| `https://telmomm.github.io/qucs-s-web/qucs-s.html?example=templates_ngspice/AC_Passive_analysis.sch` | An example bundled with the app (its path inside *File > Examples*) |
| `https://telmomm.github.io/qucs-s-web/qucs-s.html?open=https://github.com/<user>/<repo>/blob/main/lab1/filter.sch` | A `.sch`, `.dpl` or project `.zip` published on the web |
| add `&sim=ngspice`, `&sim=qucsator` or `&sim=xyce` | Selects that simulator first |

Try it: [open the passive AC analysis example](https://telmomm.github.io/qucs-s-web/qucs-s.html?example=templates_ngspice/AC_Passive_analysis.sch).

## Details

- Examples in the `qucsator/` and `xyce/` folders select their simulator on
  their own. Write spaces in paths as `%20`.
- `open=` needs an `https://` address on a server that lets other sites read
  the file (CORS). Files on GitHub work: a normal `github.com/.../blob/...`
  link is turned into the raw file, and `raw.githubusercontent.com` and gist
  raw links work as they are. A `.zip` is unpacked as with *File > Open*.
  Files up to 10 MB.
- The file is copied into browser storage (`QucsWorkspace`) and opened. If a
  different file with the same name is already there, you are asked whether
  to replace it. Nothing is sent anywhere: the browser only downloads the
  file.
- After opening, the address bar goes back to plain `qucs-s.html`, so a
  reload does not open the circuit again.

## For teachers: preparing a lab sheet

1. Save the circuit in Qucs-S (desktop or web) with the name you want
   students to see.
2. Publish it on GitHub (a repository for the course works well), or use one
   of the bundled examples.
3. Put the link in the lab sheet, your learning platform or the slides. Add
   `&sim=` if the circuit needs Qucsator or Xyce.
4. Students click the link, simulate, and change the circuit. Their copy is
   kept in their own browser; they hand in their work with *File > Save to
   computer* or *Browser > Download folder as .zip*.

Publish a schematic under the name it was saved with: its diagrams refer to
a dataset of the same name, and Qucs-S offers to fix the names when they do
not match. A project `.zip` keeps everything together (schematics,
subcircuits, libraries).
