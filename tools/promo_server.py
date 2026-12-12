"""本地录宣传片用的小服务器：和 http.server 一样提供整个项目目录，另外接受
POST /save?name=xxx.mp4，把浏览器录好的视频/封面写进 video/ 目录。只监听 127.0.0.1。

用法：python tools/promo_server.py [端口，默认 5180]
然后用 Chrome 打开 http://127.0.0.1:5180/?promo
"""
import os
import re
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "video")


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".wasm": "application/wasm", ".mjs": "text/javascript", ".js": "text/javascript"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_POST(self):
        u = urlparse(self.path)
        if u.path != "/save":
            self.send_error(404)
            return
        name = (parse_qs(u.query).get("name") or ["promo.webm"])[0]
        name = re.sub(r"[^\w.\-]", "_", os.path.basename(name)) or "promo.webm"
        n = int(self.headers.get("Content-Length") or 0)
        os.makedirs(OUT, exist_ok=True)
        path = os.path.join(OUT, name)
        with open(path, "wb") as f:
            left = n
            while left > 0:
                chunk = self.rfile.read(min(1 << 20, left))
                if not chunk:
                    break
                f.write(chunk)
                left -= len(chunk)
        print(f"[saved] {path} ({n / 1e6:.1f} MB)", flush=True)
        self.send_response(200)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.end_headers()
        self.wfile.write(path.encode("utf-8"))


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5180
    srv = ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=ROOT))
    print(f"serving {ROOT} on http://127.0.0.1:{port}/  (POST /save -> {OUT})", flush=True)
    srv.serve_forever()
