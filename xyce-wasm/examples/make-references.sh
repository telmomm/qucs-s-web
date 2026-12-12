#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
#
# Regenerate the regression cases in this folder: each <case>/ gets
#   netlist.cir     Xyce netlist written by desktop Qucs-S (qucs-s -n --xyce)
#   reference/      the files a native Xyce, built from the same pinned
#                   sources (emscripten/build-native.sh), writes for it
#   SOURCE.txt      the upstream schematic and what the case covers
#
# Usage: make-references.sh <qucs-s binary> <native Xyce>
#   e.g. build/native/qucs/qucs-s.app/Contents/MacOS/qucs-s
#        xyce-wasm/build/native/xyce/src/Xyce
set -euo pipefail
QUCS="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
XYCE="$(cd "$(dirname "$2")" && pwd)/$(basename "$2")"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
EXAMPLES="$HERE/../../upstream/qucs_s/examples"

# case | schematic (relative to upstream examples/) | analyses covered
CASES=(
  "dc_bjt_param_sweep|xyce/BJT_DC_xyce.sch|DC sweep of a model parameter, BJT"
  "ac_bessel_filter|xyce/Xyce_Examples/10-ActiveBesselFilter/Bessel5.sch|AC, op-amp subcircuit, expression output"
  "tran_diode_clipper|xyce/Xyce_Examples/02-DiodeClipper/DiodeClipper_transient.sch|transient, diodes"
  "hb_diode|xyce/hb-test.sch|harmonic balance"
  "noise_bjt_amplifier|ngspice/RF/Amplifiers/Q2N2222A/BJT-noise.sch|noise"
  "sparam_lc_filter|xyce/s_param_lc_filter.sch|S-parameters (.LIN)"
  "sens_dc|xyce/sensitivityDC.sch|DC sensitivity"
  "sens_tran|xyce/sensitivityTRAN.sch|transient sensitivity (direct)"
)

for entry in "${CASES[@]}"; do
  IFS='|' read -r name sch what <<< "$entry"
  dir="$HERE/$name"
  rm -rf "$dir"
  mkdir -p "$dir/reference"
  work="$(mktemp -d)"
  cp -R "$(dirname "$EXAMPLES/$sch")/." "$work/"   # with its subcircuits
  base="$(basename "$sch")"
  (cd "$work" && QT_QPA_PLATFORM=offscreen "$QUCS" -n -i "$base" -o netlist.cir --xyce >/dev/null 2>&1)
  # The first line names the schematic with its absolute path: keep it stable.
  sed -e "1s|^\\* Qucs \\([^ ]*\\) .*|* Qucs \\1  $sch|" "$work/netlist.cir" > "$dir/netlist.cir"
  # S-parameters: the variables Qucs-S prints depend on the desktop's default
  # simulator (SP_Sim::getExtraVariables), which the command line does not
  # change; with Xyce selected, as in the browser, they are sdb(i,j), s(i,j),
  # sp(i,j), y(i,j), z(i,j). Write those.
  if grep -q 'spice4qucs_sparam.prn' "$dir/netlist.cir"; then
    ports="$(grep -c ' port=' "$dir/netlist.cir")"
    vars=""
    for i in $(seq 1 "$ports"); do for j in $(seq 1 "$ports"); do
      vars="$vars sdb($i,$j) s($i,$j) sp($i,$j) y($i,$j) z($i,$j)"
    done; done
    sed -i.bak -e "s|^\\(\\.PRINT ac format=std file=spice4qucs_sparam.prn\\).*|\\1$vars|" "$dir/netlist.cir"
    rm -f "$dir/netlist.cir.bak"
  fi
  run="$(mktemp -d)"
  cp "$dir/netlist.cir" "$run/"
  # As Qucs-S runs it (extsimkernels/xyce.cpp): -a, in the work directory.
  (cd "$run" && "$XYCE" -a netlist.cir > log.txt 2>&1) \
    || { echo "$name: native Xyce failed:"; tail -20 "$run/log.txt"; }
  for f in "$run"/*; do
    case "$(basename "$f")" in netlist.cir|log.txt) ;; *) cp "$f" "$dir/reference/" ;; esac
  done
  # The Qucs dataset desktop Qucs-S makes from the same run (its own Xyce
  # driver; "Xyce" is looked up on PATH): reference for the browser test.
  (cd "$work" && PATH="$(dirname "$XYCE"):$PATH" QT_QPA_PLATFORM=offscreen \
     "$QUCS" -n --run --xyce -i "$base" -o "$dir/dataset.dat" >/dev/null 2>&1) \
    || echo "$name: desktop Qucs-S --run failed"
  # Empty for S-parameters (ngspice variable names, see above): no reference.
  grep -q '<dep ' "$dir/dataset.dat" 2>/dev/null || rm -f "$dir/dataset.dat"
  printf '%s\t%s\t%s\n' "$name" "$sch" "$what" > "$dir/SOURCE.txt"
  rm -rf "$work" "$run"
  echo "$name: $(ls "$dir/reference" | tr '\n' ' ')"
done
