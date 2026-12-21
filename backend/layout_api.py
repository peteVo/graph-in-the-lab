import subprocess
import sys
from threading import Lock
from time import perf_counter
from typing import cast
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException, Request, Response

from backend.graph_api import APIError
from backend.layouts import (
    LayoutLimitError,
    LayoutPreviewRequest,
    LayoutPreviewResponse,
    check_limits,
)

router = APIRouter(prefix="/api/layouts", tags=["layouts"])
MAX_LAYOUT_BYTES = 16 * 1024 * 1024
TIMEOUT_SECONDS = 15
if sys.platform == "win32":
    LAYOUT_FLAGS = subprocess.BELOW_NORMAL_PRIORITY_CLASS
else:
    LAYOUT_FLAGS = 0


class LayoutWorker:
    """One local child at a time. Only its request thread owns pipe I/O and cleanup."""

    def __init__(self) -> None:
        self.lock = Lock()
        self.process: subprocess.Popen[bytes] | None = None
        self.job: UUID | None = None
        self.cancelled = False

    def cancel(self, job: UUID) -> bool:
        with self.lock:
            if self.job != job or self.process is None:
                return False
            self.cancelled = True
            self.process.kill()
            return True

    def run(self, job: UUID, spec: LayoutPreviewRequest) -> LayoutPreviewResponse:
        with self.lock:
            if self.process is not None:
                raise HTTPException(
                    409, "Another layout is running. Try again shortly."
                )
            process = subprocess.Popen(
                [
                    sys.executable,
                    *(["-I", "-B"] if sys.flags.isolated else []),
                    "-X",
                    "utf8",
                    "-m",
                    "backend.layout_runner",
                ],
                creationflags=LAYOUT_FLAGS,
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
            )
            self.process = process
            self.job = job
            self.cancelled = False
        try:
            with process:
                try:
                    output, _ = process.communicate(
                        spec.model_dump_json().encode(), timeout=TIMEOUT_SECONDS
                    )
                except subprocess.TimeoutExpired as error:
                    process.kill()
                    process.communicate()
                    raise HTTPException(504, "Layout timed out.") from error
        finally:
            with self.lock:
                cancelled = self.cancelled
                self.process = None
                self.job = None
        if cancelled:
            raise HTTPException(409, "Layout cancelled.")
        if process.returncode:
            raise HTTPException(500, "Layout failed. Try a smaller graph.")
        return LayoutPreviewResponse.model_validate_json(output)


def worker(request: Request) -> LayoutWorker:
    return cast(LayoutWorker, request.app.state.layouts)


@router.post(
    "/preview",
    operation_id="previewLayout",
    max_body_size=MAX_LAYOUT_BYTES,
    responses={
        400: {"model": APIError, "description": "Layout capacity exceeded"},
        409: {"model": APIError, "description": "Busy or cancelled"},
        504: {"model": APIError, "description": "Layout timed out"},
    },
)
def layout_preview(
    request: Request,
    response: Response,
    spec: LayoutPreviewRequest,
    job: UUID | None = None,
) -> LayoutPreviewResponse:
    try:
        check_limits(spec.method, len(spec.graph.nodes), len(spec.graph.edges))
    except LayoutLimitError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    start = perf_counter()
    result = worker(request).run(job or uuid4(), spec)
    # Includes launching the isolated worker, both pipes and result validation.
    response.headers["Server-Timing"] = (
        f"worker;dur={(perf_counter() - start) * 1000:.2f}"
    )
    return result


@router.delete("/preview/{job}", operation_id="cancelLayout")
def cancel_layout(request: Request, job: UUID) -> bool:
    return worker(request).cancel(job)
