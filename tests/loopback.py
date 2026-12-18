"""Exercise the same local-only request policy in process as in production."""

from fastapi import FastAPI
from fastapi.testclient import TestClient as StarletteClient


class TestClient(StarletteClient):
    __test__ = False

    def __init__(self, app: FastAPI) -> None:
        super().__init__(app, base_url="http://127.0.0.1", client=("127.0.0.1", 50000))
