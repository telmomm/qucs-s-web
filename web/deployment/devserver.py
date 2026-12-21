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
    ap.add_argument("--host", default="127.0.0.1",
                    help="address to bind; use 0.0.0.0 to reach the server from other machines on the LAN")
    ap.add_argument("--cross-origin-isolation", action="store_true")
    a = ap.parse_args()
    Handler.isolate = a.cross_origin_isolation
    print(f"Serving {a.dir} on http://localhost:{a.port}/ (bound to {a.host})", flush=True)
    if a.host not in ("127.0.0.1", "localhost", "::1"):
        import socket
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
                s.connect(("192.0.2.1", 9))  # TEST-NET address: picks the LAN interface, sends nothing
                print(f"From the LAN: http://{s.getsockname()[0]}:{a.port}/qucs-s.html", flush=True)
        except OSError:
            pass
    http.server.ThreadingHTTPServer((a.host, a.port), functools.partial(Handler, directory=a.dir)).serve_forever()
