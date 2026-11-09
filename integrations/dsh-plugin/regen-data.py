#!/usr/bin/env python3
"""Regenerate stage1/data.js from the OhMySkills stores (~/.ohmyskills).

Reads registry.json / analytics.json / history.json and emits a compact,
token-compressed snapshot that lib/client.js reads as
window.__OHMYSKILLS_DATA__. Run `ohmyskills scan` first when skills changed.
"""
import json
import os
import subprocess
import sys
from datetime import datetime

HOME = os.path.expanduser("~")
STORE = os.path.join(HOME, ".ohmyskills")
LIMIT_SESSIONS = 400
PROMPTS_PER_SKILL = 3


def load(name):
    path = os.path.join(STORE, name)
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def main():
    reg = load("registry.json")
    ana = load("analytics.json")
    his = load("history.json")

    history = {k: v.get("count", 0) for k, v in his.get("records", {}).items()}
    skills = {}
    domains = {}
    for name, s in sorted(reg["skills"].items()):
        dn = s.get("domain_name", "")
        domain = s.get("domain", "")
        domains[domain] = dn
        skills[name] = {
            "n": s["name"],
            "d": domain,
            "s": s.get("description", ""),
            "t": s.get("triggers", []) or [],
            "p": [
                {"t": x.get("title", ""), "q": x.get("prompt", ""), "c": x.get("scenario", "")}
                for x in (s.get("prompts") or [])[:PROMPTS_PER_SKILL]
            ],
            "h": history.get(name, 0),
            "_dn": dn,
        }

    sessions = []
    for grp in ana.get("sessions_tree", []):
        for m in grp.get("messages", []):
            text = (m.get("user_prompt") or "").strip()
            if not text:
                continue
            matched = (m.get("matched_skill") or "").strip()
            sessions.append(
                {
                    "e": grp.get("editor", ""),
                    "sid": grp.get("session_id", "")[:8],
                    "ts": m.get("timestamp", 0),
                    "q": text[:220],
                    "m": matched if matched in reg["skills"] else "",
                }
            )
    sessions.sort(key=lambda x: x["ts"], reverse=True)
    sessions = sessions[:LIMIT_SESSIONS]

    editor = {}
    for stats in ana.get("editor_stats", {}).values():
        for name, count in (stats.get("skill_distribution") or {}).items():
            editor[name] = editor.get(name, 0) + count

    # Token table keeps repeated domain / editor / skill names out of every record.
    toks = {}

    def tok(value):
        if not value:
            return ""
        if value not in toks:
            toks[value] = len(toks)
        return toks[value]

    for s in skills.values():
        s["dn"] = tok(s.pop("_dn"))
    for s in sessions:
        s["e"] = tok(s["e"])
        if s["m"]:
            s["m"] = tok(s["m"])
    for name in list(editor):
        tok(name)

    payload = {
        "generated_at": str(int(datetime.now().timestamp())),
        "total_skills": reg.get("total", len(skills)),
        "tok": list(toks.keys()),
        "skills": list(skills.values()),
        "sessions": sessions,
        "editor": {str(tok(k)): v for k, v in editor.items()},
    }
    js = "window.__OHMYSKILLS_DATA__=" + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n"
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "stage1", "data.js")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8") as fh:
        fh.write(js)
    gz = len(subprocess.run(["gzip", "-c"], input=js.encode(), capture_output=True).stdout)
    print(f"wrote {out}: {len(skills)} skills, {len(sessions)} sessions, {len(js)/1024:.1f} KB raw, {gz/1024:.1f} KB gzip")
    return 0


if __name__ == "__main__":
    sys.exit(main())
