"""Serve the bundled frontend and API on a single loopback origin."""

import argparse
import os
import socket
import sys
import webbrowser
from contextlib import ExitStack
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

import uvicorn
from fastapi.staticfiles import StaticFiles

HOST = "127.0.0.1"
PORT = 17341


class LocalServer(uvicorn.Server):
    managed: bool

    def watch_parent(self) -> None:
        try:
            os.read(0, 1)
        finally:
            self.should_exit = True

    async def startup(self, sockets: list[socket.socket] | None = None) -> None:
        await super().startup(sockets=sockets)
        port = self.servers[0].sockets[0].getsockname()[1]
        if self.managed:
            print(f"READY {port}", flush=True)
            Thread(target=self.watch_parent, daemon=True).start()
        else:
            url = f"http://{HOST}:{port}/"
            print(f"Open {url} in your browser. Press Ctrl+C here to stop.", flush=True)
            Thread(target=webbrowser.open, args=(url,), daemon=True).start()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--managed", action="store_true")
    parser.add_argument("--smoke", action="store_true")
    args = parser.parse_args()
    with ExitStack() as stack:
        if args.smoke:
            root = Path(stack.enter_context(TemporaryDirectory()))
            os.environ["GRAPH_IN_THE_LAB_DATABASE"] = str(root / "smoke.sqlite3")
        from backend.app import app

        static = Path(__file__).with_name("web")
        if not static.is_dir() and not sys.flags.isolated:
            static = Path(__file__).resolve().parents[1] / "apps/web/dist"
        app.mount("/", StaticFiles(directory=static, html=True))
        server = LocalServer(
            uvicorn.Config(
                app,
                host=HOST,
                port=0 if args.smoke else PORT,
                proxy_headers=False,
                access_log=False,
                log_level="warning",
                timeout_graceful_shutdown=5,
            )
        )
        server.managed = args.managed
        server.run()


if __name__ == "__main__":
    main()
