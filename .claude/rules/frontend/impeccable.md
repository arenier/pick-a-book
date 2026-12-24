---
paths:
  - "apps/web/**"
  - "libs/shared/ui/**"
  - "specs/**"
---

# Designing a screen with impeccable

Why: [note 0004](../../../docs/decisions/0004-impeccable-dans-le-flux-de-conception.md).

**Rule.** A feature that changes a screen of `apps/web` is shaped with `/impeccable shape` before
its plan, and the screen goes through `/impeccable audit` before its PR. The repo's
rules win over the skill's reflexes.

## When

| Step | Command | Leaves behind |
|---|---|---|
| After `/speckit-specify`, before `/speckit-plan` | `/impeccable shape <surface>` | The confirmed brief, saved as `specs/NNN-*/design-brief.md`; the « Design Brief » line of `.specify/templates/plan-template.md` makes the plan read it |
| `/speckit-implement`, a task that draws a screen | `/impeccable` with the task's request | The screen's code, tests first |
| Before the PR, after the `/simplify` that ends `/speckit-implement`, on the changed UI | `/impeccable audit <surface>` — it also runs the skill's bundled detector | Findings fixed in the PR, or a written exception |
| On request | `critique`, `polish`, `clarify`, `harden`, `adapt`, `layout`, `typeset` | A pass on one named screen |

- **The plan reads the brief, new or existing.** `setup-plan.sh` copies the template only when
  `plan.md` is absent: on every replanning of a screen, re-read `design-brief.md` and rewrite the
  plan's « Design Brief » line from it — add the line when missing, refresh it when present —
  before anything else. The generated `speckit-plan`
  skill is not edited — a Spec Kit update would overwrite it.
- **Target `apps/web`** (or a file under it), so that the skill reads `apps/web/PRODUCT.md` and
  `apps/web/DESIGN.md`.
- **No `shape` for a new screen without `apps/web/PRODUCT.md`**: run `/impeccable init` first, and
  commit `PRODUCT.md` with the spec. A touch-up of an existing screen may rely on the code and
  note 0002 until then.
- A screen-free change (an API port, a model, a catalogue key alone) skips impeccable.
- The plugin is declared in `.claude/settings.json`, pinned by `ref`: accept its install when
  Claude Code offers it. A version bump changes that `ref` in a PR.

## The repo wins

A recommendation that contradicts a rule is dropped, or the rule changes first in a separate PR:

- components in `libs/shared/ui`, Radix there only ([`design-system.md`](design-system.md));
- no hard-coded text, French typography ([`i18n.md`](i18n.md)) — `clarify` edits the catalogues,
  `fr.json` and `en.json` together;
- tokens, never a raw value; 44 px targets; colour never alone; `motion-reduce`;
- nothing loaded from a CDN, fonts included;
- a test written and seen red before the code ([`tdd.md`](../tdd.md)), contract spec first for a
  copied component.

## Design context

- **Note 0002 decides the tokens, typography and dark mode; `DESIGN.md` describes them.** A token
  changes in note 0002 and in the `libs/shared/ui` stylesheet, then `/impeccable document`
  refreshes `DESIGN.md` and its sidecar in the same PR ([`fix-twins.md`](../shared/fix-twins.md)).
- `PRODUCT.md` and `DESIGN.md` are written in French ([`language.md`](../language.md)), and never
  overwritten without the author's go.

## Detector exceptions

- A false positive is silenced by `/impeccable hooks ignore-value <rule> <value> --reason "<who:
  evidence>"`, in the versioned `.impeccable/config.json`, and named in the PR like a lint
  suppression.
- `ignore-file` and `ignore-rule` need the author's go. Never an exception to get past a real
  finding.
- The plugin's per-edit hook is on by default; the versioned `.impeccable/config.json` turns it off
  (`hook.enabled: false`). Turning it back on goes through a PR that revises note 0004.
- Never edit `.impeccable/config.json` by hand: go through `/impeccable hooks`.
