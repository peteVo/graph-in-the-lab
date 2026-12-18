"""Private subprocess entry point. Exchange only validated JSON records."""

import sys

from backend.ml.tensors import MLUnavailable
from backend.ml.training import train
from backend.ml.training_types import Epoch, TrainingRequest


def progress(row: Epoch) -> None:
    print("epoch", row.model_dump_json(), flush=True)


if __name__ == "__main__":
    try:
        result = train(TrainingRequest.model_validate_json(sys.argv[1]), progress)
        print("result", result.model_dump_json(), flush=True)
    except MLUnavailable as error:
        print("error", str(error), flush=True)
