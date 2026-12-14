---
paths:
  - "apps/**"
  - "libs/**"
  - "tools/**"
---

# Dates — an instant or a day, never both

**Rule.** Every date in the code is one of two things, and the code never confuses them:

| Kind | What it is | Stored as | Example |
|---|---|---|---|
| **Instant** | a point on the timeline | `timestamptz`, ISO 8601 with offset on the wire | `createdAt`, `finishedAt`, an attempt's lease |
| **Day** | a calendar day in the product's time zone | computed from an instant and `Europe/Paris`, or `YYYY-MM-DD` | the day a daily cap counts over |

The product's day is Paris's: « tomorrow » is read at the user's midnight, not at UTC's (the daily
caps of spec 002).

## Computing a day

- **The day of an instant is computed in one place per layer**: in SQL, by the adapter
  (`date_trunc('day', now() at time zone $tz) at time zone $tz`, see
  `libs/recognition/infrastructure/src/lib/persistence/drizzle/upload-quota.ts`); in a double, by
  `Intl.DateTimeFormat` with the time zone.
- **The time zone travels as a policy** from the composition root (`timeZone: 'Europe/Paris'` in
  `UploadQuotaPolicy`, `ScanAttemptPolicy`), typed as the literal: it is never hard-coded in an
  adapter or a query.
- **Never read the day of an instant with** `toISOString().slice(0, 10)`, `getDate()`,
  `getDay()` or SQL `::date`: all three give the UTC day, or the server's, and drift at midnight.

## Reading the clock

- **`domain` and `application` never read the clock**: no `new Date()` without argument, no
  `Date.now()`. The instant is received from the caller, or stamped by the database (`now()`), or
  by the adapter that writes it. `eslint.config.mjs` fails `yarn lint` on either in those layers;
  `new Date(value)` to parse stays allowed.
- **A double that needs "now" takes it as a constructor parameter** (`() => Date`, default
  `() => new Date()`), so that a spec can set the instant
  (`InMemoryShelfScanRepository`).
- **A spec never asserts against the real clock** ([`tests.md`](tests.md)): it sets the instant,
  then asserts.

## On the wire and on screen

- An instant crosses the API as an ISO 8601 string with its offset (`createdAt` of the history
  DTOs, written by `toISOString()` in `to-shelf-scan-dto.ts`, hence the `Z`), and is parsed once, at the border
  (`model/history-entry.ts`). The slice's guard (`isDateText`) only checks that the string parses:
  a value without offset would pass and be read in the browser's time zone, so the API never sends
  one.
- The web formats an instant through the catalogue's `datetime` formatter
  (`"{{date, datetime(dateStyle: medium; timeStyle: short)}}"`), which follows the reader's
  language; it never formats by hand nor rebuilds a day by string slicing.

## Enforced

The clock ban in `domain` and `application` is in `eslint.config.mjs`. To check it is alive: add
`const now = new Date();` in `libs/recognition/domain` and see `yarn lint` fail. The rest is review.
