# SPDX-License-Identifier: GPL-3.0-or-later
# Canonical, reproducible build image (ADR-0012). Versions must match toolchain.lock.
FROM ubuntu:24.04

ARG EMSDK_VERSION=4.0.7
ARG QT_VERSION=6.10.3
ARG AQTINSTALL_VERSION=3.3.0

ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates git python3 python3-pip python3-venv xz-utils \
      cmake ninja-build build-essential libgl1 libglib2.0-0 libfontconfig1 \
    && rm -rf /var/lib/apt/lists/*

# Emscripten
RUN git clone --depth 1 https://github.com/emscripten-core/emsdk.git /opt/emsdk \
 && /opt/emsdk/emsdk install ${EMSDK_VERSION} \
 && /opt/emsdk/emsdk activate ${EMSDK_VERSION}

# Qt: WASM kit + matching host kit
RUN python3 -m venv /opt/aqt && /opt/aqt/bin/pip install --no-cache-dir aqtinstall==${AQTINSTALL_VERSION} \
 && /opt/aqt/bin/aqt install-qt all_os wasm ${QT_VERSION} wasm_singlethread -m qtsvg -O /opt/Qt \
 && /opt/aqt/bin/aqt install-qt linux desktop ${QT_VERSION} linux_gcc_64 -m qtsvg -O /opt/Qt

ENV EMSDK=/opt/emsdk QT_ROOT=/opt/Qt
RUN useradd -m builder
USER builder
WORKDIR /src
