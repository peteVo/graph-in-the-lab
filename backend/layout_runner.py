"""Single layout per child. Exchange only validated JSON over standard pipes."""

import os
import sys
from contextlib import suppress

from backend.layouts import LayoutPreviewRequest, preview_layout


def main() -> None:
    # Yield CPU to the interactive client under contention. Windows sets
    # the priority class at process creation in layout_api.
    if sys.platform == "linux":
        with suppress(OSError):
            os.nice(5)
    request = LayoutPreviewRequest.model_validate_json(sys.stdin.buffer.read())
    sys.stdout.buffer.write(preview_layout(request).model_dump_json().encode())


if __name__ == "__main__":
    main()
