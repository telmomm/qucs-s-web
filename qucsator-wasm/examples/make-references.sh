#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 Qucs-S Web contributors
#
# Regenerate the regression cases in this folder: each <case>/ gets
#   netlist.txt     Qucsator netlist written by desktop Qucs-S (qucs-s -n)
#   reference.dat   dataset from a native qucsator_rf built from the same source
# from the upstream Qucs-S example schematic listed below.
#
# Usage: make-references.sh <qucs-s binary> <native qucsator_rf>
#   e.g. build/native/qucs/qucs-s.app/Contents/MacOS/qucs-s
#        qucsator-wasm/build/host/src/qucsator_rf (build.sh with QW_HOST_FULL=1)
set -euo pipefail
QUCS="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
QUCSATOR="$(cd "$(dirname "$2")" && pwd)/$(basename "$2")"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
EXAMPLES="$HERE/../../upstream/qucs_s/examples/qucsator"

# case | schematic (relative to examples/qucsator) | analyses covered
CASES=(
  "sparam_wilkinson|RF/Power combiners/wilkinson.sch|S-parameters"
  "sparam_microstrip_coupler|RF/Couplers/mscoupler.sch|S-parameters, microstrip"
  "ac_active_lowpass|General Electronics/Active filters/active_lp.sch|AC"
  "dc_bjt_gummel|Devices/fgummel.sch|DC sweep, BJT"
  "tran_buck_converter|Power Electronics/buckconverter.sch|transient"
  "hb_diode|RF/Miscellaneous/diode_hb.sch|harmonic balance"
  "sparam_noise_fet|Devices/FET noise/fet_noise.sch|S-parameters with noise"
)

for entry in "${CASES[@]}"; do
  IFS='|' read -r name sch what <<< "$entry"
  dir="$HERE/$name"
  mkdir -p "$dir"
  work="$(mktemp -d)"
  cp -R "$(dirname "$EXAMPLES/$sch")/." "$work/"   # with its subcircuits
  base="$(basename "$sch")"
  (cd "$work" && QT_QPA_PLATFORM=offscreen "$QUCS" -n -i "$base" -o netlist.txt >/dev/null 2>&1)
  # The first line names the schematic with its absolute path: keep it stable.
  sed -e "1s|^# Qucs \\([^ ]*\\) .*|# Qucs \\1  $sch|" "$work/netlist.txt" > "$dir/netlist.txt"
  (cd "$dir" && "$QUCSATOR" -i netlist.txt -o reference.dat > "$work/log.txt" 2>&1) \
    || { echo "$name: native qucsator failed:"; cat "$work/log.txt"; }
  printf '%s\t%s\t%s\n' "$name" "$sch" "$what" > "$dir/SOURCE.txt"
  rm -rf "$work"
  echo "$name: $(wc -c < "$dir/reference.dat" | tr -d ' ') bytes"
done
