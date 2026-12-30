# `Text` — `TextVariant` reference

Source: [`components/Text.tsx`](../components/Text.tsx)

`variant` is the only prop that sets a font size. It is translated by
`getVariantClasses()` into a single Tailwind arbitrary-value class of the form
`text-[clamp(min, Xvw, max)]`, plus (for some variants) a weight, a family or an
opacity class. Nothing else about the box — padding, margin, line-height — is set
by the variant.

```tsx
<Text variant="header-2" color="primary" content="Account settings" />
```

---

## 1. The raw scale

Every variant is a fluid `clamp()` tuned to a **1440 px design width**: the
preferred `vw` value equals the max size exactly at 1440 px
(`60 / 1440 = 4.167 %`, `48 / 1440 = 3.333 %`, and so on).

| Variant | CSS font-size | Min px | Preferred | Max px | Weight | Other |
|---|---|---|---|---|---|---|
| `display-4` | `clamp(30px, 4.167vw, 60px)` | 30 | 4.167 vw | 60 | 700 | — |
| `display-3` | `clamp(24px, 3.333vw, 48px)` | 24 | 3.333 vw | 48 | 700 | — |
| `display-2` | `clamp(20px, 2.5vw, 36px)` | 20 | 2.5 vw | 36 | 700 | — |
| `display-1` | `clamp(18px, 2.083vw, 30px)` | 18 | 2.083 vw | 30 | 700 | — |
| `header-2` | `clamp(16px, 1.667vw, 24px)` | 16 | 1.667 vw | 24 | 600 | — |
| `header-1` | `clamp(14px, 1.389vw, 20px)` | 14 | 1.389 vw | 20 | 600 | — |
| `subheader-3` | `clamp(13px, 1.25vw, 18px)` | 13 | 1.25 vw | 18 | 500 | — |
| `subheader-2` | `clamp(12px, 1.111vw, 16px)` | 12 | 1.111 vw | 16 | 500 | — |
| `subheader-1` | `clamp(11px, 0.972vw, 14px)` | 11 | 0.972 vw | 14 | 500 | — |
| `body-3` | `clamp(13px, 1.25vw, 18px)` | 13 | 1.25 vw | 18 | inherit | — |
| `body-2` | `clamp(12px, 1.111vw, 16px)` | 12 | 1.111 vw | 16 | inherit | — |
| `body-1` | `clamp(11px, 0.972vw, 14px)` | 11 | 0.972 vw | 14 | inherit | — |
| `body-short` | `clamp(11px, 0.972vw, 14px)` | 11 | 0.972 vw | 14 | inherit | identical to `body-1` |
| `caption-2` | `clamp(10px, 0.833vw, 12px)` | 10 | 0.833 vw | 12 | inherit | — |
| `caption-1` | `clamp(10px, 0.833vw, 12px)` | 10 | 0.833 vw | 12 | inherit | `opacity: .75` |
| `code-3` / `code-inline-3` | `clamp(13px, 1.25vw, 18px)` | 13 | 1.25 vw | 18 | inherit | `font-mono` |
| `code-2` / `code-inline-2` | `clamp(12px, 1.111vw, 16px)` | 12 | 1.111 vw | 16 | inherit | `font-mono` |
| `code-1` / `code-inline-1` | `clamp(11px, 0.972vw, 14px)` | 11 | 0.972 vw | 14 | inherit | `font-mono` |
| *(no `variant`)* | *none emitted* | — | — | — | inherit | inherits `--font-size-base` |
| *(unknown value)* | `clamp(12px, 1.111vw, 16px)` | 12 | 1.111 vw | 16 | inherit | `default:` branch |

### Size groups

Only **ten** distinct sizes exist behind 21 variant names:

| Size ramp | Variants sharing it |
|---|---|
| 30 → 60 | `display-4` |
| 24 → 48 | `display-3` |
| 20 → 36 | `display-2` |
| 18 → 30 | `display-1` |
| 16 → 24 | `header-2` |
| 14 → 20 | `header-1` |
| 13 → 18 | `subheader-3`, `body-3`, `code-3`, `code-inline-3` |
| 12 → 16 | `subheader-2`, `body-2`, `code-2`, `code-inline-2`, *fallback* |
| 11 → 14 | `subheader-1`, `body-1`, `body-short`, `code-1`, `code-inline-1` |
| 10 → 12 | `caption-2`, `caption-1` |

`code-N` and `code-inline-N` are **byte-for-byte the same class string** — the
component does not render code and inline-code differently.

---

## 2. Rendered pixels per viewport width

Computed font-size = `max(min, min(max, vw% × viewportWidth))`. Values in px,
rounded to 1 dp.

| Variant | 360 | 768 | 1024 | 1280 | 1366 | 1440 | 1920+ |
|---|---|---|---|---|---|---|---|
| `display-4` | 30.0 | 32.0 | 42.7 | 53.3 | 56.9 | **60.0** | 60.0 |
| `display-3` | 24.0 | 25.6 | 34.1 | 42.7 | 45.5 | **48.0** | 48.0 |
| `display-2` | 20.0 | 20.0 | 25.6 | 32.0 | 34.1 | **36.0** | 36.0 |
| `display-1` | 18.0 | 18.0 | 21.3 | 26.7 | 28.5 | **30.0** | 30.0 |
| `header-2` | 16.0 | 16.0 | 17.1 | 21.3 | 22.8 | **24.0** | 24.0 |
| `header-1` | 14.0 | 14.0 | 14.2 | 17.8 | 19.0 | **20.0** | 20.0 |
| `subheader-3` / `body-3` / `code-3` | 13.0 | 13.0 | 13.0 | 16.0 | 17.1 | **18.0** | 18.0 |
| `subheader-2` / `body-2` / `code-2` | 12.0 | 12.0 | 12.0 | 14.2 | 15.2 | **16.0** | 16.0 |
| `subheader-1` / `body-1` / `body-short` / `code-1` | 11.0 | 11.0 | 11.0 | 12.4 | 13.3 | **14.0** | 14.0 |
| `caption-2` / `caption-1` | 10.0 | 10.0 | 10.0 | 10.7 | 11.4 | **12.0** | 12.0 |

### Where each variant stops being fluid

| Variant | Pinned to **min** below | Pinned to **max** at / above |
|---|---|---|
| `display-4` | 720 px | 1440 px |
| `display-3` | 720 px | 1440 px |
| `display-2` | 800 px | 1440 px |
| `display-1` | 864 px | 1440 px |
| `header-2` | 960 px | 1440 px |
| `header-1` | 1008 px | 1440 px |
| 13→18 group | 1040 px | 1440 px |
| 12→16 group | 1080 px | 1440 px |
| 11→14 group | 1132 px | 1440 px |
| 10→12 group | 1200 px | 1440 px |

Practical consequence: on any viewport **≥ 1440 px every variant is frozen at its
max**, and the whole scale is effectively static. Between ~1024 px and 1440 px the
small variants (`caption`, `body-1`) are still pinned at their minimum while the
`display-*` variants are already scaling — the ramp compresses on mid-size screens.

---

## 3. Vertical space occupied

The variant sets **font-size only**. Line-height comes from Tailwind preflight
(`html { line-height: 1.5 }` in Tailwind 3.4.3), inherited by the `Text` root
`<div>`, so:

**occupied height per line = font-size × 1.5**

| Variant | Height @ min size | Height @ max size (≥1440 px) |
|---|---|---|
| `display-4` | 45.0 px | 90.0 px |
| `display-3` | 36.0 px | 72.0 px |
| `display-2` | 30.0 px | 54.0 px |
| `display-1` | 27.0 px | 45.0 px |
| `header-2` | 24.0 px | 36.0 px |
| `header-1` | 21.0 px | 30.0 px |
| 13→18 group | 19.5 px | 27.0 px |
| 12→16 group | 18.0 px | 24.0 px |
| 11→14 group | 16.5 px | 21.0 px |
| 10→12 group | 15.0 px | 18.0 px |

Two things change this:

1. **`fillContainer` (default `true`)** adds `w-full h-full`, so the rendered box
   takes the parent's height, not the text's. The numbers above are the *line box*,
   which is what the parent must be able to give. Pass `fillContainer={false}` for
   the box to shrink to the line.
2. **Icon modes** (`iconDisplay` = `Start with Icon` / `End with Icon`) wrap the
   content in `inline-flex … leading-none`, so inside that wrapper line-height is
   `1`, and the row height becomes `max(fontSize, iconSize)` — `iconSize` defaults
   to **16 px**, which is taller than every variant ≤ `header-1` at narrow widths.

Horizontal size is content-driven; `overflow-hidden` is always applied, and the
root is `w-full` unless `fillContainer={false}`.

---

## 4. Gotchas that affect the computed size

- **No `variant` prop → no size class.** `getVariantClasses()` returns `""`, so the
  element falls through to the global rule in `app/globals.css`:
  `* { font-size: var(--font-size-base); }`. `--font-size-base` is
  `clamp(5px, 0.675vw, 18px)` in the stylesheet, and is overwritten at runtime by
  `app/utils/setUpKey.tsx` with the tenant's configured ramp, defaulting to
  `clamp(13px, 0.9vw, 18px)`. So an unvariant'd `Text` is tenant-configurable while
  a variant'd one is not.
- **Element children do not inherit the variant.** The same universal rule gives
  *every* descendant element `font-size: var(--font-size-base)`. Plain text children
  are fine, but `<Text variant="header-2"><span>Hi</span></Text>` renders the span at
  the base size, not 24 px. The component works around this internally with inline
  `style={{ fontSize: 'inherit' }}` on its own wrappers; your own child elements need
  the same.
- **`font-mono` on the `code-*` variants has no effect.** `globals.css` applies
  `* { font-family: var(--font-body) !important; }`, which beats Tailwind's
  non-important `.font-mono`. Code variants currently differ from body variants in
  size only.
- **The variant name never reaches the DOM** — only the generated `text-[clamp(…)]`
  class does. Selectors in `globals.css` such as `[class*="display-"]` and
  `.g-text[class*="header"]` therefore do not match this component.
- **Arbitrary classes must be statically discoverable.** All 10 class strings are
  literals in `Text.tsx`, so Tailwind's scanner picks them up. Building a variant
  class dynamically elsewhere would not be compiled.
- **`${fillContainer}` is interpolated into `className`**, so the root carries a
  literal `true` / `false` class. Harmless today (no such class exists) but it is
  a stray class name in the markup.
