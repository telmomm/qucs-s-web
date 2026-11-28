#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Generate THIRD_PARTY_LICENSES.txt for the Qucs-S Web WebAssembly binary.

Sources:
  * the SPDX SBOMs shipped with the Qt kit (<qt>/sbom/*.spdx.json): component,
    version, licence expression and copyright text of every Qt part that is
    statically linked into qucs-s.wasm;
  * fixed entries for the parts that are not in Qt's SBOM (Emscripten runtime,
    Qucs-S itself, ngspice when bundled);
  * full licence texts from LICENSES/<SPDX-ID>.txt (REUSE layout), plus the
    extracted LicenseRef texts embedded in the SBOMs.

Usage: gen-third-party-licenses.py --qt-sbom-dir DIR --licenses DIR --out FILE
       [--check]   (exit 1 if a licence text is missing)
"""
import argparse
import json
import re
import sys
from pathlib import Path

# Qt modules/plugins linked into qucs-s (upstream: Core Gui Widgets Svg
# SvgWidgets Xml PrintSupport; adapters: ZlibPrivate; WASM platform plugin;
# image/svg plugins) and the bundled third-party libraries they pull in.
LINKED = {
    'Core', 'Gui', 'Widgets', 'Xml', 'PrintSupport', 'Svg', 'SvgWidgets',
    'ZlibPrivate', 'BundledZLIB', 'BundledFreetype', 'FreetypePrivate',
    'BundledHarfbuzz', 'HarfbuzzPrivate', 'BundledLibpng', 'BundledLibjpeg',
    'JpegPrivate', 'BundledPcre2', 'QWasmIntegrationPlugin', 'QJpegPlugin',
    'QSvgPlugin', 'QSvgIconPlugin', 'Platform',
}

EXTRA = [
    {
        'name': 'Qucs-S', 'version': '(see BUILD-INFO.txt)',
        'license': 'GPL-2.0-or-later AND GPL-3.0-or-later',
        'copyright': 'Copyright (C) the Qucs and Qucs-S developers, see AUTHORS in https://github.com/ra3xdh/qucs_s',
    },
    # Tools menu programs built into the binary (adapters/tools/).
    {
        'name': 'RxCalc (Qucs-S submodule rxcalc)', 'version': '0.7.0',
        'license': 'GPL-3.0-or-later', 'copyright': 'Copyright 2014, 2015 Verkhovin Vyacheslav',
    },
    {
        'name': 'Qucs-S S-parameter viewer (Qucs-S submodule qucs-s-spar-viewer)', 'version': '(see BUILD-INFO.txt)',
        'license': 'GPL-3.0-or-later', 'copyright': 'Copyright (C) Andres Martinez Mera',
    },
    {
        'name': 'QCustomPlot (in the S-parameter viewer)', 'version': '2.1.1',
        'license': 'GPL-3.0-or-later', 'copyright': 'Copyright (C) 2011-2022 Emanuel Eichhammer',
    },
    {
        'name': 'Emscripten runtime: musl libc', 'version': 'emsdk 4.0.7',
        'license': 'MIT', 'copyright': 'Copyright (c) 2005-2020 Rich Felker, et al.',
    },
    {
        'name': 'Emscripten runtime: libc++, libc++abi, compiler-rt', 'version': 'emsdk 4.0.7',
        'license': 'Apache-2.0 WITH LLVM-exception',
        'copyright': 'Copyright (c) the LLVM Project contributors',
    },
    {
        'name': 'Emscripten (JavaScript runtime support)', 'version': '4.0.7',
        'license': 'MIT OR NCSA', 'copyright': 'Copyright (c) 2010-2014 Emscripten authors, see AUTHORS file.',
    },
]

IDS = re.compile(r'[A-Za-z0-9.+-]+(?:-[A-Za-z0-9.+-]+)*')


def licence_ids(expr):
    """SPDX ids in an expression, without operators."""
    out = []
    for tok in IDS.findall(expr or ''):
        if tok in ('AND', 'OR', 'WITH') or tok.startswith('('):
            continue
        out.append(tok)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--qt-sbom-dir', required=True)
    ap.add_argument('--licenses', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--extra-json', action='append', default=[],
                    help='JSON list of {name, version, license, copyright} (e.g. ngspice)')
    ap.add_argument('--check', action='store_true')
    args = ap.parse_args()

    components, extracted = [], {}
    for sbom in sorted(Path(args.qt_sbom_dir).glob('*.spdx.json')):
        doc = json.loads(sbom.read_text(encoding='utf-8'))
        for info in doc.get('hasExtractedLicensingInfos', []):
            extracted[info['licenseId']] = info.get('extractedText', '')
        for p in doc.get('packages', []):
            name = p.get('name', '')
            parent = name.split('_Attribution_')[0]
            if parent not in LINKED:
                continue
            components.append({
                'name': f"Qt {name.replace('_Attribution_', ': ')}",
                'version': p.get('versionInfo', ''),
                'license': p.get('licenseConcluded') or p.get('licenseDeclared') or 'NOASSERTION',
                'copyright': (p.get('copyrightText') or '').strip(),
            })
    components += EXTRA
    for extra in args.extra_json:
        components += json.loads(Path(extra).read_text(encoding='utf-8'))

    used = sorted({i for c in components for i in licence_ids(c['license'])} - {'NOASSERTION', 'NONE'})
    lic_dir = Path(args.licenses)
    missing = [i for i in used if not (lic_dir / f'{i}.txt').exists() and i not in extracted]

    lines = [
        'Qucs-S Web: third-party components and licences',
        '=' * 48,
        '',
        'This WebAssembly build combines the components below. Qucs-S Web itself',
        'is GPL-3.0-or-later (LICENSE.txt). The Qt for WebAssembly platform plugin',
        'is available only under GPL-3.0 (or a commercial licence), so the binary',
        'as distributed is covered by GPL-3.0. For Qt components offered under',
        '"LGPL-3.0-only OR GPL-2.0-only OR GPL-3.0-only", this distribution uses',
        'GPL-3.0-only. For FreeType ("FTL OR GPL-2.0-only") it uses the FreeType',
        'License (FTL): portions of this software are copyright (c) The FreeType',
        'Project (https://freetype.org). All rights reserved.',
        '',
        'Corresponding source: https://github.com/telmomm/qucs-s-web (see BUILD-INFO.txt',
        'for the exact commits), Qucs-S https://github.com/ra3xdh/qucs_s, Qt',
        'https://download.qt.io/official_releases/qt/ (version in BUILD-INFO.txt).',
        '',
        f'{len(components)} components:',
        '',
    ]
    for c in sorted(components, key=lambda c: c['name'].lower()):
        lines += [f"* {c['name']} {c['version']}".rstrip(), f"  License: {c['license']}"]
        if c['copyright']:
            lines += ['  ' + l for l in c['copyright'].splitlines()]
        lines.append('')
    lines += ['', 'Licence texts', '=' * 13, '']
    for i in used:
        lines += ['-' * 78, i, '-' * 78]
        f = lic_dir / f'{i}.txt'
        if f.exists():
            lines.append(f.read_text(encoding='utf-8').rstrip())
        elif i in extracted:
            lines.append(extracted[i].rstrip())
        else:
            lines.append('(text missing: see https://spdx.org/licenses/' + i + '.html)')
        lines.append('')
    Path(args.out).write_text('\n'.join(lines) + '\n', encoding='utf-8')
    print(f'{args.out}: {len(components)} components, {len(used)} licences'
          + (f', MISSING texts: {", ".join(missing)}' if missing else ''))
    return 1 if (args.check and missing) else 0


if __name__ == '__main__':
    sys.exit(main())
