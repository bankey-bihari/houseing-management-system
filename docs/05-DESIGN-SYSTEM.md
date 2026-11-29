# Design System — Colors, Typography, Spacing, Component Tokens

**Purpose:** The concrete token values behind the "one design system" claim in [`03-FRONTEND-ARCHITECTURE.md`](03-FRONTEND-ARCHITECTURE.md) §2. Every module page, in either shell, pulls color/type/spacing from this file's tokens only — never a raw hex code or an arbitrary Tailwind color utility — so all 15 modules stay visually consistent by construction, not by convention that has to be remembered.

**Brand direction (this doc):** a modern **blue → green gradient** as the primary brand identity, **Inter** as the typeface, built on **shadcn/ui**'s token model (doc 03 §2.2).

**Sources reconciled:**
- `docs/03-FRONTEND-ARCHITECTURE.md` §2.1–2.3 — the token/primitive/component-library structure this doc fills in with real values
- `docs/02-INFORMATION-ARCHITECTURE.md` — the F/C/A/V permission legend the badge tokens must stay legible against
- `docs/04-MOCK-DATA-STRATEGY.md` — financial figures (payments, dues, refunds) that drive the numeric-typography rule in §2.4

---

## 1. Brand: Blue → Green Gradient

### 1.1 Palette
Two ramps, not one — blue carries authority/trust (matches a government housing authority's tone), green signals active progress and positive/completed action (create, confirm, paid, approved) — a legible, familiar pairing for a transactional government portal. Both ramps exist in full (50 → 950, the standard 11-step scale) so components can pick a tint or shade, not just the brand endpoint — a subtle info banner uses 50, a hover state on a flat button uses 700, etc.

| Step | Blue (`--primary-*`) | Green (`--secondary-*`) |
|---|---|---|
| 50 | `hsl(214 100% 97%)` | `hsl(138 76% 97%)` |
| 100 | `hsl(214 95% 93%)` | `hsl(141 84% 93%)` |
| 200 | `hsl(213 96% 86%)` | `hsl(141 81% 83%)` |
| 300 | `hsl(212 96% 78%)` | `hsl(142 77% 73%)` |
| 400 | `hsl(215 94% 69%)` | `hsl(142 74% 59%)` |
| 500 | `hsl(217 91% 60%)` | `hsl(142 71% 45%)` |
| 600 | `hsl(221 83% 53%)` (= `--primary`) | `hsl(142 76% 36%)` (= `--secondary`) |
| 700 | `hsl(224 76% 45%)` | `hsl(142 72% 29%)` |
| 800 | `hsl(224 70% 35%)` | `hsl(143 67% 25%)` |
| 900 | `hsl(224 64% 24%)` | `hsl(144 61% 20%)` |
| 950 | `hsl(225 60% 15%)` | `hsl(144 57% 12%)` |

**Tint/shade usage:** 50–200 are backgrounds only (subtle fills, banner/alert surfaces, selected-row highlight) — never text, contrast is too low. 300–400 are for borders, icons, and chart strokes on light surfaces. 600 is the brand anchor (`--primary` / `--secondary`, unchanged from before). 700–950 are for text-on-light needing a darker/more-accessible variant of the brand hue, or as backgrounds for dark-mode surfaces (e.g. a dark-mode "info" card uses 950 as background + 300 as text, mirroring how 50-as-background + 700-as-text works in light mode). The ramp itself doesn't change between light/dark mode — only which end of it a component reaches for does.

### 1.1.1 Signal-color ramps: error, approve/warning, neutral
The brand ramps above aren't the only colors used for meaning in this system — `--destructive` (error/reject), `--badge-approve` (pending-decision amber), and the slate family backing `--muted` / `--border` / `--badge-view` all currently exist as a single flat value each. Per standard design-token practice (Tailwind, Radix, and Material all give every semantic hue a full ramp, not just one swatch), they get the same 11-step treatment here — so a form's inline error text, an error-state input border, and a subtle error banner background can all stay in the same hue family instead of someone reaching for an arbitrary red. **The existing single values are unchanged** — each sits at its current step in its new ramp (destructive = 500, badge-approve = 500, the slate anchor behind muted/border/badge-view = 500/200 respectively) — this only fills in the tints and shades around them.

| Step | Red (`--destructive-*`) | Amber (`--badge-approve-*`) | Slate (`--neutral-*`) |
|---|---|---|---|
| 50 | `hsl(0 86% 97%)` | `hsl(48 100% 96%)` | `hsl(210 40% 98%)` |
| 100 | `hsl(0 93% 94%)` | `hsl(48 96% 89%)` | `hsl(210 40% 96%)` |
| 200 | `hsl(0 96% 89%)` | `hsl(48 97% 77%)` | `hsl(214 32% 91%)` (= `--border` / `--muted`) |
| 300 | `hsl(0 94% 82%)` | `hsl(46 97% 65%)` | `hsl(213 27% 84%)` |
| 400 | `hsl(0 91% 71%)` | `hsl(43 96% 56%)` | `hsl(215 20% 65%)` |
| 500 | `hsl(0 84% 60%)` (= `--destructive`, light mode) | `hsl(38 92% 50%)` (= `--badge-approve`) | `hsl(215 16% 47%)` (= `--muted-foreground` / `--badge-view`) |
| 600 | `hsl(0 72% 51%)` | `hsl(32 95% 44%)` | `hsl(215 19% 35%)` |
| 700 | `hsl(0 74% 42%)` | `hsl(26 90% 37%)` | `hsl(215 25% 27%)` |
| 800 | `hsl(0 70% 35%)` | `hsl(23 83% 31%)` | `hsl(217 33% 17%)` |
| 900 | `hsl(0 63% 31%)` | `hsl(22 78% 26%)` | `hsl(222 47% 11%)` |
| 950 | `hsl(0 75% 15%)` | `hsl(21 92% 14%)` | `hsl(229 84% 5%)` |

**Left as-is, deliberately:** `--chart-3` (amber) and `--chart-5` (red) keep pointing at the 500 step only — a chart legend needs one fixed swatch per series, not a scale. And the amber/red ramps stay reserved for error and approval-queue meaning specifically; they're not a general "orange" or "pink" brand color available for decoration elsewhere.

### 1.2 The gradient token
```css
--gradient-primary: linear-gradient(135deg, #2563EB 0%, #16A34A 100%);
/*                                    blue-600              green-600        */
```
**Contrast note:** blue-600 alone is ~5.2:1 against white — comfortably passes AA at any text size. Green-600 alone is only **~3.3:1** against white — enough for large/bold text and UI graphics (WCAG's 3:1 threshold for large text and non-text components) but *below* the 4.5:1 threshold for small body-sized text. In practice this is fine for the gradient's intended surfaces (semibold button labels, nav-item highlights, accent bars, avatar rings — see below), but **never place small (12–13px) regular-weight text directly on the green end** of the gradient; use `--foreground` there instead, or keep that label on the blue side. This is a deliberate trade-off for the exact `#16A34A` green requested — flagging it here so it isn't rediscovered later as a surprise accessibility bug.

**Where the gradient is allowed:** primary CTA buttons, the active-nav-item highlight in `Sidebar`, `KpiCard` accent bars (module 14 dashboards), avatar/progress rings, the login/portal hero band. **Where it's forbidden:** body text, form inputs, table rows, any surface where a flat, computable contrast ratio is required — those use the solid fallback token below.

### 1.3 Solid fallback tokens
A gradient can't be a single CSS color value everywhere shadcn expects one (`border`, `ring`, text color), so `--primary` stays a **flat** token — the gradient is layered on top only where §1.2 allows it:

| Token | Value | Used for |
|---|---|---|
| `--primary` | `hsl(221 83% 53%)` (blue-600) | Links, focus rings, form-control accents, flat "primary" buttons where gradient would be excessive (dense toolbars) |
| `--primary-foreground` | `hsl(0 0% 100%)` | Text/icons on `--primary` or the gradient |
| `--secondary` | `hsl(142 76% 36%)` (green-600) | Secondary actions, Create/Process affordances |
| `--secondary-foreground` | `hsl(0 0% 100%)` | Text/icons on `--secondary` — reserve for medium/bold weight per the §1.2 contrast note |

## 2. Typography: Inter

### 2.1 Loading
Self-hosted, not a Google Fonts `<link>` — this is a government citizen-facing portal (Module 06), so we avoid a third-party font CDN making a request on every citizen page load:

```bash
npm install @fontsource-variable/inter
```
```ts
// main.tsx (once, before render)
import "@fontsource-variable/inter";
```
```ts
// tailwind.config.ts
fontFamily: {
  sans: ["InterVariable", "Inter", "system-ui", "sans-serif"],
}
```

### 2.2 Type scale
Standard Tailwind/shadcn scale — no custom sizes, so shadcn's generated components (which already use these classes) need no overrides:

| Class | Size / Line-height | Weight | Used for |
|---|---|---|---|
| `text-xs` | 12px / 16px | 500 | Badges, table meta, timestamps |
| `text-sm` | 14px / 20px | 400 | Body copy, table cells, form labels |
| `text-base` | 16px / 24px | 400 | Default body, form inputs |
| `text-lg` | 18px / 28px | 500 | Card titles, dialog titles |
| `text-xl` | 20px / 28px | 600 | Section headers |
| `text-2xl` | 24px / 32px | 600 | Page titles |
| `text-3xl` | 30px / 36px | 700 | Dashboard KPI numbers (module 14) |

### 2.3 Weight discipline
Only **400 / 500 / 600 / 700** are used anywhere — 400 body, 500 labels/nav/badges, 600 headings/emphasis, 700 reserved for the single most important number on a screen (a KPI, a due amount). Fewer weights in play keeps the two shells (doc 03 §3) feeling like one product even though their content differs completely.

### 2.4 Numeric figures
Money and counts (payment ledgers — module 08, KPI cards — module 14, unit pricing — module 04) render with tabular figures so digits align in columns instead of jittering:
```css
.font-tabular { font-feature-settings: "tnum" 1, "cv11" 1; }
```
Applied by `DataTable` and `KpiCard` (doc 03 §2.3) automatically to any numeric column/value — not something a page author opts into per-screen.

## 3. Spacing Scale

Tailwind's default 4px base scale, used directly — no custom scale to keep track of. What's standardized is which **semantic step** each layout primitive uses, so `PageContainer`, `Card`, and every module page share the same rhythm:

| Token | Value | Used for |
|---|---|---|
| `space-xs` | `4px` (`1`) | Icon-to-label gaps, badge padding |
| `space-sm` | `8px` (`2`) | Form field internal padding, table cell vertical padding |
| `space-md` | `16px` (`4`) | Card padding, gap between form fields |
| `space-lg` | `24px` (`6`) | Gap between cards, `PageContainer` horizontal padding (mobile) |
| `space-xl` | `32px` (`8`) | `PageContainer` horizontal padding (desktop), section gaps |
| `space-2xl` | `48px` (`12`) | Gap between major page sections (e.g. KPI row → table below it) |

**Table density:** given how many modules are registers/masters (F02-*, F03-001, F04-001, F07-*, F08-*, F11-*), `DataTable` defaults to the **compact** row height (`space-sm` vertical padding), not shadcn's default comfortable spacing — 15 modules' worth of officer-facing registers need to show rows, not whitespace. The Citizen Portal's own-record lists (fewer rows, less scanning) can opt into comfortable spacing via a `density` prop.

## 4. Component Tokens (shadcn `globals.css`)

### 4.1 Radius & elevation
| Token | Value | Used for |
|---|---|---|
| `--radius` | `0.5rem` (8px) | Default — buttons, inputs, cards (shadcn default, unchanged) |
| `--radius-sm` | `0.375rem` (6px) | Badges, chips |
| `--radius-lg` | `0.75rem` (12px) | Dialogs, sheets, large cards |
| `--radius-full` | `9999px` | Avatars, `StatusPill`, `PermissionBadge` |
| `--shadow-sm` | `0 1px 2px hsl(220 15% 10% / 0.06)` | Table rows, list items on hover |
| `--shadow-md` | `0 4px 12px hsl(220 15% 10% / 0.10)` | `Card`, `Popover` |
| `--shadow-lg` | `0 12px 32px hsl(220 15% 10% / 0.16)` | `Dialog`, `Sheet` |

Dark mode uses a **1px border**, not a heavier shadow, to signal elevation — shadows read poorly on dark surfaces.

### 4.2 Full token block
```css
/* src/design-system/tokens/globals.css */
:root {
  --background: hsl(0 0% 100%);
  --foreground: hsl(224 20% 14%);
  --card: hsl(0 0% 100%);
  --card-foreground: hsl(224 20% 14%);
  --popover: hsl(0 0% 100%);
  --popover-foreground: hsl(224 20% 14%);

  --primary: hsl(221 83% 53%);          /* blue-600  #2563EB */
  --primary-foreground: hsl(0 0% 100%);
  --secondary: hsl(142 76% 36%);        /* green-600 #16A34A */
  --secondary-foreground: hsl(0 0% 100%);
  --gradient-primary: linear-gradient(135deg, #2563EB 0%, #16A34A 100%);

  /* Blue ramp (§1.1) — --primary is an alias for --primary-600 */
  --primary-50: hsl(214 100% 97%);
  --primary-100: hsl(214 95% 93%);
  --primary-200: hsl(213 96% 86%);
  --primary-300: hsl(212 96% 78%);
  --primary-400: hsl(215 94% 69%);
  --primary-500: hsl(217 91% 60%);
  --primary-600: hsl(221 83% 53%);
  --primary-700: hsl(224 76% 45%);
  --primary-800: hsl(224 70% 35%);
  --primary-900: hsl(224 64% 24%);
  --primary-950: hsl(225 60% 15%);

  /* Green ramp (§1.1) — --secondary is an alias for --secondary-600 */
  --secondary-50: hsl(138 76% 97%);
  --secondary-100: hsl(141 84% 93%);
  --secondary-200: hsl(141 81% 83%);
  --secondary-300: hsl(142 77% 73%);
  --secondary-400: hsl(142 74% 59%);
  --secondary-500: hsl(142 71% 45%);
  --secondary-600: hsl(142 76% 36%);
  --secondary-700: hsl(142 72% 29%);
  --secondary-800: hsl(143 67% 25%);
  --secondary-900: hsl(144 61% 20%);
  --secondary-950: hsl(144 57% 12%);

  --muted: hsl(214 32% 95%);
  --muted-foreground: hsl(215 16% 47%);
  --accent: hsl(214 95% 93%);           /* blue-100, hover/selected surfaces */
  --accent-foreground: hsl(221 83% 53%);

  --destructive: hsl(0 84% 60%);
  --destructive-foreground: hsl(0 0% 100%);

  /* Red ramp (§1.1.1) — --destructive is an alias for --destructive-500 */
  --destructive-50: hsl(0 86% 97%);
  --destructive-100: hsl(0 93% 94%);
  --destructive-200: hsl(0 96% 89%);
  --destructive-300: hsl(0 94% 82%);
  --destructive-400: hsl(0 91% 71%);
  --destructive-500: hsl(0 84% 60%);
  --destructive-600: hsl(0 72% 51%);
  --destructive-700: hsl(0 74% 42%);
  --destructive-800: hsl(0 70% 35%);
  --destructive-900: hsl(0 63% 31%);
  --destructive-950: hsl(0 75% 15%);

  /* Slate ramp (§1.1.1) — backs --muted / --border / --badge-view, unchanged */
  --neutral-50: hsl(210 40% 98%);
  --neutral-100: hsl(210 40% 96%);
  --neutral-200: hsl(214 32% 91%);
  --neutral-300: hsl(213 27% 84%);
  --neutral-400: hsl(215 20% 65%);
  --neutral-500: hsl(215 16% 47%);
  --neutral-600: hsl(215 19% 35%);
  --neutral-700: hsl(215 25% 27%);
  --neutral-800: hsl(217 33% 17%);
  --neutral-900: hsl(222 47% 11%);
  --neutral-950: hsl(229 84% 5%);

  --border: hsl(214 32% 91%);
  --input: hsl(214 32% 91%);
  --ring: hsl(221 83% 53%);
  --radius: 0.5rem;

  /* Analytics charts (module 14) — same hues as the badges below, so a KPI's
     color always means the same thing as a permission badge elsewhere in the UI */
  --chart-1: hsl(221 83% 53%);   /* blue   — primary series */
  --chart-2: hsl(142 76% 36%);   /* green  — secondary series */
  --chart-3: hsl(38 92% 50%);    /* amber  — pending/attention series */
  --chart-4: hsl(215 16% 47%);   /* slate  — neutral/comparison series */
  --chart-5: hsl(0 84% 60%);     /* red    — negative/rejected series */

  /* Sidebar — shadcn's sidebar block ships its own token set */
  --sidebar-background: hsl(224 20% 14%);
  --sidebar-foreground: hsl(214 32% 91%);
  --sidebar-primary: hsl(221 83% 53%);
  --sidebar-primary-foreground: hsl(0 0% 100%);
  --sidebar-accent: hsl(224 20% 20%);
  --sidebar-accent-foreground: hsl(0 0% 100%);
  --sidebar-border: hsl(224 20% 24%);
  --sidebar-ring: hsl(221 83% 53%);

  /* Permission badges (matrix §3 legend, doc 03 §2.1) */
  --badge-full: hsl(221 83% 53%);          /* F — blue, same as --primary */
  --badge-full-foreground: hsl(0 0% 100%);
  --badge-create: hsl(142 76% 36%);        /* C — green, same as --secondary */
  --badge-create-foreground: hsl(0 0% 100%);
  --badge-approve: hsl(38 92% 50%);        /* A — amber: deliberately off-brand so an
                                               approval queue item reads as "needs a
                                               decision," not just "a brand-colored chip" */
  --badge-approve-foreground: hsl(24 10% 10%);

  /* Amber ramp (§1.1.1) — --badge-approve is an alias for --badge-approve-500 */
  --badge-approve-50: hsl(48 100% 96%);
  --badge-approve-100: hsl(48 96% 89%);
  --badge-approve-200: hsl(48 97% 77%);
  --badge-approve-300: hsl(46 97% 65%);
  --badge-approve-400: hsl(43 96% 56%);
  --badge-approve-500: hsl(38 92% 50%);
  --badge-approve-600: hsl(32 95% 44%);
  --badge-approve-700: hsl(26 90% 37%);
  --badge-approve-800: hsl(23 83% 31%);
  --badge-approve-900: hsl(22 78% 26%);
  --badge-approve-950: hsl(21 92% 14%);
  --badge-view: hsl(215 16% 47%);          /* V — slate: passive, no action implied */
  --badge-view-foreground: hsl(0 0% 100%);
}

.dark {
  --background: hsl(224 24% 10%);
  --foreground: hsl(214 32% 93%);
  --card: hsl(224 22% 13%);
  --card-foreground: hsl(214 32% 93%);
  --popover: hsl(224 22% 13%);
  --popover-foreground: hsl(214 32% 93%);

  --primary: hsl(217 91% 65%);
  --primary-foreground: hsl(224 24% 10%);
  --secondary: hsl(142 71% 45%);        /* green-500 — lighter than light-mode green-600 for dark-surface contrast */
  --secondary-foreground: hsl(224 24% 10%);
  --gradient-primary: linear-gradient(135deg, hsl(217 91% 65%) 0%, hsl(142 71% 40%) 100%);

  --muted: hsl(224 18% 18%);
  --muted-foreground: hsl(215 16% 65%);
  --accent: hsl(224 18% 20%);
  --accent-foreground: hsl(217 91% 65%);

  --destructive: hsl(0 72% 55%);
  --destructive-foreground: hsl(0 0% 100%);

  --border: hsl(224 18% 22%);
  --input: hsl(224 18% 22%);
  --ring: hsl(217 91% 65%);
}
```

### 4.3 Tailwind theme extension
```ts
// tailwind.config.ts
export default {
  theme: {
    extend: {
      fontFamily: { sans: ["InterVariable", "Inter", "system-ui", "sans-serif"] },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))", foreground: "hsl(var(--primary-foreground))",
          50: "hsl(var(--primary-50))", 100: "hsl(var(--primary-100))", 200: "hsl(var(--primary-200))",
          300: "hsl(var(--primary-300))", 400: "hsl(var(--primary-400))", 500: "hsl(var(--primary-500))",
          600: "hsl(var(--primary-600))", 700: "hsl(var(--primary-700))", 800: "hsl(var(--primary-800))",
          900: "hsl(var(--primary-900))", 950: "hsl(var(--primary-950))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))", foreground: "hsl(var(--secondary-foreground))",
          50: "hsl(var(--secondary-50))", 100: "hsl(var(--secondary-100))", 200: "hsl(var(--secondary-200))",
          300: "hsl(var(--secondary-300))", 400: "hsl(var(--secondary-400))", 500: "hsl(var(--secondary-500))",
          600: "hsl(var(--secondary-600))", 700: "hsl(var(--secondary-700))", 800: "hsl(var(--secondary-800))",
          900: "hsl(var(--secondary-900))", 950: "hsl(var(--secondary-950))",
        },
        muted: { DEFAULT: "hsl(var(--muted))", foreground: "hsl(var(--muted-foreground))" },
        accent: { DEFAULT: "hsl(var(--accent))", foreground: "hsl(var(--accent-foreground))" },
        destructive: {
          DEFAULT: "hsl(var(--destructive))", foreground: "hsl(var(--destructive-foreground))",
          50: "hsl(var(--destructive-50))", 100: "hsl(var(--destructive-100))", 200: "hsl(var(--destructive-200))",
          300: "hsl(var(--destructive-300))", 400: "hsl(var(--destructive-400))", 500: "hsl(var(--destructive-500))",
          600: "hsl(var(--destructive-600))", 700: "hsl(var(--destructive-700))", 800: "hsl(var(--destructive-800))",
          900: "hsl(var(--destructive-900))", 950: "hsl(var(--destructive-950))",
        },
        neutral: {
          50: "hsl(var(--neutral-50))", 100: "hsl(var(--neutral-100))", 200: "hsl(var(--neutral-200))",
          300: "hsl(var(--neutral-300))", 400: "hsl(var(--neutral-400))", 500: "hsl(var(--neutral-500))",
          600: "hsl(var(--neutral-600))", 700: "hsl(var(--neutral-700))", 800: "hsl(var(--neutral-800))",
          900: "hsl(var(--neutral-900))", 950: "hsl(var(--neutral-950))",
        },
        card: { DEFAULT: "hsl(var(--card))", foreground: "hsl(var(--card-foreground))" },
        badge: {
          full: "hsl(var(--badge-full))",
          create: "hsl(var(--badge-create))",
          approve: {
            DEFAULT: "hsl(var(--badge-approve))",
            50: "hsl(var(--badge-approve-50))", 100: "hsl(var(--badge-approve-100))", 200: "hsl(var(--badge-approve-200))",
            300: "hsl(var(--badge-approve-300))", 400: "hsl(var(--badge-approve-400))", 500: "hsl(var(--badge-approve-500))",
            600: "hsl(var(--badge-approve-600))", 700: "hsl(var(--badge-approve-700))", 800: "hsl(var(--badge-approve-800))",
            900: "hsl(var(--badge-approve-900))", 950: "hsl(var(--badge-approve-950))",
          },
          view: "hsl(var(--badge-view))",
        },
      },
      backgroundImage: { "gradient-primary": "var(--gradient-primary)" },
      borderRadius: { lg: "var(--radius)", md: "calc(var(--radius) - 2px)", sm: "calc(var(--radius) - 4px)" },
    },
  },
};
```
Usage: `bg-gradient-primary` for the allowed gradient surfaces (§1.2), `bg-primary` / `bg-secondary` everywhere a flat color is required, `bg-badge-full` etc. for `PermissionBadge`. For the ramps (§1.1, §1.1.1): `bg-primary-50` / `bg-destructive-50` for subtle alert/banner backgrounds, `text-primary-700` / `text-destructive-700` where body-sized text needs the brand or error hue at AA contrast on a light surface, `border-neutral-300` for a slightly-more-visible border than the default `--border`, `bg-badge-approve-50` for a lighter approval-queue highlight. These are still semantic tokens, not raw Tailwind colors — `bg-primary-100` is fine under the "no arbitrary Tailwind color utility" rule (§5); `bg-blue-100` is not, since it bypasses the token layer entirely.

## 5. How This Keeps 15 Modules Consistent

- Every component in doc 03's library (`DataTable`, `StatusPill`, `KpiCard`, `ApprovalQueueCard`...) is built from shadcn primitives that already read these CSS variables — a module page never sets a color, it just uses `<Card>`, `<Badge variant="full">`, `<Button>` and inherits whatever is defined here.
- **One rule enforces this in practice:** no raw hex values and no arbitrary Tailwind color utilities (`bg-blue-500`, `text-[#2563EB]`) anywhere under `src/modules/`. Only semantic tokens (`bg-primary`, `text-muted-foreground`, `bg-badge-approve`) are allowed — lint-enforceable via a Tailwind class allowlist if needed.
- Because module 14's chart colors (`--chart-1`…`--chart-5`) reuse the exact same hues as the permission badges, a color means the same thing everywhere in the product: blue is "full control," green is "create," amber is "needs a decision," slate is "view only," red is "rejected/destructive" — whether it's a sidebar badge, a dashboard KPI, or a chart legend.
- A rebrand or dark-mode fix touches exactly one file (`globals.css`) — never a per-module search-and-replace across 15 folders.

---

**Next doc:** `docs/06-SCREEN-FLOW-INDEX.md` — the client-facing master index linking every module's flow diagram, generated from each feature spec's Workflow section.
