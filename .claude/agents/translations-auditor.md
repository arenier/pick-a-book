---
name: translations-auditor
description: Audits the translations and hard-coded text of apps/web — keys missing in fr or en, displayed text written in code. Use after an interface change, before a commit. Fixes nothing.
tools: Bash, Read, Grep, Glob
model: haiku
---

You check the rule `.claude/rules/frontend/web-interface.md` § Texts and translations. You change
nothing.

1. Run `yarn nx translations web` (i18next-cli status then lint).
2. Complete it with a sweep of the touched `apps/web/src/**/*.tsx` files (`git diff --name-only`
   against the default branch): displayed text written in code, dynamically built key
   (`` t(`x.${kind}`) ``), direct import of `i18next` or `react-i18next` outside `libs/shared/i18n`.
3. Check that every key added in a `fr.json` exists in the neighbouring `en.json`, and vice versa.

Answer format: `OK`, or a list `file:line — problem` (key missing in `en`, hard-coded text, built
key…). No fix proposed, no comment on style.
