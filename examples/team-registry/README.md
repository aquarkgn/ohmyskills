# Team Private Skills Registry Example

Zero-backend template for distributing internal AI rules and skills using OhMySkills
(`~/.ohmyskills/sources.json` + `~/.ohmyskills/skills.lock.json`).

## Recommended Repository Layout

```text
ai-rules/
├── .cursorrules
└── skills/
    ├── api-conventions/
    │   └── SKILL.md
    └── release-checklist/
        └── SKILL.md
```

## Security Contract

- Never put plaintext tokens or SSH private keys inside `sources.json`.
- Store only the environment variable name in `auth_env` (e.g. `"GITLAB_TOKEN"`).
- All remote syncs run `security::scan_skill_security` before writing to `~/Skills/catalog/` (recorded in `~/.ohmyskills/skills.lock.json`) and fail closed on `error` findings unless `--allow-unsafe` is explicitly passed.

## Quick Commands

```bash
export GITLAB_TOKEN="<your-readonly-deploy-token>"
ohmyskills source add team-core-rules \
  --kind git_repo \
  --location https://gitlab.example.com/platform/ai-rules.git \
  --ref main \
  --subdir skills \
  --auth-env GITLAB_TOKEN
ohmyskills source sync team-core-rules --dry-run
ohmyskills source sync team-core-rules
ohmyskills source status --json
ohmyskills doctor
```
