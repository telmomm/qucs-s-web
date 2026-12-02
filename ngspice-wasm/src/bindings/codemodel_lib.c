// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
//
// Device and node-type tables of one statically linked XSPICE code model
// library (ngspice-wasm, see codemodels.c).
//
// Compiled once per library by emscripten/build.sh with
//   -DNGW_CM_LIB=<name>  -I<obj>/src/xspice/icm/<name>
// so that cmextrn.h, cminfo.h, udnextrn.h and udninfo.h are the files that
// `cmpp -lst` generated for that library. This replaces the tables part of
// ngspice's src/xspice/icm/dlmain.c; the rest of dlmain.c (calls through the
// core interface pointer) is not needed when the models are linked into
// ngspice itself.

#include "ngspice/config.h"
#include "ngspice/devdefs.h"
#include "ngspice/evtudn.h"

#include "cmextrn.h"
#include "udnextrn.h"

#include "codemodels.h"

#define NGW_CAT2(a, b) a##b
#define NGW_CAT(a, b) NGW_CAT2(a, b)
#define NGW_STR2(a) #a
#define NGW_STR(a) NGW_STR2(a)

static SPICEdev *devs[] = {
#include "cminfo.h"
    NULL
};

static Evt_Udn_Info_t *udns[] = {
#include "udninfo.h"
    NULL
};

const struct ngw_cm_lib NGW_CAT(ngw_cm_lib_, NGW_CM_LIB) = {
    NGW_STR(NGW_CM_LIB) ".cm",
    devs, (int) (sizeof devs / sizeof devs[0]) - 1,
    udns, (int) (sizeof udns / sizeof udns[0]) - 1,
};
