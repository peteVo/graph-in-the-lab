"""Private subprocess entry point. Exchange only validated JSON records."""

import sys

from backend.ml.jobs import JobResult, requests
from backend.ml.links import fit_links
from backend.ml.pooled import fit_graphs
from backend.ml.tensors import MLUnavailable
from backend.ml.training import train
from backend.ml.training_types import Epoch, TrainingRequest


def progress(row: Epoch) -> None:
    print("epoch", row.model_dump_json(), flush=True)


if __name__ == "__main__":
    try:
        spec = requests.validate_json(sys.argv[1])
        result: JobResult
        if isinstance(spec, TrainingRequest):
            result = train(spec, progress)
        elif spec.model == "autoencoder":
            result = fit_links(spec, progress)
        else:
            result = fit_graphs(spec, progress)
        print("result", result.model_dump_json(), flush=True)
    except MLUnavailable as error:
        print("error", str(error), flush=True)
