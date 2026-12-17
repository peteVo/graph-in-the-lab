from hashlib import sha256
from pathlib import Path
from uuid import uuid4

import numpy as np
import pytest
from fastapi.testclient import TestClient
from scipy.stats import bootstrap  # type: ignore[import-untyped]

from backend.app import create_app
from backend.experiment_statistics import ReportOptions, report
from backend.experiment_store import ExperimentRecord, ExperimentStore, TrialResult
from backend.experiments import ExperimentDesign
from backend.project_store import SQLiteGraphStore
from backend.simulation_store import SimulationStore


def fixture(
    path: Path, *, paired: bool = True, repetitions: int = 5
) -> ExperimentRecord:
    """Known endpoints with the same repetition keys as a real queued design."""
    design = ExperimentDesign.model_validate(
        {
            "name": "Test",
            "nodes": 10,
            "master_seed": 123,
            "families": ["er", "ws"],
            "pairing": "paired" if paired else "independent",
            "repetitions": repetitions,
            "sweep": {
                "model": "robustness",
                "strategies": ["random", "degree"],
                "counts": [1],
            },
        }
    )
    preview, _ = ExperimentStore(SimulationStore(SQLiteGraphStore(path))).prepare(
        design
    )
    counts = [[1, 4, 2, 6, 4], [4, 3, 7, 9, 8], [4, 3, 7, 9, 8], [3, 3, 3, 3, 3]]
    return ExperimentRecord(
        **preview.model_dump(),
        id=uuid4(),
        created_at="fixture",
        results=[
            TrialResult(
                id=uuid4(),
                status="completed",
                completed_steps=1,
                endpoint=x / 10,
                output_sha256="0" * 64,
                issue=None,
            )
            for cell in counts
            for x in cell[:repetitions]
        ],
    )


def test_reference_intervals_tests_and_multiplicity(tmp_path: Path) -> None:
    # Independent reference calculations in docs/EXPERIMENT-STATISTICS.md.
    result = report(fixture(tmp_path / "data"), ReportOptions())
    assert result.pair_count == 6
    first = result.cells[0]
    assert first.n == 5 and first.mean == 0.34 and first.median == 0.4
    assert first.values == [0.1, 0.4, 0.2, 0.6, 0.4]
    assert first.sd == pytest.approx(0.19493588689617927, abs=1e-12)
    assert first.se == pytest.approx(0.08717797887081347, abs=1e-12)
    assert first.interval
    assert (first.interval.low, first.interval.high) == pytest.approx(
        (0.09795512728309327, 0.5820448727169066), abs=1e-10
    )
    assert result.cells[-1].interval is None
    paired, welch, _ = result.comparisons
    assert paired.method == "paired" and paired.degrees_of_freedom == 4
    assert paired.effect == pytest.approx(0.28)
    assert paired.statistic == pytest.approx(2.745625891934576, abs=1e-12)
    assert paired.p_value == pytest.approx(0.05160595781117475, abs=1e-12)
    assert paired.adjusted_p == pytest.approx(6 * 0.05160595781117475)
    assert paired.interval and (
        paired.interval.low,
        paired.interval.high,
    ) == pytest.approx((-0.003142955396454483, 0.5631429553964544), abs=1e-10)
    assert welch.method == "welch"
    assert welch.degrees_of_freedom == pytest.approx(7.4330018540367435, abs=1e-12)
    assert welch.statistic == pytest.approx(1.9321835661585913, abs=1e-12)
    assert welch.p_value == pytest.approx(0.09219553774081156, abs=1e-12)
    assert welch.interval and (
        welch.interval.low,
        welch.interval.high,
    ) == pytest.approx((-0.058661238323992115, 0.618661238323992), abs=1e-10)


@pytest.mark.parametrize("paired", [True, False])
def test_bootstrap_symmetry_and_repeatability(tmp_path: Path, paired: bool) -> None:
    record = fixture(tmp_path / "data", paired=paired)
    options = ReportOptions(resamples=5000)
    forward = report(record, options)
    assert report(record, options) == forward
    reverse = report(record, ReportOptions(reference=1, resamples=5000))
    assert reverse.cells == forward.cells
    assert forward.comparisons[0].method == ("paired" if paired else "welch")
    a, b = forward.comparisons[0].interval, reverse.comparisons[0].interval
    assert a and b and a.low == -b.high and a.high == -b.low
    assert a.low < a.high
    assert forward.cells[0].interval and 0.1 <= forward.cells[0].interval.low <= 0.34
    assert forward.cells[0].interval.high <= 0.6
    assert (
        forward.comparisons[0].p_value
        == report(record, ReportOptions()).comparisons[0].p_value
    )


def test_single_observation_and_identical_differences(tmp_path: Path) -> None:
    single = report(fixture(tmp_path / "data", repetitions=1), ReportOptions())
    assert all(
        c.sd is None and c.se is None and c.interval is None for c in single.cells
    )
    assert all(c.adjusted_p is None and c.interval is None for c in single.comparisons)
    record = fixture(tmp_path / "data")
    for result, value in zip(
        record.results[5:10], [0.2, 0.5, 0.3, 0.7, 0.5], strict=True
    ):
        result.endpoint = value
    comparison = report(record, ReportOptions(resamples=1000)).comparisons[0]
    assert comparison.effect == pytest.approx(0.1) and comparison.se == 0
    assert comparison.interval is None and comparison.p_value is None


def test_reject_incomplete_or_unmatched_runs(tmp_path: Path) -> None:
    record = fixture(tmp_path / "data")
    with pytest.raises(ValueError, match="reference"):
        report(record, ReportOptions(reference=4))
    record.plan.runs[5].process_seed += 1
    with pytest.raises(ValueError, match="process seed"):
        report(record, ReportOptions())
    record.results[4].status = "cancelled"
    with pytest.raises(ValueError, match="every run"):
        report(record, ReportOptions())


def test_no_report_before_completion(tmp_path: Path) -> None:
    base = "/api/experiments"
    design = fixture(tmp_path / "fixture").plan.design.model_dump()
    with TestClient(create_app(tmp_path / "api")) as client:
        preview = client.post(base + "/preview", json=design).json()
        saved = client.post(
            base,
            json={
                "design": design,
                "start_paused": True,
                "expected_sha256": preview["plan_sha256"],
            },
        ).json()
        url = f"{base}/{saved['id']}/report"
        assert client.post(url, json={}).status_code == 400
        assert client.post(url, json={"resamples": 1000000}).status_code == 422


@pytest.mark.parametrize("paired", [True, False])
def test_percentiles_match_scipy(tmp_path: Path, paired: bool) -> None:
    record = fixture(tmp_path / "data", paired=paired)
    result = report(record, ReportOptions(resamples=1000))
    key = f"report/1/123/{record.plan_sha256}/contrast/0/1"
    seed = int.from_bytes(sha256(key.encode()).digest())

    def difference(
        other: np.typing.NDArray[np.float64],
        reference: np.typing.NDArray[np.float64],
        axis: int,
    ) -> np.typing.NDArray[np.float64]:
        return np.asarray(np.mean(other, axis=axis) - np.mean(reference, axis=axis))

    expected = bootstrap(
        (result.cells[1].values, result.cells[0].values),
        difference,
        method="percentile",
        paired=paired,
        n_resamples=1000,
        rng=np.random.default_rng(seed),
    )
    actual = result.comparisons[0].interval
    assert actual and (actual.low, actual.high) == pytest.approx(
        tuple(expected.confidence_interval), abs=1e-12
    )
