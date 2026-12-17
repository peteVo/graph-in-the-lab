"""One observation per completed repetition. See docs/EXPERIMENT-STATISTICS.md."""

from dataclasses import dataclass
from hashlib import sha256
from math import comb, sqrt
from statistics import median, stdev, variance
from typing import Literal

import numpy as np
from pydantic import Field
from scipy.special import stdtr, stdtrit  # type: ignore[import-untyped]

from backend.experiment_store import ExperimentRecord
from backend.experiments import Cell
from backend.graph import GraphModel

REPORT_VERSION = "1"


class ReportOptions(GraphModel):
    reference: int = Field(default=0, ge=0, le=31)
    resamples: Literal[0, 1000, 5000] = 0


class Interval(GraphModel):
    low: float
    high: float


class CellSummary(GraphModel):
    cell: Cell
    values: list[float]
    n: int
    mean: float
    median: float
    sd: float | None
    se: float | None
    interval: Interval | None


class Comparison(GraphModel):
    index: int
    method: Literal["paired", "welch"]
    effect: float
    se: float | None
    interval: Interval | None
    degrees_of_freedom: float | None
    statistic: float | None
    p_value: float | None
    adjusted_p: float | None


class ExperimentReport(GraphModel):
    version: str
    plan_sha256: str
    options: ReportOptions
    cells: list[CellSummary]
    comparisons: list[Comparison]
    pair_count: int
    seed: int


@dataclass(frozen=True)
class Sample:
    cell: Cell
    counts: list[int]
    keys: list[tuple[int, str, int]]


def _samples(record: ExperimentRecord) -> list[Sample]:
    plan = record.plan
    groups: dict[str, Sample] = {}
    for run, result in zip(plan.runs, record.results, strict=True):
        if result.status != "completed" or result.endpoint is None:
            raise ValueError("Comparisons require every run to complete.")
        sample = groups.setdefault(run.cell.model_dump_json(), Sample(run.cell, [], []))
        if run.repetition != len(sample.counts) + 1:
            raise ValueError("Unexpected repetition order.")
        count = round(result.endpoint * plan.design.nodes)
        if (
            not 0 <= count <= plan.design.nodes
            or count / plan.design.nodes != result.endpoint
        ):
            raise ValueError("The endpoint is not a valid fraction of the network.")
        sample.counts.append(count)
        sample.keys.append(
            (run.repetition, run.manifest.graph_sha256, run.process_seed)
        )
    if any(len(s.counts) != plan.design.repetitions for s in groups.values()):
        raise ValueError("Missing repetitions.")
    return list(groups.values())


@dataclass(frozen=True)
class Intervals:
    nodes: int
    resamples: int
    stream: str

    def estimate(
        self,
        estimate: float,
        se: float | None,
        df: float | None,
        label: str,
        values: list[int],
        baseline: list[int] | None = None,
    ) -> Interval | None:
        if not se or not df:
            return None
        if not self.resamples:
            width = float(stdtrit(df, 0.975)) * se
            return Interval(low=estimate - width, high=estimate + width)
        digest = sha256(f"{self.stream}/{label}".encode()).digest()
        rng = np.random.Generator(np.random.PCG64(int.from_bytes(digest)))
        draws = rng.choice(values, size=(self.resamples, len(values))).mean(axis=1)
        if baseline is not None:
            draws -= rng.choice(baseline, size=(self.resamples, len(baseline))).mean(
                axis=1
            )
        low, high = np.quantile(draws / self.nodes, [0.025, 0.975], method="linear")
        return Interval(low=float(low), high=float(high))


def _summary(sample: Sample, index: int, intervals: Intervals) -> CellSummary:
    counts = sample.counts
    n = len(counts)
    sd = stdev(counts) / intervals.nodes if n >= 2 else None
    se = sd / sqrt(n) if sd is not None else None
    estimate = sum(counts) / (n * intervals.nodes)
    return CellSummary(
        cell=sample.cell,
        n=n,
        values=[c / intervals.nodes for c in counts],
        mean=estimate,
        median=median(counts) / intervals.nodes,
        sd=sd,
        se=se,
        interval=intervals.estimate(estimate, se, n - 1, f"cell/{index}", counts),
    )


def _compare(
    reference: Sample,
    other: Sample,
    index: int,
    paired: bool,
    intervals: Intervals,
    reference_index: int,
    pairs: int,
) -> Comparison:
    a, b = reference.counts, other.counts
    if paired and reference.keys != other.keys:
        raise ValueError("Matched repetitions must share a graph and process seed.")
    values = [y - x for x, y in zip(a, b, strict=True)] if paired else b
    effect = (sum(b) * len(a) - sum(a) * len(b)) / (len(a) * len(b) * intervals.nodes)
    se = df = t = p = None
    if min(len(a), len(b)) >= 2:
        if paired:
            se = stdev(values) / sqrt(len(values)) / intervals.nodes
            if se:
                df = float(len(values) - 1)
        else:
            va, vb = variance(a) / len(a), variance(b) / len(b)
            se = sqrt(va + vb) / intervals.nodes
            if se:
                df = (va + vb) ** 2 / (va**2 / (len(a) - 1) + vb**2 / (len(b) - 1))
        if se and df:
            t = effect / se
            p = 2 * float(stdtr(df, -abs(t)))
    # Keep paired and independent bootstrap results symmetric when swapping
    # the reference, including the random draws assigned to each cell.
    reverse = reference_index > index and intervals.resamples > 0
    left, right = sorted((reference_index, index))
    interval = intervals.estimate(
        effect,
        se,
        df,
        f"contrast/{left}/{right}",
        ([-v for v in values] if paired else a) if reverse else values,
        None if paired else (b if reverse else a),
    )
    if interval and reverse:
        interval = Interval(low=-interval.high, high=-interval.low)
    return Comparison(
        index=index,
        method="paired" if paired else "welch",
        effect=effect,
        se=se,
        interval=interval,
        degrees_of_freedom=df,
        statistic=t,
        p_value=p,
        adjusted_p=None if p is None else min(1.0, p * pairs),
    )


def report(record: ExperimentRecord, options: ReportOptions) -> ExperimentReport:
    samples = _samples(record)
    if options.reference >= len(samples):
        raise ValueError("Choose a reference cell from this experiment.")
    design = record.plan.design
    baseline = samples[options.reference]
    stream = f"report/{REPORT_VERSION}/{design.master_seed}/{record.plan_sha256}"
    intervals = Intervals(design.nodes, options.resamples, stream)
    pairs = comb(len(samples), 2)
    return ExperimentReport(
        version=REPORT_VERSION,
        plan_sha256=record.plan_sha256,
        seed=design.master_seed,
        options=options,
        pair_count=pairs,
        cells=[_summary(s, i, intervals) for i, s in enumerate(samples)],
        comparisons=[
            _compare(
                baseline,
                s,
                i,
                design.pairing == "paired" and baseline.cell.family == s.cell.family,
                intervals,
                options.reference,
                pairs,
            )
            for i, s in enumerate(samples)
            if i != options.reference
        ],
    )
