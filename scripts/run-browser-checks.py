"""Run all browser suites against a temporary loopback-only static server."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import sys
import threading


class QuietHandler(SimpleHTTPRequestHandler):
    def log_request(self, code="-", size="-"):
        pass  # The suites report their own results.


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", type=Path, help="Use an existing Chromium executable")
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    suites = sorted((root / "scripts").glob("*.browser.py"))
    if not suites or not (root / "dist" / "index.html").is_file():
        parser.error("Could not find dist/index.html and browser suites.")
    browser = ["--chromium", str(args.chromium.resolve())] if args.chromium else []

    site = root / "site-output"
    if not (site / "vendor/chess-opponent/stockfish-19-lite-single.wasm").is_file():
        parser.error("Build the site and chess engine first: node scripts/prepare-site.mjs")
    handler = partial(QuietHandler, directory=str(site))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        url = f"http://127.0.0.1:{server.server_port}"
        try:
            for suite in suites:
                print(f"=== {suite.name}", flush=True)
                result = subprocess.run([sys.executable, str(suite), url, *browser], cwd=root)
                if result.returncode:
                    print(f"Browser check failed: {suite.name}", file=sys.stderr)
                    return result.returncode
        finally:
            server.shutdown()
            thread.join()
    print(f"All {len(suites)} browser suites passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
