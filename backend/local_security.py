"""Browser boundary for the single-user, same-origin loopback service."""

import re

from starlette.datastructures import Headers, MutableHeaders
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

_LOCAL_HOST = re.compile(r"(?:127\.0\.0\.1|localhost|\[::1\])(?::[0-9]{1,5})?")


def trusted(scope: Scope) -> bool:
    headers = Headers(scope=scope)
    if any(
        len(headers.getlist(key)) > 1
        for key in ("host", "origin", "sec-fetch-site", "referer")
    ):
        return False
    host = headers.get("host", "").lower()
    client = scope.get("client")
    peer = client[0] if client else ""
    if peer not in ("127.0.0.1", "::1") or not _LOCAL_HOST.fullmatch(host):
        return False
    origin = f"http://{host}"
    if headers.get("origin", origin) != origin:
        return False
    if not headers.get("referer", origin + "/").startswith(origin + "/"):
        return False
    return headers.get("sec-fetch-site", "none") in ("same-origin", "none")


class LocalSecurity:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def secure(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                if headers.get("content-type", "").startswith("text/html"):
                    headers["Content-Security-Policy"] = (
                        "default-src 'self'; connect-src 'self'; "
                        "style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
                        "frame-ancestors 'none'; base-uri 'none'; "
                        "object-src 'none'; form-action 'self'"
                    )
                headers["Cache-Control"] = "no-store"
                headers["X-Content-Type-Options"] = "nosniff"
                headers["Cross-Origin-Resource-Policy"] = "same-origin"
                headers["Referrer-Policy"] = "no-referrer"
                headers["X-Frame-Options"] = "DENY"
            await send(message)

        if not trusted(scope):
            await JSONResponse({"detail": "Local requests only."}, 403)(
                scope, receive, secure
            )
            return
        await self.app(scope, receive, secure)
