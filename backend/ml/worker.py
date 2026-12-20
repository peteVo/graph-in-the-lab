"""Isolate optional native libraries and random state from the API."""

import subprocess
import sys
from hashlib import sha256
from threading import Lock, Thread, Timer
from uuid import uuid4

from backend.ml.jobs import JobRequest, TrainingJob, reports
from backend.ml.training_types import Epoch
from backend.project_store import SQLiteGraphStore, StorageError


class Busy(RuntimeError):
    pass


class TrainingWorker:
    def __init__(self, store: SQLiteGraphStore | None):
        self.store = store
        self._lock = Lock()
        self._current: TrainingJob | None = None
        self._process: subprocess.Popen[bytes] | None = None
        self._thread: Thread | None = None
        self._stopping = False

    def _save(self, job: TrainingJob) -> None:
        if self.store:
            payload = job.model_dump_json()
            digest = sha256(payload.encode()).hexdigest()
            with self.store._transaction(write=True) as db:
                db.execute(
                    "INSERT OR REPLACE INTO latest_training VALUES (1, ?, ?)",
                    (payload, digest),
                )

    def current(self) -> TrainingJob | None:
        with self._lock:
            if self._current is not None or not self.store:
                return self._current
            with self.store._transaction() as db:
                row = db.execute(
                    "SELECT payload,digest FROM latest_training"
                ).fetchone()
            if row:
                if sha256(row["payload"].encode()).hexdigest() != row["digest"]:
                    raise StorageError(
                        "Saved training report failed its integrity check."
                    )
                try:
                    self._current = TrainingJob.model_validate_json(row["payload"])
                except ValueError as error:
                    raise StorageError("Invalid training report.") from error
            return self._current

    def start(self, spec: JobRequest) -> TrainingJob:
        with self._lock:
            if self._stopping or self._process is not None:
                raise Busy(
                    "Training is already active. Wait for it to finish or cancel it."
                )
            job = TrainingJob(id=str(uuid4()), request=spec, status="running")
            process = subprocess.Popen(
                [
                    sys.executable,
                    *(["-I", "-B"] if sys.flags.isolated else []),
                    "-X",
                    "utf8",
                    "-m",
                    "backend.ml.runner",
                    spec.model_dump_json(),
                ],
                stdin=subprocess.DEVNULL,
                stdout=subprocess.PIPE,
            )
            self._current = job
            self._process = process
            self._thread = Thread(
                target=self._read, args=(job, process), name="training"
            )
            self._thread.start()
            return job

    def cancel(self, job_id: str, *, timeout: bool = False) -> TrainingJob:
        with self._lock:
            job = self._current
            if job is None or job.id != job_id:
                raise Busy("The active training run changed. Refresh its status.")
            if job.status == "running" and self._process is not None:
                self._process.kill()
                self._process.wait()
                self._process = None
                job = job.model_copy(
                    update={
                        "status": "failed" if timeout else "cancelled",
                        "issue": "Training exceeded two minutes." if timeout else None,
                    }
                )
                self._current = job
            return job

    def _timeout(self, job_id: str) -> None:
        try:
            self.cancel(job_id, timeout=True)
        except Busy:
            pass

    def _read(self, job: TrainingJob, process: subprocess.Popen[bytes]) -> None:
        timer = Timer(120, self._timeout, args=(job.id,))
        timer.start()
        report = None
        issue = "Training failed. Check the optional ML environment."
        try:
            assert process.stdout is not None
            with process.stdout as stream:
                while line := stream.readline(2_000_000):
                    kind, _, payload = line.partition(b" ")
                    if kind == b"epoch":
                        job = job.model_copy(
                            update={"latest": Epoch.model_validate_json(payload)}
                        )
                        with self._lock:
                            if self._process is process:
                                self._current = job
                    elif kind == b"result":
                        report = reports.validate_json(payload)
                    elif kind == b"error":
                        issue = payload.decode().strip()
            if process.wait() != 0:
                report = None
        except ValueError, OSError:
            report = None
        finally:
            timer.cancel()
            if process.poll() is None:
                process.kill()
                process.wait()
            with self._lock:
                if self._process is process:
                    self._process = None
                    if report is not None:
                        completed = job.model_copy(
                            update={"status": "completed", "report": report}
                        )
                        try:
                            self._save(completed)
                            self._current = completed
                        except StorageError:
                            self._current = completed.model_copy(
                                update={"issue": "Unsaved. Download the report now."}
                            )
                    else:
                        self._current = job.model_copy(
                            update={"status": "failed", "issue": issue}
                        )

    def stop(self) -> None:
        with self._lock:
            self._stopping = True
            job = self._current
        if job:
            self.cancel(job.id)
        if self._thread:
            self._thread.join()
