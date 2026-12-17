"""Headless result figures, serialized because Matplotlib shares global state."""

from io import BytesIO
from threading import Lock
from typing import Literal

from backend.experiment_statistics import ExperimentReport
from backend.experiments import Cell

_lock = Lock()
FigureFormat = Literal["png", "svg", "pdf"]
FAMILIES = {"er": "Erdős–Rényi", "ba": "Barabási–Albert", "ws": "Watts–Strogatz"}


def _label(cell: Cell) -> str:
    strategy = cell.strategy.replace("_", " ").capitalize()
    level = (
        f"{cell.count} removed"
        if cell.probability is None
        else (f"{cell.count} vaccinated, p = {cell.probability:g}")
    )
    return f"{FAMILIES[cell.family]}   /   {strategy}   /   {level}"


def figure(data: ExperimentReport, kind: FigureFormat) -> bytes:
    with _lock:
        from matplotlib import rc_context
        from matplotlib.figure import Figure

        with rc_context(
            {
                "font.family": "DejaVu Sans",
                "font.size": 9,
                "svg.fonttype": "none",
                "pdf.fonttype": 42,
                "text.usetex": False,
                "svg.hashsalt": data.plan_sha256,
            }
        ):
            cells = data.cells
            size = len(cells)
            height = max(3.0, 1.8 + size * (0.25 + 0.102 * cells[0].n))
            spacing = 0.102 * size / (height - 1.8)
            fig = Figure(figsize=(12, height), facecolor="white")
            ax = fig.add_axes((0.42, 0.84 / height, 0.55, 1 - 1.8 / height))
            title = (
                "Largest component / original nodes"
                if cells[0].cell.probability is None
                else "Fraction ever infectious · synthetic classroom SIR"
            )
            method = (
                f"percentile bootstrap, {data.options.resamples:,} draws"
                if data.options.resamples
                else "Student’s t"
            )
            fig.text(
                0.03, 1 - 0.37 / height, title, size=15, weight="bold", color="#143c3c"
            )
            fig.text(
                0.03,
                1 - 0.66 / height,
                f"Circles show repetitions (n = {cells[0].n} per cell).  "
                f"Diamonds show means.  Lines show estimable 95% intervals ({method}).",
            )
            ax.set_ylim(size - 0.5, -0.5)
            ax.set_axisbelow(True)
            ax.grid(axis="x", color="#d6e0e0", linewidth=0.6)
            ax.spines[:].set_visible(False)
            ax.tick_params(length=0, pad=7)
            ax.set_yticks(
                range(size),
                [f"{i + 1}.  {_label(c.cell)}" for i, c in enumerate(cells)],
            )
            for i, c in enumerate(cells):
                if i % 2 == 0:
                    ax.axhspan(i - 0.5, i + 0.5, color="#f1f5f4", zorder=-1)
                center = i - c.n * spacing / 2
                if c.interval:
                    ax.plot(
                        [c.interval.low, c.interval.high],
                        [center, center],
                        color="#183e44",
                        linewidth=1.5,
                        solid_capstyle="round",
                    )
                ax.scatter(
                    c.values,
                    [center + spacing * (j + 1) for j in range(c.n)],
                    facecolors="none",
                    edgecolors="#117467",
                    s=26,
                    linewidths=0.9,
                    zorder=3,
                )
                ax.scatter(
                    [c.mean],
                    [center],
                    marker="D",
                    s=29,
                    color="#ad451b",
                    edgecolors="white",
                    linewidths=0.6,
                    zorder=4,
                )
            ax.autoscale(enable=True, axis="x")
            left, right = ax.get_xlim()
            ax.set_xlim(min(-0.02, left), max(1.02, right))
            fig.text(
                0.03,
                0.18 / height,
                f"graph-in-the-lab    /    Seed {data.seed}    /    "
                f"Plan SHA-256 {data.plan_sha256}",
                size=8,
                color="#3c5454",
            )
            out = BytesIO()
            fig.savefig(
                out,
                format=kind,
                dpi=300,
                metadata={"Title": title},
                bbox_inches="tight",
                pad_inches=0.2,
            )
            fig.clear()
            return out.getvalue()
