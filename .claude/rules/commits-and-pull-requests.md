# Commits and pull requests

- **Commit messages in English**, in the Conventional Commits format (`feat(web): …`,
  `fix(infra): …`, `build: …`).
- **A PR title is a commit message, so it is in English.** The merge is a squash, and the title
  becomes the subject of the commit on `main`: a French title leaves a permanent trace there.
- **A PR body is documentation, so it is in French.**
- `main` is protected: direct push refused, force-push and deletion forbidden, conversations to
  resolve. The author merges their own PR (`gh pr merge --squash --delete-branch`).
- All work happens in a dedicated worktree: see
  [`always-work-in-a-worktree.md`](always-work-in-a-worktree.md).
- A decision that is cross-cutting **and** costly to reverse goes through an ADR before or with the
  code: see [`adr.md`](adr.md).

These rules hold even when the `create-pr` skill is not loaded.

## A PR is reviewed before it is merged

No review comes by itself: CodeRabbit skips this repository, and the `pr-review` routine starts on a
label ([note 0003](../../docs/decisions/0003-revue-automatique-coderabbit.md)).

- **Once the CI is green, ask for the review**: `gh pr edit <number> --add-label claude`. Whoever
  opened the PR, a bot included.
- **Exempt: a PR that changes only prose** (`docs/`, `specs/`, `CLAUDE.md`, `.claude/rules/`, the
  `README.md` files), unless its author wants one.
- **The merge is proposed once the review is dealt with**: each point checked against the code, then
  fixed or answered in the PR. A missing review is not an approval.
- **Nothing after 30 minutes**: the routine can fail silently. Remove the label and put it back, once.
  Still nothing: run `/pr-review` locally, or say in the PR that nobody reviewed it.
- **A push that changes the behaviour after the review** asks for another one, by the same gesture.

## A PR description proves what it claims

- **A ticked box names what made it true**: the CI job, or the command run and its result
  (`yarn check` OK locally, job `terraform` green). An unticked box carries one line saying why.
- **"Verified" says what and where.** A check run once by hand is written "run locally", not
  "covered". Something validated only after the merge (a deployment, a measurement on prod) says so,
  and names what will prove it.
- **What could not be verified is written "non vérifié : X, parce que Y"** — a credential missing,
  a device not at hand, a live provider call outside CI. Never left out.
- **A gate named in the description exists**: cite the workflow job or the script, not a check
  nobody runs.
- **Every link resolves at the head of the branch.** Relative links do not work in a PR body: link
  the file on `main`, or a permalink to the head commit.
- **No figure the next push would make false** (a count of tests, a duration): leave it out, or
  link the run that shows it.
- **The description covers the whole diff**, and is re-read after the last push. It names the twins
  checked and left behind ([`fix-twins.md`](shared/fix-twins.md)) and links the tech-debt entries
  it opens or closes ([`tech-debt.md`](tech-debt.md)), without restating them. An entry it closes
  is gone at the head: link it by a permalink to the last commit that holds it.
