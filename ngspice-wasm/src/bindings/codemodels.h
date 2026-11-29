// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// Statically linked XSPICE code model libraries (ngspice-wasm).

#ifndef NGW_CODEMODELS_H
#define NGW_CODEMODELS_H

struct ngw_cm_lib {
    const char *name;          // file name used by `codemodel`, e.g. "analog.cm"
    SPICEdev **devs;
    int ndevs;
    Evt_Udn_Info_t **udns;
    int nudns;
};

// The libraries of ngspice's src/xspice/icm/GNUmakefile.in (CMDIRS), in the
// order spinit loads them. emscripten/build.sh compiles one codemodel_lib.c
// per entry.
#define NGW_CM_LIBS(X) \
    X(spice2poly) X(digital) X(analog) X(xtradev) X(xtraevt) X(table) X(tlines)

#endif
