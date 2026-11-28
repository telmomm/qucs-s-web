#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Finds symbols defined by more than one of: Qucs-S, the Qucs-S Web adapters,
# and each Tools menu program built into the web binary. Strong duplicates
# break the link; weak ones (inline functions, vtables of same-named classes)
# link silently and then call the wrong code. Fix a clash by adding the
# identifier to RENAMES in gen-prefixes.py.
#
# Usage: adapters/tools/check-clashes.py <wasm build dir>
# Needs llvm-nm and llvm-cxxfilt from emsdk ($EMSDK/upstream/bin).
import collections
import os
import pathlib
import subprocess
import sys

build = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'build/wasm')
bin_dir = pathlib.Path(os.environ.get('EMSDK', os.path.expanduser('~/emsdk'))) / 'upstream' / 'bin'
nm = str(bin_dir / 'llvm-nm')
cxxfilt = str(bin_dir / 'llvm-cxxfilt')

groups = {'qucs-s': build / 'upstream-qucs',   # the app and its static libraries
          'adapters': build / 'adapters' / 'CMakeFiles' / 'qucs_web_adapters.dir'}
for d in sorted((build / 'adapters' / 'tools' / 'CMakeFiles').glob('qucs_web_tool_*.dir')):
    if d.name.endswith('_autogen.dir'):
        continue
    groups[d.name[len('qucs_web_tool_'):-len('.dir')]] = d

# Qt, the C++ library and compiler helpers: identical copies everywhere.
SHARED = ('Q', 'q', 'std::', 'void std::', 'bool std::', 'int std::', '__', 'operator', 'typeinfo for Q', 'vtable for Q', 'void Q',
          'bool Q', 'int Q', 'auto Q', 'decltype', 'QtPrivate', 'QHashPrivate', 'QtMetaContainer',
          'QtPrivate::', 'GCC_except_table', '.L', 'qt_')


def defined(objs):
    out = subprocess.run([nm, '--defined-only', '--extern-only', *map(str, objs)],
                         capture_output=True, text=True).stdout
    syms = {}
    for line in out.splitlines():
        parts = line.split()
        if len(parts) == 3:
            syms[parts[2]] = parts[1]
    return syms


owners = collections.defaultdict(dict)
for name, d in groups.items():
    objs = list(d.rglob('*.o'))
    if not objs:
        print(f'warning: no objects for {name} in {d}', file=sys.stderr)
    for sym, kind in defined(objs).items():
        owners[sym][name] = kind

dups = {s: o for s, o in owners.items() if len(o) > 1}
if not dups:
    print('no clashes')
    sys.exit(0)
names = list(dups)
demangled = subprocess.run([cxxfilt], input='\n'.join(names), capture_output=True, text=True).stdout.splitlines()
problems = []
for sym, dem in zip(names, demangled):
    kinds = dups[sym]
    strong = [g for g, k in kinds.items() if k.upper() in 'TDBR' and k != 'W']
    shown = dem.replace('typeinfo name for ', '').replace('typeinfo for ', '').replace('vtable for ', '')
    if not strong and shown.startswith(SHARED):
        continue
    problems.append(f'{dem}\t{" ".join(f"{g}:{k}" for g, k in sorted(kinds.items()))}')
for p in sorted(problems):
    print(p)
if not problems:
    print('no clashes (only identical Qt/standard-library copies)')
sys.exit(1 if problems else 0)
