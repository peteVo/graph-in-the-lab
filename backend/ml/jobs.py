"""Shared classifier, reconstruction and pooling job contracts."""

from typing import Literal

from pydantic import TypeAdapter

from backend.graph import GraphModel
from backend.ml.task_types import TaskReport, TaskRequest
from backend.ml.training_types import Epoch, TrainingReport, TrainingRequest

type JobRequest = TrainingRequest | TaskRequest
type JobResult = TrainingReport | TaskReport

requests = TypeAdapter(JobRequest)
reports = TypeAdapter(JobResult)


class TrainingJob(GraphModel):
    id: str
    request: JobRequest
    status: Literal["running", "completed", "cancelled", "failed"]
    latest: Epoch | None = None
    issue: str | None = None
    report: JobResult | None = None
