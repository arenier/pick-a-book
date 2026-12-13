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
- A structural decision goes through an ADR before or with the code: see [`adr.md`](adr.md).

These rules hold even when the `create-pr` skill is not loaded.
