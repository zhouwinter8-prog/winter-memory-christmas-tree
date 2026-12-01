"""Serve the local Christmas tree and open its page. No third-party packages."""
import argparse
import functools
import json
import os
import socket
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import urllib.request
import webbrowser

ROOT = Path(__file__).resolve().parent / 'dist'
APP_ID = 'winter-memory-christmas-tree-v1'

class LocalServer(ThreadingHTTPServer):
    allow_reuse_address = False
    def server_bind(self):
        if hasattr(socket, 'SO_EXCLUSIVEADDRUSE'):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()

class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/__health':
            body = json.dumps({'app': APP_ID}).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()

    def guess_type(self, path):
        if path.endswith('.js'): return 'text/javascript'
        if path.endswith('.wasm'): return 'application/wasm'
        return super().guess_type(path)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--no-browser', action='store_true')
    parser.add_argument('--port', type=int, default=8876)
    args = parser.parse_args()
    url = f'http://127.0.0.1:{args.port}/'
    try:
        server = LocalServer(('127.0.0.1', args.port), functools.partial(Handler, directory=str(ROOT)))
    except OSError:
        try:
            with urllib.request.urlopen(url + '__health', timeout=2) as response:
                ours = json.load(response).get('app') == APP_ID
        except Exception:
            ours = False
        if ours:
            if not args.no_browser: webbrowser.open(url)
            print('Already running: ' + url)
            return
        raise SystemExit(f'Port {args.port} is in use. Try: python server.py --port {args.port + 1}')
    print('Christmas tree: ' + url, flush=True)
    print('Keep this window open. Press Ctrl+C to stop.', flush=True)
    if not args.no_browser: webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()

if __name__ == '__main__':
    main()
