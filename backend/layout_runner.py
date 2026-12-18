"""Single layout per child. Exchange only validated JSON over standard pipes."""

import sys

from backend.layouts import LayoutPreviewRequest, preview_layout


def main() -> None:
    request = LayoutPreviewRequest.model_validate_json(sys.stdin.buffer.read())
    sys.stdout.buffer.write(preview_layout(request).model_dump_json().encode())


if __name__ == "__main__":
    main()
