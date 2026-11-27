#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Minimal dev server: correct .wasm MIME type, no caching, optional COOP/COEP."""
import argparse, functools, http.server

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".wasm": "application/wasm", ".js": "text/javascript", ".data": "application/octet-stream"}
    isolate = False
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        if self.isolate:  # only needed for multi-threaded builds
            self.send_header("Cross-Origin-Opener-Policy", "same-origin")
            self.send_header("Cross-Origin-Embedder-Policy", "require-corp")
        super().end_headers()

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", default="."); ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--cross-origin-isolation", action="store_true")
    a = ap.parse_args()
    Handler.isolate = a.cross_origin_isolation
    print(f"Serving {a.dir} on http://localhost:{a.port}/")
    http.server.ThreadingHTTPServer(("127.0.0.1", a.port), functools.partial(Handler, directory=a.dir)).serve_forever()
