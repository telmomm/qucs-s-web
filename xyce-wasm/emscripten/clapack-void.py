#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
#
# Rewrite f2c-translated (CLAPACK) sources so that Fortran SUBROUTINEs
# return void instead of int.
#
# f2c translates a SUBROUTINE into "int name_(...)" returning 0, while
# Trilinos declares every BLAS/LAPACK subroutine as "void NAME_F77(...)".
# Natively the mismatch is harmless; in WebAssembly a direct call whose
# signature differs from the definition is linked to a stub that traps
# ("signature mismatch"), so the two must agree exactly.
#
# For every top-level function whose definition starts with
# "/* Subroutine */ int", the return type becomes void and each
# "return 0;" inside it becomes "return;". Declarations of other
# subroutines ("extern /* Subroutine */ int x_(...)") become void too.
# Functions (integer, doublereal, logical ...) are left untouched.
#
# Usage: clapack-void.py FILE...   (rewrites in place, idempotent)

import re
import sys

SUB = '/* Subroutine */ int '
HEADER = re.compile(r'^(?:/\* Subroutine \*/ )?(?:static )?[A-Za-z_][A-Za-z0-9_ ]*\b[a-z0-9_]+_?\s*\(')


def rewrite(text):
    out = []
    in_sub = False
    for line in text.splitlines(keepends=True):
        if not line[:1].isspace() and HEADER.match(line) and not line.rstrip().endswith(';'):
            # A function definition at column 0 (declarations end with ';').
            in_sub = line.startswith(SUB) or line.startswith('static ' + SUB)
        if in_sub:
            line = line.replace('return 0;', 'return;')
        out.append(line.replace(SUB, '/* Subroutine */ void '))
    return ''.join(out)


def main(paths):
    for path in paths:
        with open(path, encoding='latin-1') as f:
            text = f.read()
        new = rewrite(text)
        if new != text:
            with open(path, 'w', encoding='latin-1') as f:
                f.write(new)


if __name__ == '__main__':
    main(sys.argv[1:])
