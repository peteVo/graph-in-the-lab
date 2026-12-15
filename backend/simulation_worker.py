import logging
from hashlib import sha256
from platform import python_version
from threading import Event, Thread
from time import monotonic

import networkx as nx

from backend.project_models import graph_digest
from backend.project_store import StorageError
from backend.simulation import (
    ENGINE_VERSION,
    RNG_VERSION,
    build_simulation,
)
from backend.simulation_store import Claim, SimulationStore
from backend.simulation_types import SimulationError

logger = logging.getLogger(__name__)
CHECKPOINT_FRAMES = 16
CHECKPOINT_SECONDS = 0.05


class SimulationWorker:
    """One local worker. SQLite arbitrates claims across application instances."""

    def __init__(self, store: SimulationStore) -> None:
        self.store = store
        self._stop = Event()
        self._ready = Event()
        self._thread = Thread(target=self._loop, name="simulation-worker")

    def start(self) -> None:
        self._thread.start()

    def wake(self) -> None:
        self._ready.set()

    def stop(self) -> None:
        self._stop.set()
        self.wake()
        self._thread.join()

    def _loop(self) -> None:
        while not self._stop.is_set():
            self._ready.clear()
            try:
                claim = self.store.claim()
                if claim is not None:
                    self._execute(claim)
                    continue
            except StorageError:
                # A failed write leaves a recoverable checkpoint and expiring lease.
                logger.warning("Simulation storage unavailable. Retrying.")
            if not self._stop.is_set():
                self._ready.wait(2)

    def _execute(self, claim: Claim) -> None:
        manifest = claim.manifest
        try:
            if (
                manifest.engine_version != ENGINE_VERSION
                or manifest.rng_version != RNG_VERSION
                or manifest.python_version != python_version()
                or (
                    manifest.settings.process.model == "robustness"
                    and manifest.networkx_version != nx.__version__
                )
            ):
                raise SimulationError(
                    "Runtime changed. Replay existing frames or start a new run."
                )
            parameters = manifest.settings.model_dump_json().encode()
            if sha256(parameters).hexdigest() != manifest.parameters_sha256:
                raise SimulationError("The simulation parameters changed.")
            if graph_digest(claim.graph) != manifest.graph_sha256:
                raise SimulationError(
                    "The simulation graph failed its integrity check."
                )
            engine = build_simulation(claim.graph, manifest.settings)
            frame = claim.frame
            while not self._stop.is_set():
                # Bound work between checks for a revoked claim. Each transaction
                # persists all intervening frames, including a partial final batch.
                deadline = monotonic() + CHECKPOINT_SECONDS
                batch = []
                for _ in range(CHECKPOINT_FRAMES):
                    updated = engine.advance(frame)
                    if updated is None:
                        raise SimulationError("Unexpected terminal checkpoint.")
                    batch.append(updated)
                    frame = updated
                    if engine.complete(frame) or monotonic() >= deadline:
                        break
                complete = engine.complete(frame)
                if not self.store.append(claim, batch, complete=complete) or complete:
                    return
            self.store.release(claim)
        except SimulationError as error:
            self.store.release(claim, issue=str(error))
        except StorageError:
            raise
        except Exception:
            # Isolate a broken model without exposing graph data in errors or logs.
            logger.error("Simulation %s failed", claim.id)
            self.store.release(claim, issue="The simulation could not advance.")
