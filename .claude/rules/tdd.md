# Systematic TDD

Applies to the whole repo, IaC included.

- **Red, green, refactor.** The failing test first, then the minimal code that makes it pass, then
  refactor. No production code without a test that calls for it.
- **Fixes included**: the regression test is written **before** the fix, and seen failing.
- **IaC too**: infrastructure modules are tested, assertions written first (`terraform test`, see
  [`infra/README.md`](../../infra/README.md)). The CI refuses a module or an environment without a
  test.
- **`domain` and `application` are tested without infra.** Adapters, on the other hand, are tested
  **against the real technology**: the Postgres and the bucket emulator of `docker compose` (see
  `CLAUDE.md` § Commandes), the real `pg_dump`/`pg_restore`/`psql` for `tools/db-backup`.
- **Recognition adapters**: tests on **recorded responses**. Non-regression on real photos is a
  separate, manual test (`yarn bench`, outside CI).

The rules specific to test files are in [`tests.md`](tests.md).
