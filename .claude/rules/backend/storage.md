---
paths:
  - "libs/*/domain/**"
  - "libs/*/application/**"
  - "libs/*/infrastructure/**"
  - "apps/api/**"
  - "tools/**"
---

# The bucket — behind a port, written once, purged by name

**Rule.** Photos and assets live in the bucket ([ADR 0004](../../../docs/adr/0004-hebergement-cloud-run.md),
[ADR 0006](../../../docs/adr/0006-persistance-postgres-neon.md)), and only an adapter touches it.
`domain` and `application` see a port that stores and retrieves under a key.

## The port

- **Only the adapter imports `@google-cloud/storage`** for the photo bucket
  (`gcs-shelf-photo-storage.adapter.ts`). A context never builds a client, a URL or a `File`. The
  other imports are the backup job's own bucket (`tools/db-backup/src/lib/snapshot-bucket.ts`) and
  the test helpers that prepare the emulator (`test-bucket.ts`, `test-services.ts`).
- **The port stores under the key it is handed and never builds one.** The layout of the bucket
  (`{ownerId}/shelf_photo/{id}`, `{ownerId}/shelf_photo_thumbnail/{id}`) is a decision of the use case
  that stores, written in one place per kind of object. A new kind of object gets its own prefix,
  and the table of `libs/recognition/infrastructure/README.md` gets its line.
- **The storage is not trusted to say what an object is**: the media type comes back from the
  record that stored it, not from the bucket's metadata nor from an extension.
- **The key carries the owner.** Reading an object goes through the record that names it, never
  through a key a request supplied.

## Writing

- **An object is written once**: the adapter writes with `ifGenerationMatch: 0`, so a second write
  under the same key fails instead of replacing. A key is never reused.
- **An upload is received by the API, bounded before it is buffered**: multer's `fileSize` limit
  on the interceptor, then the domain's own limits (empty file, size, media type) in the value
  object ([`controllers.md`](controllers.md)). The value object refuses a media type outside its
  closed list, but it checks the declared type, not the bytes
  ([`docs/tech-debt/type-de-photo-declare-non-verifie.md`](../../../docs/tech-debt/type-de-photo-declare-non-verifie.md)).
- **A daily cap is checked before writing to the bucket** ([`CLAUDE.md`](../../../CLAUDE.md),
  spec 002): a refused upload leaves nothing.

## Deleting

- **A purge of photos names the keys it deletes**, read from the records it settles; it never
  sweeps a prefix or lists the bucket to guess. An object referenced by a row is kept.
- **The one exception is the orphan object** — a photo, or a photo and its thumbnail — that an
  upload leaves without a row when a later write fails
  ([`docs/tech-debt/photo-orpheline-apres-vignette.md`](../../../docs/tech-debt/photo-orpheline-apres-vignette.md)):
  no record names it. Its clean-up comes with that entry — listing both prefixes, deleting only
  what no row references **and** what is older than any upload can last (an upload in progress
  writes its objects before its row), tested against the emulator with an upload interleaved.
- The backup job lists its own snapshots for retention, by design (`tools/db-backup/README.md`).
- No purge exists yet: the first one comes with its spec, its test against the bucket emulator, and
  the tech-debt entry it closes.

## Credentials and tests

- **The client uses the ambient identity** (`new Storage()`, the Cloud Run service account), never a
  key file or a static credential. Locally and in CI, the emulator is designated by
  `BUCKET_EMULATOR_HOST` ([`adapters.md`](adapters.md)).
- **The adapter is tested against the bucket emulator of `docker compose`**, never a double. The
  in-memory storage of `apps/api/src/recognition/testing/` serves the HTTP specs, not the adapter's.
