// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// Link-level sandbox for ngspice-wasm.
//
// ngspice can start host programs in several ways: the `shell` command,
// backquote substitution in the control language (popen), `edit`, `hardcopy`,
// `gnuplot`, `bug`, and the `unixcom` fallback. In a browser none of these can
// work, but under Node.js Emscripten implements system() with
// child_process.spawnSync, so a netlist could run arbitrary host commands.
//
// These definitions take precedence over the Emscripten/musl versions at link
// time. Every attempt fails with ENOSYS and leaves a message on stderr.
// fork/vfork/exec* already fail with ENOSYS in Emscripten.

#include <errno.h>
#include <stdio.h>
#include <stdlib.h>

int system(const char *command)
{
    if (command == NULL) {
        return 0; // "no command processor is available"
    }
    fprintf(stderr, "Error: running host commands is disabled in ngspice-wasm.\n");
    errno = ENOSYS;
    return -1;
}

FILE *popen(const char *command, const char *mode)
{
    (void) command;
    (void) mode;
    fprintf(stderr, "Error: running host commands is disabled in ngspice-wasm.\n");
    errno = ENOSYS;
    return NULL;
}
