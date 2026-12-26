"""Cooperative cancellation for short, read-only workbench calculations."""

import asyncio
from collections.abc import Callable
from threading import Event

from fastapi import HTTPException, Request

type Checkpoint = Callable[[], None]


def uninterrupted() -> None:
    """Default for direct Python callers without an HTTP client."""


class CalculationCancelled(Exception):
    pass


async def while_connected[T](request: Request, work: Callable[[Checkpoint], T]) -> T:
    """Signal the worker when the request goes away, including task cancellation."""
    stopped = Event()

    def checkpoint() -> None:
        if stopped.is_set():
            raise CalculationCancelled

    task = asyncio.create_task(asyncio.to_thread(work, checkpoint))
    try:
        while not task.done():
            await asyncio.wait({task}, timeout=0.05)
            if not task.done() and await request.is_disconnected():
                stopped.set()
                break
        return await task
    except CalculationCancelled as error:
        raise HTTPException(409, "Calculation cancelled.") from error
    finally:
        stopped.set()
        if not task.done():
            task.cancel()
