"""Checks for src/knowledge/visuals.json (no LLM calls, free to run).

The agent sends only an id over RPC and the web page renders the entry, so a
broken entry fails silently in the browser. Catch it here instead.
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VISUALS = json.loads((ROOT / "src/knowledge/visuals.json").read_text())["visuals"]
REQUIRED_BY_KIND = {"diagram": "mermaid", "image": "src", "video": "src", "link": "url"}


def test_ids_are_unique_and_rpc_safe():
    ids = [v["id"] for v in VISUALS]
    assert len(ids) == len(set(ids)), "duplicate visual ids"
    for vid in ids:
        assert vid and vid.replace("-", "").isalnum() and vid == vid.lower(), vid


def test_entries_have_what_their_kind_needs():
    for v in VISUALS:
        assert v["kind"] in REQUIRED_BY_KIND, f"{v['id']}: unknown kind {v['kind']}"
        for field in ("title", "when"):
            assert v.get(field), f"{v['id']}: missing {field}"
        if not v.get("draft"):
            need = REQUIRED_BY_KIND[v["kind"]]
            assert v.get(need), f"{v['id']}: a {v['kind']} needs {need!r}"


def test_local_files_exist_and_placeholders_stay_drafts():
    for v in VISUALS:
        src = v.get("src", "")
        if src.startswith("/"):
            assert (ROOT / "web/public" / src.lstrip("/")).is_file(), (
                f"{v['id']}: {src} missing"
            )
        if "placeholder" in src or "placeholder" in v["title"].lower():
            assert v.get("draft"), f"{v['id']}: placeholder content must be a draft"


def test_agent_offers_only_published_visuals():
    import agent

    assert {v["id"] for v in VISUALS if not v.get("draft")} == agent.VISUAL_IDS
    for v in VISUALS:
        if v.get("draft"):
            assert v["id"] not in agent.VISUALS_PROMPT
