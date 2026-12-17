from dataclasses import dataclass
from http.client import HTTPException, HTTPSConnection
from threading import Lock
from time import monotonic, sleep
from urllib.parse import urlencode

from backend.biology.models import RateLimit, Source, SourceError

HOSTS = {
    "string": "version-12-5.string-db.org",
    "biogrid": "webservice.thebiogrid.org",
    "uniprot": "rest.uniprot.org",
    "reactome": "reactome.org",
}
LIMIT = 2 * 1024 * 1024


@dataclass(frozen=True)
class Reply:
    body: bytes
    release: str = ""


class Transport:
    """Fixed destinations, no redirects and no logging of request URLs."""

    def __init__(self) -> None:
        self.locks = {key: Lock() for key in HOSTS}
        self.ready = dict.fromkeys(HOSTS, 0.0)

    def get(self, source: Source, path: str, params: dict[str, str]) -> Reply:
        if not self.locks[source].acquire(blocking=False):
            raise RateLimit("This source is busy. Try again shortly.")
        try:
            delay = self.ready[source] - monotonic()
            if delay > 1.1:
                raise RateLimit(
                    f"Source rate limit. Retry in {int(delay) + 1} seconds."
                )
            if delay > 0:
                sleep(delay)
            self.ready[source] = monotonic() + 1.05
            connection = HTTPSConnection(HOSTS[source], timeout=10)
            try:
                target = path + ("?" + urlencode(params) if params else "")
                connection.request(
                    "GET",
                    target,
                    headers={
                        "User-Agent": "graph-in-the-lab/1.0",
                        "Accept": "application/json, text/plain",
                    },
                )
                response = connection.getresponse()
                if response.status in (429, 503):
                    retry = response.getheader("Retry-After", "60")
                    seconds = (
                        min(3600, int(retry))
                        if retry.isdecimal() and len(retry) < 8
                        else 60
                    )
                    self.ready[source] = monotonic() + max(1, seconds)
                    raise RateLimit("Source rate limit or outage. Please retry later.")
                if response.status == 404:
                    raise SourceError("No matching public records for this species.")
                if response.status != 200:
                    raise SourceError(
                        f"The source returned HTTP {response.status}. "
                        "Check the identifiers and provider settings."
                    )
                body = response.read(LIMIT + 1)
                if len(body) > LIMIT:
                    raise SourceError("The response exceeds 2 MiB. Narrow the query.")
                return Reply(body, response.getheader("X-UniProt-Release", ""))
            except OSError, HTTPException:
                raise SourceError(
                    "The source is unavailable. Try the offline example."
                ) from None
            finally:
                connection.close()
        finally:
            self.locks[source].release()
