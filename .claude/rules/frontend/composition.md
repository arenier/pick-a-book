---
paths:
  - "apps/web/**"
  - "libs/shared/ui/**"
---

# Composition over configuration

**Rule.** A component does one thing and is assembled with others through `children` and slots,
rather than configured through a growing list of props.

- **Few props, ideally fewer than five.** When props grow, the component is doing too much: split
  it. A prop that only switches which half of the component renders is the sign of two components.
- **Children or slots over configuration props**: `<Alert><AlertTitle>…</AlertTitle></Alert>`,
  an `icon={<CameraIcon />}` slot, never `icon="camera"` or `title` + `description` + `variant` +
  `action` on one component.
- **Parts of a compound component are flat named exports** (`Alert`, `AlertTitle`,
  `AlertDescription`), never `Alert.Title = …`, `Object.assign` or a namespace: a flat export is
  tree-shaken, typed and found by search.
- **A prop belongs to the part that renders what it describes.** The orphan test: if a part owns no
  prop and renders nothing of its own, it is a part too many.
- **A behaviour is a boolean-free choice**: `variant: 'default' | 'destructive'`, not
  `isDestructive` ([`naming.md`](../naming.md)).
- **Layers compose downward only**: `libs/shared/ui` knows no slice; a slice's `ui/` composes
  `libs/shared/ui` and its own components; the shell composes the slices' screens
  ([`slices.md`](slices.md)).
- **State lives with the component that needs it, or in a hook of the slice** (`use-history.ts`,
  `use-rescan.ts`) that returns a state union — not spread across props and effects of several
  components.
