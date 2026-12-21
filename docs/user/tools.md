# Tools

On the desktop, the *Tools* menu starts separate programs. In Qucs-S Web
they are built into the page and open in their own windows inside it:

- filter synthesis and active filter synthesis
- line calculation
- matching circuit
- attenuator synthesis and power combining
- S-parameter Viewer & RF Circuit Synthesis
- RxCalc (receiver calculator)
- the text editor and *Compact modelling > Build Verilog-A module*
- the data files converter

## How tool windows behave

- Tool windows **stay above the schematic**: clicking the schematic does not
  hide them, so you can work with both.
- Choosing a tool that is already open **brings its window to the front**
  instead of opening a second copy.
- Move a window by its title bar. Windows larger than the page are fitted
  into it, so their close button is always reachable.
- **Close the window to end the tool.** The S-parameter viewer is an
  exception: it keeps what you loaded, and opens again as you left it.

## Clipboard

What a tool puts on the clipboard, such as a synthesized filter, pastes into
a schematic with *Edit > Paste* or **Ctrl+V**, as on the desktop. Copying
and pasting between schematics also works with Ctrl+C and Ctrl+V.

## Data files converter

The *Data files converter* (Qucsator-RF's `qucsconv_rf`) converts files that
are in browser storage, for example a Touchstone or CSV file into a Qucs
dataset, or a SPICE model into a Qucs library. Copy the file in first, with
*File > Open* or *Browser > Upload from computer*, and write the result into
`QucsWorkspace`. It is downloaded (0.36 MB) the first time it runs.

## Not available

*RF Layout* is a separate desktop program (Qucs-RFLayout) and is shown
disabled in the menu.
