"""Check repository guide links without contacting third-party sites."""

import re
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]


def test_local_guide_links() -> None:
    guides = [
        *ROOT.glob("*.md"),
        *(ROOT / "docs").rglob("*.md"),
        *(ROOT / "backend").rglob("*.md"),
    ]
    broken = []
    for guide in guides:
        content = guide.read_text(encoding="utf-8")
        for link in re.findall(r"\]\(([^)]+)\)", content):
            url = urlsplit(link)
            if url.scheme or url.netloc:
                continue
            target = (guide.parent / unquote(url.path)).resolve() if url.path else guide
            if not target.is_relative_to(ROOT) or not target.exists():
                broken.append((guide.name, link))
            elif url.fragment:
                headings = re.findall(
                    r"^#{1,6} (.+)$", target.read_text(encoding="utf-8"), re.MULTILINE
                )
                anchors = {
                    re.sub(r"[^\w -]", "", h.lower()).replace(" ", "-")
                    for h in headings
                }
                if unquote(url.fragment) not in anchors:
                    broken.append((guide.name, link))
    assert not broken
