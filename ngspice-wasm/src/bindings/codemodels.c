// SPDX-License-Identifier: GPL-3.0-or-later AND BSD-3-Clause
// SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
// SPDX-FileCopyrightText: 2000 The ngspice team (functions marked below)
//
// Statically linked XSPICE code models for ngspice-wasm.
//
// Native ngspice builds each code model library (analog.cm, digital.cm, ...)
// as a shared library and loads it with dlopen() when spinit runs
// `codemodel <path>`. Each library contains src/xspice/icm/dlmain.c, which
// exports its device tables and forwards the models' calls to the ngspice
// core through a table of function pointers.
//
// A WebAssembly program has no dlopen() unless it is built with Emscripten
// dynamic linking, which makes the whole module larger and slower. Here the
// code model objects are linked into ngspice itself instead:
//  - emscripten/build.sh compiles the models with cmpp + emcc, as the upstream
//    makefile does, and one codemodel_lib.c per library for its tables;
//  - patch 0004 makes load_opus() call ngw_static_codemodel() below, so the
//    `codemodel .../analog.cm` lines of spinit register the same devices, in
//    the same order, as on the desktop;
//  - the models call the core functions directly (no interface pointer); the
//    few helpers that only dlmain.c defines are copied here.

#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "ngspice/ngspice.h"
#include "ngspice/cpextern.h"
#include "ngspice/devdefs.h"
#include "ngspice/dstring.h"
#include "ngspice/evtudn.h"
#include "ngspice/cm.h"
#include "ngspice/inertial.h"

#include "codemodels.h"

#define NGW_DECLARE(lib) extern const struct ngw_cm_lib ngw_cm_lib_##lib;
NGW_CM_LIBS(NGW_DECLARE)
#define NGW_ENTRY(lib) &ngw_cm_lib_##lib,
static const struct ngw_cm_lib *const ngw_cm_libs[] = { NGW_CM_LIBS(NGW_ENTRY) NULL };

// Called by load_opus() (patch 0004). `name` is the argument of `codemodel`:
// any path whose last component is one of the built-in library names.
int ngw_static_codemodel(const char *name, int *ndevs, SPICEdev ***pdevs,
                         int *nudns, Evt_Udn_Info_t ***pudns)
{
    const char *base = strrchr(name, '/');
    base = base ? base + 1 : name;
    for (const struct ngw_cm_lib *const *l = ngw_cm_libs; *l; l++) {
        if (strcmp(base, (*l)->name) == 0) {
            *ndevs = (*l)->ndevs;
            *pdevs = (*l)->devs;
            *nudns = (*l)->nudns;
            *pudns = (*l)->udns;
            return 0;
        }
    }
    fprintf(stderr,
            "Error opening code model \"%s\": this WebAssembly build cannot "
            "load code model libraries at run time.\n"
            "Built in:", name);
    for (const struct ngw_cm_lib *const *l = ngw_cm_libs; *l; l++)
        fprintf(stderr, " %s", (*l)->name);
    fprintf(stderr, "\n");
    return 1;
}

// ---------------------------------------------------------------------------
// From ngspice-47 src/xspice/icm/dlmain.c (Copyright 2000 The ngspice team,
// BSD-3-Clause), unchanged except that cm_getvar() is replaced by the core
// function it forwards to (cp_getvar). These are not part of the core: every
// code model library carries its own copy.
// ---------------------------------------------------------------------------

#define DFLT_BUF_SIZE   256
FILE *fopen_with_path(const char *path, const char *mode)
{
    FILE *fp;

    if((path[0] != '/') && (path[1] != ':')) { /* path is (probably) not absolute */
        const char *x = cm_get_path();
        if (x) {
            DS_CREATE(ds, DFLT_BUF_SIZE);

            /* Build file <cm_get_path(()>/path> */
            if (ds_cat_printf(&ds, "%s/%s", x, path) != 0) {
                cm_message_printf(
                        "Unable to build cm_get_path() path for opening file.");
                ds_free(&ds);
                return (FILE *) NULL;
            }

            /* Try opening file. If fail, try using NGSPICE_INPUT_DIR
             * env variable location */
            if ((fp = fopen(ds_get_buf(&ds), mode)) == (FILE *) NULL) {
                char *y = getenv("NGSPICE_INPUT_DIR");
                if (y && *y) { /* have env var and not "" */
                    int rc_ds = 0;
                    /* Build <env var>/path and try opening. If the env var
                     * ends with a slash, do not add a second slash */
                    ds_clear(&ds);
                    rc_ds |= ds_cat_str(&ds, y);

                    const size_t len = ds_get_length(&ds);
                    if (len > 0 && ds_get_buf(&ds)[len - 1] != '/') {
                        rc_ds |= ds_cat_char(&ds, '/'); /* add dir sep */
                    }
                    rc_ds |= ds_cat_str(&ds, path); /* add input path */

                    /* Ensure path built OK */
                    if (rc_ds != 0) {
                        cm_message_printf(
                                "Unable to build NGSPICE_INPUT_DIR "
                                "path for opening file.");
                        ds_free(&ds);
                        return (FILE *) NULL;
                    }

                    /* Try opening file name that was built */
                    if ((fp = fopen(ds_get_buf(&ds),
                            mode)) != (FILE *) NULL) {
                        ds_free(&ds);
                        return fp;
                    }
                }
            } /* end of open using prefix from cm_get_path() failed */
            else { /* Opened OK */
                ds_free(&ds);
                return fp;
            }
            ds_free(&ds); /* free dstring resources, if any */
        }
    } /* end of case that path is not absolute */

    /* If not opened yet, try opening exactly as given */
    fp =  fopen(path, mode);

    return fp;
} /* end of function fopen_with_path */

int
cm_message_printf(const char *fmt, ...)
{
    char buf[1024];
    char *p = buf;
    int size = sizeof(buf);
    int rv;

    for (;;) {

        int nchars;
        va_list ap;

        va_start(ap, fmt);
        nchars = vsnprintf(p, (size_t) size, fmt, ap);
        va_end(ap);

        if (nchars == -1) {     // compatibility to old implementations
            size *= 2;
        } else if (size < nchars + 1) {
            size = nchars + 1;
        } else {
            break;
        }

        if (p == buf)
            p = tmalloc((size_t) size * sizeof(char));
        else
            p = trealloc(p, (size_t) size * sizeof(char));
    }

    rv = cm_message_send(p);
    if (p != buf)
        txfree(p);
    return rv;
}

/* Function used for inertial delay in digital logic models. */

Mif_Boolean_t cm_is_inertial(enum param_vals param)
{
    int cvar;

    /* Get the value of the control variable. */

    if (cp_getvar("digital_delay_type", CP_NUM, &cvar, sizeof cvar)) {
        if (cvar >= OVERRIDE_TRANSPORT) {
            /* Parameter override. */

            return cvar > OVERRIDE_TRANSPORT;
        }
        if (param == Not_set) // Not specified
            return cvar != DEFAULT_TRANSPORT;
        return param != Off;
    }
    return param == On;
}
