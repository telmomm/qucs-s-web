/*
 * Minimal stand-ins for the parts of the f2c Fortran I/O runtime (libI77)
 * that CLAPACK references. libI77 itself is not built.
 *
 * - s_wsfe / do_fio / e_wsfe: only dlamch.c and slamch.c (DLAMC2/SLAMC2) use
 *   them, to print "WARNING. The value EMIN may be incorrect" when the
 *   machine-parameter probe disagrees with itself. That cannot happen with
 *   IEEE 754 arithmetic (WebAssembly), and the warning is diagnostic only:
 *   the stubs write a one-line note to stderr instead of the formatted text.
 * - f_exit: called by sig_die, exit_ and s_stop to flush and close Fortran
 *   I/O units. There are none, so it does nothing.
 */
#include <stdio.h>
#include "f2c.h"

integer s_wsfe(cilist *a)
{
    (void) a;
    fputs("CLAPACK: machine-parameter warning (EMIN may be incorrect)\n", stderr);
    return 0;
}

integer do_fio(integer *number, char *ptr, ftnlen len)
{
    (void) number; (void) ptr; (void) len;
    return 0;
}

integer e_wsfe(void)
{
    return 0;
}

void f_exit(void)
{
}
