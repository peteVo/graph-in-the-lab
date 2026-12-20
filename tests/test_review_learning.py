"""Independent analytical fixtures for the bounded M34 learning review."""

from math import atanh, erfc, isclose, sqrt
from statistics import fmean, pstdev

import numpy as np
import pytest

from backend.ml.baselines import evaluate
from backend.ml.causal import CausalRequest, simulate
from backend.ml.datasets import DatasetRequest, prepare
from backend.ml.discovery import test_independence as partial_correlation_test
from backend.ml.graph_tasks import Ranking, ranking
from backend.ml.navigation import transition


def test_training_only_scaling_and_inductive_links() -> None:
    data = prepare(DatasetRequest(dataset="iris", protocol="inductive", seed=7))
    train = {i for i, part in enumerate(data.split) if part == "train"}
    assert len(train) == 89
    columns = list(zip(*(data.data.rows[i].features for i in train), strict=True))
    assert data.mean == pytest.approx([fmean(c) for c in columns], abs=1e-12)
    assert data.scale == pytest.approx([pstdev(c) for c in columns], abs=1e-12)
    assert all(a in train or b in train for a, b in data.pairs)
    indices, edges = data.training_graph()
    assert set(indices) == train
    assert all(a in train and b in train for a, b in edges)


def test_classification_metrics_against_hand_calculation() -> None:
    # Actual rows and predicted columns: each class has TP=1, FP=1, FN=1.
    result = evaluate(["a", "a", "b", "b"], ["a", "b", "a", "b"], ["a", "b"])
    assert result.confusion == [[1, 1], [1, 1]]
    assert result.count == 4
    assert isclose(result.accuracy, 2 / 4, rel_tol=0, abs_tol=1e-12)
    assert isclose(result.macro_f1, 0.5, rel_tol=0, abs_tol=1e-12)


@pytest.mark.parametrize(
    ("positive", "negative", "expected_auc", "expected_ap"),
    [
        ([3.0, 1.0], [2.0, 0.0], 3 / 4, 5 / 6),
        ([2.0, 1.0], [2.0, 0.0], 5 / 8, 7 / 12),
        ([1.0, 1.0], [1.0, 1.0], 1 / 2, 1 / 2),
    ],
)
def test_link_ranking_against_pairwise_and_threshold_calculation(
    positive: list[float],
    negative: list[float],
    expected_auc: float,
    expected_ap: float,
) -> None:
    # Reference values are computed from the documented pairwise and grouped
    # threshold definitions; the production ranking function is called only
    # for the observed result, never for the expected values.
    observed: Ranking = ranking(positive, negative)
    assert isclose(observed.auc, expected_auc, rel_tol=0, abs_tol=1e-12)
    assert isclose(observed.average_precision, expected_ap, rel_tol=0, abs_tol=1e-12)


def test_linear_scm_intervention_against_substitution() -> None:
    request = CausalRequest.model_validate(
        {
            "count": 3,
            "arrows": [
                {"source": "A", "target": "B", "coefficient": 2.0},
                {"source": "B", "target": "C", "coefficient": -0.5},
            ],
            "left": "A",
            "right": "C",
            "given": [],
            "intervene": "A",
            "value": 3.0,
            "samples": 100,
            "seed": 19,
            "alpha": 0.01,
        }
    )
    noise = np.array([[1.0, -2.0, 4.0], [-1.0, 3.0, 0.5]])
    # Direct equation substitution: B=2A+eB and C=-0.5B+eC.
    np.testing.assert_array_equal(
        simulate(request, noise, False),
        [[1.0, 0.0, 4.0], [-1.0, 1.0, 0.0]],
    )
    np.testing.assert_array_equal(
        simulate(request, noise, True),
        [[3.0, 4.0, 2.0], [3.0, 9.0, -4.0]],
    )


def test_gaussian_partial_correlation_against_closed_form() -> None:
    # For conditioning on z, r_xy.z=(r_xy-r_xz*r_yz)/sqrt((1-r_xz²)(1-r_yz²)).
    corr = np.array([[1.0, 0.6, 0.5], [0.6, 1.0, 0.2], [0.5, 0.2, 1.0]])
    expected_r = (0.6 - 0.5 * 0.2) / sqrt((1 - 0.5**2) * (1 - 0.2**2))
    expected_p = erfc(abs(atanh(expected_r)) * sqrt(100 - 1 - 3) / sqrt(2))
    observed_r, observed_p = partial_correlation_test(corr, [0, 1, 2], 100)
    assert observed_r == pytest.approx(expected_r, abs=1e-12)
    assert observed_p == pytest.approx(expected_p, abs=1e-12)


def test_navigation_transition_boundary_against_rule() -> None:
    # Only the Bridge -> Goal action is stochastic; all other edges cost -1.
    assert transition("Bridge", "Goal", 0.4, 0.399999) == ("Start", -4)
    assert transition("Bridge", "Goal", 0.4, 0.4) == ("Goal", 9)
    assert transition("A", "C", 1.0, 0.0) == ("C", -1)
