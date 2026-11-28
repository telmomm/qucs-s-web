# SPDX-License-Identifier: GPL-3.0-or-later
# Canonical, reproducible build image (ADR-0012). Versions must match toolchain.lock.
#
# Emscripten comes from the official image, pinned to the version Qt 6.10
# requires, and fetched with `docker pull`. Installing emsdk inside a RUN
# step stalled on Docker Desktop (docs/FEASIBILITY_REPORT.md E10).
# The tag "X.Y.Z" is amd64-only; arm64 is published as "X.Y.Z-arm64".
# BuildKit only pulls the stage selected by TARGETARCH.
#
# The final image is Ubuntu 24.04, not the emsdk image's 22.04: the prebuilt
# Qt 6.10 Linux host tools (moc, rcc, uic) need glibc >= 2.38 (E11).
# Runs natively on linux/amd64 and linux/arm64 (Apple Silicon). The
# WebAssembly output is arch-independent.
ARG EMSDK_VERSION=4.0.7
FROM emscripten/emsdk:${EMSDK_VERSION} AS emsdk-amd64
FROM emscripten/emsdk:${EMSDK_VERSION}-arm64 AS emsdk-arm64
FROM emsdk-${TARGETARCH} AS emsdk

FROM ubuntu:24.04
COPY --from=emsdk /emsdk /emsdk
ENV EMSDK=/emsdk

ARG QT_VERSION=6.10.3
ARG AQTINSTALL_VERSION=3.3.0
ARG TARGETARCH

ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
      python3 python3-venv ca-certificates cmake ninja-build make patch gcc g++ libc6-dev flex bison gperf dos2unix libatomic1 libgl1 libglib2.0-0 libfontconfig1 libxkbcommon0 \
    && rm -rf /var/lib/apt/lists/*

# Qt: WASM kit + host kit (moc/rcc/uic) for this machine's architecture.
# aqt gets an explicit timeout so that a stalled download fails instead of hanging.
RUN python3 -m venv /opt/aqt && /opt/aqt/bin/pip install --no-cache-dir aqtinstall==${AQTINSTALL_VERSION} \
 && printf '[aqt]\nconcurrency: 4\n[requests]\nconnection_timeout: 30\nresponse_timeout: 60\nmax_retries_on_connection_error: 5\nretry_backoff: 2\n' > /opt/aqt/settings.ini \
 && /opt/aqt/bin/aqt -c /opt/aqt/settings.ini install-qt all_os wasm ${QT_VERSION} wasm_singlethread -O /opt/Qt \
 && if [ "${TARGETARCH}" = "arm64" ]; then \
      /opt/aqt/bin/aqt -c /opt/aqt/settings.ini install-qt linux_arm64 desktop ${QT_VERSION} linux_gcc_arm64 -O /opt/Qt; \
    else \
      /opt/aqt/bin/aqt -c /opt/aqt/settings.ini install-qt linux desktop ${QT_VERSION} linux_gcc_64 -O /opt/Qt; \
    fi \
 && ls /opt/Qt/${QT_VERSION}

# Fail the image build, not a later compile, if an emsdk/Qt host binary
# misses a shared library (binaryen needs libatomic1, E12) or glibc (E11).
RUN missing=$(for b in /emsdk/upstream/bin/* /opt/Qt/*/gcc_*/libexec/moc /opt/Qt/*/gcc_*/libexec/rcc /opt/Qt/*/gcc_*/libexec/uic; do \
      [ -x "$b" ] && ldd "$b" 2>&1 | grep -E "not found" | sed "s#^#$b: #"; done); \
    if [ -n "$missing" ]; then echo "$missing"; exit 1; fi

# Any UID may run the image (CI passes --user to keep workspace ownership),
# so the Emscripten cache must be writable for on-demand system libraries.
RUN chmod -R a+rwX "${EMSDK}/upstream/emscripten/cache"

ENV QT_ROOT=/opt/Qt HOME=/tmp
WORKDIR /src
