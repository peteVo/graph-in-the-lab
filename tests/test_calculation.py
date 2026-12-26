import time
from threading import Event

import pytest
from fastapi import HTTPException, Request

from backend.calculation import Checkpoint, while_connected


@pytest.mark.anyio
async def test_a_disconnected_client_stops_a_running_calculation() -> None:
    exited = Event()

    async def disconnect() -> dict[str, str]:
        return {"type": "http.disconnect"}

    request = Request({"type": "http"}, receive=disconnect)

    def calculate(check: Checkpoint) -> int:
        try:
            for step in range(500):
                check()
                time.sleep(0.002)
            return step
        finally:
            exited.set()

    with pytest.raises(HTTPException) as raised:
        await while_connected(request, calculate)
    assert raised.value.status_code == 409
    assert exited.is_set()
