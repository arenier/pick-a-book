---
paths:
  - "apps/**"
  - "libs/**"
  - "tools/**"
---

# Naming — a name states intent at its call site

**Rule.** A name is read where it is used, not where it is declared. It says what the thing is or
does in the words of the domain, so that the call site reads without opening the definition.

## Intent, in the domain's words

- **The domain's word wins below the framework seam.** NestJS, React, Drizzle idioms
  (`Controller`, `Module`, `useX`, `schema`) stay at the edge; inside `domain` and `application`,
  the notion is named as the product names it: `ShelfPhoto`, `ShelfScan`, `DetectedBook`,
  reconciliation, enrichment.
- **One word per concept within a bounded context.** If `scan`, `analysis` and `recognition`
  mean the same thing in a context, pick one and rename the others in the same change
  ([`fix-twins.md`](shared/fix-twins.md)). Two words for one thing make the reader look for a
  difference that does not exist.
- **The word of the spec or the ADR**: when a spec or an ADR names a notion (« non vérifié »,
  « ambigu », the daily cap), the code uses its English translation consistently, and the same one
  everywhere.

## Length and shape

- **As long as its farthest reader needs, never abbreviated.** `photo` in a three-line function,
  `storedShelfPhoto` across a module; never `sp`, `cfg`, `res` outside a two-line scope.
- **A name that needs `And`, or runs past four words, is two things**: split the thing, not the
  name.
- **Acts are verbs, facts are nouns or questions**: `scanStoredShelfPhoto()`, `uploadQuota`,
  `isExpired`, `hasThumbnail`. A use case is an explicit verb
  ([`domain-modeling.md`](backend/domain-modeling.md)).
- **A callback prop asks or reports**: `onRescan` (asks the parent to act), `onOutcomeKnown`
  (reports what happened). Never `handleX` as a prop name.

## Banned suffixes

`Manager`, `Helper`, `Utils`, `Handler`, `Processor`, `Service` (outside a NestJS seam that imposes
it), `Data`, `Info`: they name a bag, not a role. Name the role (`ShelfPhotoStorage`,
`ThumbnailMaker`) — or, if no role comes, the code is not one thing yet.

## Parameters that pick a behaviour

- **A boolean that switches behaviour becomes a literal union or two functions**:
  `render(mode: 'preview' | 'full')`, or `renderPreview()` / `renderFull()`, never
  `render(true)`. At the call site, `true` says nothing.
- **Two parameters of the same type become an options object**: `move({ from, to })`, not
  `move(a, b)`, which the compiler lets you swap.

## Enforced

Review only: no lint knows the domain's words. A naming finding in a PR review is a real finding,
not a nit, when the name lies (says something the code does not do).
