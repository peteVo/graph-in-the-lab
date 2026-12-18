"""Check tracked text for common credential formats without printing matches."""

import re
import subprocess
from pathlib import Path

PATTERNS = [
    rb"-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----",
    rb"\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{80,})\b",
    rb"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b",
    rb"\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}",
    rb"\bxox[baprs]-[A-Za-z0-9-]{20,}",
]
SECRET = re.compile(b"|".join(PATTERNS))


def main() -> None:
    paths = subprocess.check_output(["git", "ls-files", "-z"]).split(b"\0")
    failures = []
    for name in paths:
        if not name:
            continue
        path = Path(name.decode())
        if path.is_symlink() or not path.is_file():
            continue
        if SECRET.search(path.read_bytes()):
            failures.append(str(path))
    if failures:
        raise SystemExit("Check possible credentials in " + ", ".join(failures))
    print("No common credential patterns in tracked files.")


if __name__ == "__main__":
    main()
