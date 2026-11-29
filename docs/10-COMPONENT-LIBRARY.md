# 10 — Component Library

**Purpose:** a single reference for every reusable UI primitive the 15 modules build on, so no module hand-rolls its own button, table, or filter bar. Each entry lists **Props**, **Variants**, **Usage**, and **Accessibility**. File paths are relative to `bda-hms-frontend/src/`.

**Audit result:** of the 20 components requested, 12 already existed (installed via `npx shadcn@latest add`), 8 were missing and have now been built — 3 as shadcn registry primitives (Breadcrumb, Pagination, Chart) and 5 as custom compositions (Date Picker, Upload, Search, Filter, Timeline) that don't have a stock shadcn equivalent or needed app-specific behavior.

| # | Component | Status | Location |
|---|---|---|---|
| 1 | Button | ✅ existing | `shared/components/ui/button.tsx` |
| 2 | Input | ✅ existing | `shared/components/ui/input.tsx` |
| 3 | Select | ✅ existing | `shared/components/ui/select.tsx` |
| 4 | Dropdown | ✅ existing | `shared/components/ui/dropdown-menu.tsx` |
| 5 | Modal | ✅ existing (as **Dialog**) | `shared/components/ui/dialog.tsx` |
| 6 | Drawer | ✅ existing (as **Sheet**) | `shared/components/ui/sheet.tsx` |
| 7 | Date Picker | 🆕 built | `shared/components/ui/date-picker.tsx` |
| 8 | Upload | 🆕 built | `shared/components/FileUpload.tsx` |
| 9 | Breadcrumb | 🆕 built | `shared/components/ui/breadcrumb.tsx` |
| 10 | Page Header | ✅ existing | `shared/components/PageHeader.tsx` |
| 11 | Table | ✅ existing | `shared/components/ui/table.tsx` |
| 12 | Pagination | 🆕 built | `shared/components/ui/pagination.tsx` |
| 13 | Search | 🆕 built | `shared/components/SearchField.tsx` |
| 14 | Filter | 🆕 built | `shared/components/FilterBar.tsx` |
| 15 | Tabs | ✅ existing | `shared/components/ui/tabs.tsx` |
| 16 | Cards | ✅ existing | `shared/components/ui/card.tsx` |
| 17 | Timeline | 🆕 built | `shared/components/Timeline.tsx` |
| 18 | Charts | 🆕 built | `shared/components/ui/chart.tsx` |
| 19 | Toast | ✅ existing (as **Sonner**) | `shared/components/ui/sonner.tsx` |
| 20 | Alert | ✅ existing | `shared/components/ui/alert.tsx` |

**Two deliberate naming decisions**, not gaps: "Modal" is shadcn's **Dialog** (centered, focus-trapped overlay); "Drawer" is shadcn's **Sheet** (edge-anchored sliding panel with a `side` prop) — this repo does not use shadcn's separate `vaul`-based Drawer primitive (the mobile bottom-sheet pattern), since Sheet already covers the "drawer" UX this app needs without adding a second overlay dependency.

**New dependency:** Charts pulled in `recharts` (^3.8.0) via the shadcn `chart` registry entry — the only component here with a real third-party runtime cost. Nothing imports it yet (Module 14 Analytics, not yet built), so it doesn't affect today's bundle size.

---

## 1. Button

**File:** `shared/components/ui/button.tsx`

### Props
| Prop | Type | Default | Notes |
|---|---|---|---|
| `variant` | `"default" \| "destructive" \| "outline" \| "secondary" \| "ghost" \| "link"` | `"default"` | See Variants |
| `size` | `"default" \| "xs" \| "sm" \| "lg" \| "icon" \| "icon-xs" \| "icon-sm" \| "icon-lg"` | `"default"` | Icon sizes are square, for icon-only buttons |
| `asChild` | `boolean` | `false` | Renders via Radix `Slot` so the button's styles/behavior apply to a child element (e.g. wrapping a `Link`) instead of a native `<button>` |
| ...`React.ComponentProps<"button">` | — | — | `disabled`, `onClick`, `type`, etc. pass through |

### Variants
- `default` — primary brand action (`bg-primary`). One per screen/section — the single most important action.
- `secondary` — secondary emphasis (`bg-secondary`, the green brand color).
- `outline` — bordered, low emphasis; most common choice for "Cancel" / "Back" / non-primary actions.
- `ghost` — no border/background until hover; icon buttons in headers/toolbars.
- `destructive` — irreversible/dangerous actions (reject, cancel booking, delete).
- `link` — inline, text-styled; rarely used outside of paragraph-embedded actions.

### Usage
```tsx
<Button onClick={handleContinue}>Continue</Button>
<Button variant="outline" size="sm">Back to browse</Button>
<Button asChild variant="ghost" size="icon" aria-label="Sign out">
  <Link to="/staff/login"><LogOut className="size-4" /></Link>
</Button>
```

### Accessibility
- Renders a native `<button>` by default — gets click/keyboard (Enter/Space) activation and focus for free.
- Icon-only buttons (`size="icon*"`) **must** carry `aria-label` — there is no visible text for assistive tech to read.
- `disabled` sets `aria-disabled` behavior via the native attribute; don't fake disabled state with just a style.
- Focus ring is a token (`focus-visible:ring-ring/50`), never suppressed — don't add `outline-none` without the accompanying `focus-visible:ring-*`.

---

## 2. Input

**File:** `shared/components/ui/input.tsx`

### Props
`React.ComponentProps<"input">` verbatim (this is a thin styled wrapper, not a new API) — `type`, `value`, `onChange`, `placeholder`, `disabled`, `aria-invalid`, etc.

### Variants
No `variant` prop. State is expressed through native/ARIA attributes instead: `disabled` (dimmed, pointer-events off), `aria-invalid="true"` (destructive-colored border/ring — pair with a visible error message, not color alone).

### Usage
```tsx
<Label htmlFor="mobile">Mobile number</Label>
<Input id="mobile" inputMode="numeric" placeholder="98XXXXXXXX" value={mobile} onChange={(e) => setMobile(e.target.value)} />
```

### Accessibility
- Always pair with a `<Label htmlFor>` (or `aria-label` if a visible label is genuinely redundant, e.g. inside `SearchField`) — a placeholder is not a label and disappears on input.
- Use `aria-invalid` + a visible description (`aria-describedby` pointing at the error text) for validation errors, per `docs/05-DESIGN-SYSTEM.md`'s form-error convention.
- Set `inputMode`/`type` to match content (`numeric` for OTP/mobile, `email`, `password`) so mobile keyboards and password managers behave correctly.

---

## 3. Select

**File:** `shared/components/ui/select.tsx`

### Props
Radix `Select.Root` props (`value`, `onValueChange`, `disabled`, `name`) plus the compound parts: `SelectTrigger`, `SelectValue`, `SelectContent`, `SelectGroup`, `SelectLabel`, `SelectItem`, `SelectSeparator`.

### Variants
`SelectTrigger` accepts `size?: "default" | "sm"`. No other variants — visual weight comes from where it's placed (toolbar vs. form).

### Usage
```tsx
<Select value={projectFilter} onValueChange={setProjectFilter}>
  <SelectTrigger className="w-[220px]"><SelectValue placeholder="Filter by project" /></SelectTrigger>
  <SelectContent>
    <SelectItem value="all">All published projects</SelectItem>
    {projects?.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
  </SelectContent>
</Select>
```

### Accessibility
- Fully keyboard-operable out of the box (Radix): Space/Enter opens, arrow keys navigate options, typeahead jumps to a matching label, Esc closes.
- `SelectTrigger` needs an accessible name — either a preceding `<Label htmlFor>` or `aria-label` (see `FilterBar`, which always sets `aria-label={filter.label}` since those triggers have no visible `<Label>`).
- Never use for fewer than ~4 options where a `Tabs` or button group would be faster to scan and operate.

---

## 4. Dropdown (Dropdown Menu)

**File:** `shared/components/ui/dropdown-menu.tsx`

### Props
Radix `DropdownMenu.Root`/`Trigger`/`Content`/`Item` props. `DropdownMenuItem`/`DropdownMenuCheckboxItem`/`DropdownMenuRadioItem` all accept `variant?: "default" | "destructive"` and `inset?: boolean`.

### Variants
- `DropdownMenuItem` — plain action row.
- `DropdownMenuCheckboxItem` / `DropdownMenuRadioItem` — multi/single-select rows with a check/dot indicator.
- `DropdownMenuLabel`, `DropdownMenuSeparator`, `DropdownMenuShortcut` — non-interactive grouping/decoration.
- Nested menus via `DropdownMenuSub` + `DropdownMenuSubTrigger` + `DropdownMenuSubContent`.

### Usage
```tsx
<DropdownMenu>
  <DropdownMenuTrigger asChild><Button variant="ghost" size="icon"><MoreVertical /></Button></DropdownMenuTrigger>
  <DropdownMenuContent align="end">
    <DropdownMenuItem onSelect={onApprove}>Approve</DropdownMenuItem>
    <DropdownMenuItem variant="destructive" onSelect={onReject}>Reject</DropdownMenuItem>
  </DropdownMenuContent>
</DropdownMenu>
```
Intended primary consumer: row-level actions in the Officer Console's list/queue screens (Application Verification Queue, Booking Register, etc.) once built.

### Accessibility
- Trigger must be a real button (use `asChild` on an icon `Button`, not a bare `<div onClick>`).
- Radix manages roving focus, Esc-to-close, and outside-click dismissal automatically.
- `variant="destructive"` is a color/semantic hint only — pair destructive actions with a confirmation `Dialog` when the action is irreversible (cancel booking, delete), don't rely on the menu item color alone.

---

## 5. Modal (Dialog)

**File:** `shared/components/ui/dialog.tsx`

### Props
`Dialog` (`open`, `onOpenChange`), `DialogTrigger`, `DialogContent` (`showCloseButton?: boolean`, default `true`), `DialogHeader`/`DialogFooter`/`DialogTitle`/`DialogDescription`.

### Variants
No visual variants — size via `className` (`max-w-*`) on `DialogContent`. Semantic "flavor" comes from content: confirmation (short, 1–2 actions), form (contains a full form + submit/cancel in `DialogFooter`).

### Usage
```tsx
<Dialog open={open} onOpenChange={setOpen}>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Reject application?</DialogTitle>
      <DialogDescription>This sends the application back to the citizen for clarification.</DialogDescription>
    </DialogHeader>
    <DialogFooter>
      <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
      <Button variant="destructive" onClick={handleReject}>Reject</Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
```
Primary future consumers: Application/Sale-Deed Approval screens (Module 07/09) for approve/reject/send-back confirmations.

### Accessibility
- Radix traps focus inside the dialog while open and returns it to the trigger on close — never remove `DialogTitle` (required for the accessible name; use `sr-only` styling if it must be visually hidden, never omit it).
- Closes on Esc and overlay click by default; don't disable both without an explicit, visible close affordance.
- `DialogDescription` is read by screen readers as the dialog's description — keep it to one sentence stating the consequence of proceeding.

---

## 6. Drawer (Sheet)

**File:** `shared/components/ui/sheet.tsx`

### Props
`Sheet`, `SheetTrigger`, `SheetContent` (`side?: "top" | "right" | "bottom" | "left"`, default `"right"`), `SheetHeader`/`SheetFooter`/`SheetTitle`/`SheetDescription`.

### Variants
The `side` prop is the meaningful variant: `right` (default — detail/edit panels, e.g. a row's full detail without leaving the list), `left` (rare — secondary nav in a dense view), `top`/`bottom` (transient, short content — e.g. a quick filter panel on mobile).

### Usage
```tsx
<Sheet open={open} onOpenChange={setOpen}>
  <SheetContent side="right" className="w-full sm:max-w-lg">
    <SheetHeader>
      <SheetTitle>Unit {unit.unitNo}</SheetTitle>
    </SheetHeader>
    {/* detail content */}
  </SheetContent>
</Sheet>
```
Best fit: "peek" views from a list (e.g. Booking Register row → Booking Detail) where you want to keep the list's scroll position and filters intact behind it — use a full route/page instead when the content is a primary destination someone should be able to bookmark or share.

### Accessibility
- Same focus-trap/Esc/overlay-dismiss behavior as Dialog (same Radix primitive family).
- Always set `SheetTitle` — if a visual header would be redundant, wrap it in `sr-only` rather than omitting it.
- Respect `prefers-reduced-motion`: the slide-in transition already reduces automatically via `tw-animate-css`; don't add a custom transition that bypasses this.

---

## 7. Date Picker

**File:** `shared/components/ui/date-picker.tsx` — composite (`Popover` + `Calendar` + `Button`), not a stock shadcn registry primitive.

### Props
| Prop | Type | Default |
|---|---|---|
| `value` | `Date \| undefined` | — |
| `onChange` | `(date: Date \| undefined) => void` | — |
| `placeholder` | `string` | `"Pick a date"` |
| `disabled` | `(date: Date) => boolean` | — |
| `className` | `string` | — |
| `id` | `string` | — |

### Variants
Single-date selection only, by design. For a date-range field (e.g. a "submitted between" search filter), compose **two** `DatePicker`s side by side rather than extending this component's `mode` — keeps the prop surface simple and matches how the feature specs describe date-range search fields (two bounds, not one range picker).

### Usage
```tsx
<Label htmlFor="due-date">Balance due date</Label>
<DatePicker id="due-date" value={dueDate} onChange={setDueDate} disabled={(d) => d < new Date()} />
```
Intended consumers: Booking Detail (balance due date display/override), search filters with a date range (Application Verification Queue, Payment Reminder Queue).

### Accessibility
- Trigger is a real `Button` with `aria-label` inherited from context (pair with a `<Label htmlFor>` same as any form field).
- `Calendar` (react-day-picker) provides full keyboard navigation (arrow keys move by day, PageUp/Down by month, Enter selects) once the popover is open.
- Selecting a date closes the popover and returns focus to the trigger automatically (Radix `Popover` behavior) — don't add a manual "Apply" step that traps the user without a clear way out.

---

## 8. Upload

**File:** `shared/components/FileUpload.tsx` — custom, no shadcn/registry equivalent.

### Props
| Prop | Type | Default |
|---|---|---|
| `files` | `UploadedFile[]` (`{ id, name, size }`) | — |
| `onChange` | `(files: UploadedFile[]) => void` | — |
| `accept` | `string` | — |
| `multiple` | `boolean` | `true` |
| `maxSizeMb` | `number` | `5` |
| `label` | `string` | `"Drag & drop files here, or click to browse"` |
| `className` | `string` | — |

### Variants
No `variant` prop — `multiple={false}` is the closest thing to a "variant" (single-file mode, replaces rather than appends on each pick).

### Usage
```tsx
const [files, setFiles] = useState<UploadedFile[]>([]);
<FileUpload files={files} onChange={setFiles} accept=".pdf,.jpg,.png" maxSizeMb={5} label="Upload ID proof and address proof" />
```
Primary consumer: F07-001's Application Wizard document checklist step, F09-003's registered-deed upload. **Mock only** — file metadata (name/size) is kept in memory; nothing is actually persisted or uploaded anywhere, consistent with this repo having no backend.

### Accessibility
- The dropzone is a `role="button"` with `tabIndex={0}` and handles both `Enter`/`Space` (keyboard) and click/drag — it's not solely a drag-and-drop trap for mouse users.
- A real `<input type="file">` exists (visually hidden via `sr-only`, not `display:none`) so screen-reader/native file-picker flows still work.
- Every uploaded file's remove button carries `aria-label={\`Remove ${f.name}\`}` — a generic "Remove" or icon-only button with no name would be ambiguous with multiple files listed.

---

## 9. Breadcrumb

**File:** `shared/components/ui/breadcrumb.tsx`

### Props
`Breadcrumb` (`nav` wrapper), `BreadcrumbList`, `BreadcrumbItem`, `BreadcrumbLink` (`asChild?: boolean`), `BreadcrumbPage` (current page, non-link), `BreadcrumbSeparator`, `BreadcrumbEllipsis` (collapsed middle segments).

### Variants
No visual variants. `BreadcrumbSeparator` accepts custom children to override the default chevron icon.

### Usage
```tsx
<Breadcrumb>
  <BreadcrumbList>
    <BreadcrumbItem><BreadcrumbLink asChild><Link to="/console/applications/bookings">Bookings</Link></BreadcrumbLink></BreadcrumbItem>
    <BreadcrumbSeparator />
    <BreadcrumbItem><BreadcrumbPage>BKG-0042</BreadcrumbPage></BreadcrumbItem>
  </BreadcrumbList>
</Breadcrumb>
```
Intended for Officer Console detail screens nested 2+ levels deep (e.g. Booking Detail, Sale Deed Version Comparison) — not needed in the Citizen Portal, whose top nav is shallow enough that breadcrumbs would be redundant.

### Accessibility
- Wraps everything in a `<nav aria-label="breadcrumb">` (set on the root `Breadcrumb`) so assistive tech can jump straight to it.
- `BreadcrumbPage` renders `aria-current="page"` and is not a link — the current page should never be a clickable breadcrumb link to itself.
- `BreadcrumbEllipsis` includes `sr-only` "More" text for screen readers, since visually it's just a `…` icon.

---

## 10. Page Header

**File:** `shared/components/PageHeader.tsx` — custom, app-specific (not a shadcn primitive).

### Props
| Prop | Type | Default |
|---|---|---|
| `title` | `string` | — |
| `description` | `string` | — |
| `actions` | `ReactNode` | — |

### Variants
None — deliberately a single fixed layout (title + optional description on the left, actions on the right, stacking on mobile) so every screen's header reads identically. If a screen needs something the current shape can't express, that's a signal to extend this component, not to hand-roll a one-off header.

### Usage
```tsx
<PageHeader
  title="Browse Published Inventory"
  description="Only projects published for citizen visibility appear here — F03-003, F06-003."
  actions={<Select .../>}
/>
```

### Accessibility
- Renders the title as an `<h1>` — every screen gets exactly one, so screen-reader users can jump straight to the page's main heading. Don't add another `<h1>` inside the page body.
- `actions` content (buttons/selects) must satisfy its own component's accessibility rules (labels, etc.) — `PageHeader` doesn't add any wrapping semantics around it.

---

## 11. Table

**File:** `shared/components/ui/table.tsx`

### Props
Thin styled wrappers over native table elements: `Table` (`<table>`, wrapped in a scroll container), `TableHeader`/`TableBody`/`TableFooter`, `TableRow` (`data-state="selected"` for a highlighted row), `TableHead`/`TableCell`, `TableCaption`.

### Variants
No variants — density/emphasis comes from usage (e.g. omitting `TableFooter`, adding a `PermissionBadge`/`Badge` inside a cell for status).

### Usage
```tsx
<Table>
  <TableHeader>
    <TableRow><TableHead>Booking #</TableHead><TableHead>Unit</TableHead><TableHead>Status</TableHead></TableRow>
  </TableHeader>
  <TableBody>
    {bookings.map((b) => (
      <TableRow key={b.id}><TableCell>{b.id}</TableCell><TableCell>{b.unitId}</TableCell><TableCell><Badge variant="create">{b.status}</Badge></TableCell></TableRow>
    ))}
  </TableBody>
</Table>
```
Pair with `Pagination` below for any list expected to exceed ~20 rows (every Officer Console "Register"/"Queue"/"Worklist" screen).

### Accessibility
- Semantic `<table>`/`<thead>`/`<tbody>`/`<th>` throughout — screen readers get row/column navigation and header association for free; don't replace `TableHead` with a styled `<div>` grid.
- `TableCaption` is available for a visually-present or `sr-only` table summary — use it when a table's purpose isn't obvious from a preceding `PageHeader` alone.
- Sortable columns (not yet built) should toggle `aria-sort` on the relevant `TableHead` when added.

---

## 12. Pagination

**File:** `shared/components/ui/pagination.tsx`

### Props
`Pagination` (`nav` wrapper), `PaginationContent`, `PaginationItem`, `PaginationLink` (`isActive?: boolean`, `size?: React.ComponentProps<typeof Button>["size"]`), `PaginationPrevious`, `PaginationNext`, `PaginationEllipsis`.

### Variants
`PaginationLink`'s `isActive` toggles the current-page style (`variant="outline"` vs `"ghost"` under the hood). No other variants — page-count-dependent layout (showing an ellipsis for long ranges) is left to the caller to compute and render.

### Usage
```tsx
<Pagination>
  <PaginationContent>
    <PaginationItem><PaginationPrevious href="#" onClick={() => setPage((p) => p - 1)} /></PaginationItem>
    {pageNumbers.map((n) => (
      <PaginationItem key={n}><PaginationLink href="#" isActive={n === page} onClick={() => setPage(n)}>{n}</PaginationLink></PaginationItem>
    ))}
    <PaginationItem><PaginationNext href="#" onClick={() => setPage((p) => p + 1)} /></PaginationItem>
  </PaginationContent>
</Pagination>
```

### Accessibility
- Root `Pagination` sets `aria-label="pagination"` on its `<nav>`.
- `PaginationLink`'s active state sets `aria-current="page"`.
- Previous/Next controls include visually-hidden text (`sr-only`) alongside their chevron icons — never icon-only with no accessible name.

---

## 13. Search

**File:** `shared/components/SearchField.tsx` — custom composition (`Input` + icon + clear button).

### Props
| Prop | Type | Default |
|---|---|---|
| `value` | `string` | — |
| `onChange` | `(value: string) => void` | — |
| `placeholder` | `string` | `"Search..."` |
| `className` | `string` | — |
| `aria-label` | `string` | `"Search"` |

### Variants
None — one shape, `max-w-sm` by default (override via `className` for full-width toolbars).

### Usage
```tsx
const [query, setQuery] = useState("");
<SearchField value={query} onChange={setQuery} placeholder="Search by application number, citizen, or unit" aria-label="Search applications" />
```
Debouncing the *effect* of `onChange` (e.g. before calling a gateway) is the caller's responsibility — this component only tracks the raw text, so it stays reusable for both instant client-side filtering (`InventoryBrowse`-style) and debounced server-style search.

### Accessibility
- The search icon is `aria-hidden` (decorative); the accessible name comes entirely from the `aria-label` prop or an external `<Label>`.
- The clear button only renders when there's text to clear, and always carries `aria-label="Clear search"`.
- Uses `type="text"` rather than `type="search"` so the browser's native clear-icon (which varies and would visually collide with the custom one) never doubles up.

---

## 14. Filter

**File:** `shared/components/FilterBar.tsx` — custom composition over `Select`.

### Props
| Prop | Type | Default |
|---|---|---|
| `filters` | `FilterDef[]` (`{ id, label, options, value, onChange, clearValue? }`) | — |
| `onClearAll` | `() => void` | — |
| `className` | `string` | — |

### Variants
None — each entry in `filters` is an independent `Select`; the component only standardizes their layout (`flex flex-wrap gap-2`) and the shared "Clear filters (n)" action, which only renders once at least one filter is active.

### Usage
```tsx
<FilterBar
  filters={[
    { id: "project", label: "Project", value: projectFilter, onChange: setProjectFilter, options: projectOptions },
    { id: "status", label: "Status", value: statusFilter, onChange: setStatusFilter, options: statusOptions },
  ]}
  onClearAll={() => { setProjectFilter("all"); setStatusFilter("all"); }}
/>
```
Intended for every List/Queue/Register/Worklist screen with more than one filterable dimension — pairs naturally with `SearchField` above it and `Table`/`Pagination` below it.

### Accessibility
- Every `SelectTrigger` gets `aria-label={filter.label}` — these triggers have no adjacent visible `<Label>`, so the label prop is the only accessible name.
- "Clear filters" is a real `Button`, not a link-styled span, so it's keyboard-focusable and announces its action plus the active count.

---

## 15. Tabs

**File:** `shared/components/ui/tabs.tsx`

### Props
`Tabs` (`value`/`defaultValue`, `onValueChange`, `orientation?: "horizontal" | "vertical"`), `TabsList` (`variant?: "default" | "line"`), `TabsTrigger`, `TabsContent`.

### Variants
`TabsList`'s `variant`: `default` (pill-style active background, e.g. `CitizenLoginPage`'s Login/Register switch) vs `line` (underline-style, transparent background) — pick `line` for content-dense screens (e.g. a detail screen's Overview/Documents/History tabs) where a filled pill row would compete visually with the page header.

### Usage
```tsx
<Tabs defaultValue="login">
  <TabsList className="w-full">
    <TabsTrigger value="login" className="flex-1">Login</TabsTrigger>
    <TabsTrigger value="register" className="flex-1">Register</TabsTrigger>
  </TabsList>
  <TabsContent value="login">{/* ... */}</TabsContent>
  <TabsContent value="register">{/* ... */}</TabsContent>
</Tabs>
```

### Accessibility
- Full Radix keyboard support: arrow keys move between tabs, Home/End jump to first/last, activation is automatic-on-focus by default (matches native OS tab behavior).
- `TabsTrigger`/`TabsContent` are correctly associated via `aria-controls`/`aria-labelledby` under the hood — don't reimplement tab switching with plain conditional rendering + buttons, which loses this.

---

## 16. Cards

**File:** `shared/components/ui/card.tsx`

### Props
`Card`, `CardHeader` (supports an optional grid-positioned `CardAction` sibling), `CardTitle`, `CardDescription`, `CardAction`, `CardContent`, `CardFooter` — all thin `<div>` wrappers, no props beyond standard `className`/children.

### Variants
No variants — visual weight is controlled entirely by composition (which sub-parts are included) and `className` overrides (e.g. `hover:shadow-lg` for clickable cards, as in `LandingPage`'s featured-unit cards).

### Usage
```tsx
<Card className="group transition-shadow hover:shadow-lg">
  <CardHeader><CardTitle className="flex items-center justify-between text-base"><span>{unit.unitNo}</span><Badge variant="create">Available</Badge></CardTitle></CardHeader>
  <CardContent>{/* ... */}</CardContent>
  <CardFooter><Link to={`/explore/units/${unit.id}`}>View details →</Link></CardFooter>
</Card>
```

### Accessibility
- `Card` itself is a plain `<div>` — if the whole card is meant to be clickable/navigable, make the primary link/button the thing that receives focus (e.g. wrap the title or add a stretched-link pattern), don't attach `onClick` to the bare `<div>`.
- `CardTitle` is a styled `<div>`, not a heading element — if a card title should be a landmark heading for screen-reader navigation (e.g. one card per KPI on a dashboard), render an `<h2>`/`<h3>` inside it explicitly rather than relying on the visual size alone.

---

## 17. Timeline

**File:** `shared/components/Timeline.tsx` — custom, no shadcn equivalent.

### Props
| Prop | Type | Default |
|---|---|---|
| `steps` | `TimelineStep[]` (`{ id, title, description?, timestamp?, status: "complete" \| "current" \| "upcoming" }`) | — |
| `className` | `string` | — |

### Variants
The per-step `status` (`complete` / `current` / `upcoming`) is the only variance — it drives the marker's fill (green "complete" dot with a check, outlined "current" ring, muted "upcoming" ring) and the title's text color. No horizontal orientation — built vertical-only to match how F06-005 describes the case status view.

### Usage
```tsx
<Timeline steps={[
  { id: "applied", title: "Application submitted", timestamp: "12 Jul 2026", status: "complete" },
  { id: "verified", title: "Verified by Housing Officer", timestamp: "14 Jul 2026", status: "complete" },
  { id: "booked", title: "Booking confirmed", status: "current" },
  { id: "allotted", title: "Allotment letter", status: "upcoming" },
]} />
```
Built specifically for F06-005's "My Housing — Status Timeline & Downloads" screen (not yet built) — the milestone sequence Applied → Verified → Booked → Paid → Allotted → Registered → Possessed.

### Accessibility
- Renders as an `<ol>` (ordered list) — the sequence is semantically meaningful, not just visual.
- The current step carries `aria-current="step"` on its `<li>`, the standard ARIA token for "the current item in a step sequence."
- Marker icons/colors are `aria-hidden` decoration — status is also stated in the visible/readable title and, where relevant, the timestamp text, so color is never the only signal.

---

## 18. Charts

**File:** `shared/components/ui/chart.tsx` (Recharts wrapper, `ChartContainer`/`ChartTooltipContent`/`ChartLegendContent`)

### Props
| Export | Purpose |
|---|---|
| `ChartConfig` | `Record<key, { label, icon?, color? \| theme? }>` — maps a data series key to its label/color, read from `--chart-1`…`--chart-5` tokens by convention |
| `ChartContainer` | `{ config: ChartConfig, children }` — sizes/themes the Recharts root, injects CSS vars from `config` |
| `ChartTooltipContent` / `ChartLegendContent` | Drop-in replacements for Recharts' default `<Tooltip>`/`<Legend>` content, styled to match the design system |

### Variants
No variants of its own — Recharts' chart type (`BarChart`, `LineChart`, `PieChart`, etc.) is the actual "variant" choice, made per dashboard based on what's being shown (trend over time → line; comparison across categories → bar; proportion → pie, used sparingly).

### Usage
```tsx
const config = {
  applications: { label: "Applications", color: "var(--chart-1)" },
  bookings: { label: "Bookings", color: "var(--chart-2)" },
} satisfies ChartConfig;

<ChartContainer config={config} className="h-64 w-full">
  <BarChart data={monthly}>
    <XAxis dataKey="month" /><YAxis />
    <ChartTooltip content={<ChartTooltipContent />} />
    <Bar dataKey="applications" fill="var(--color-applications)" />
    <Bar dataKey="bookings" fill="var(--color-bookings)" />
  </BarChart>
</ChartContainer>
```
Reserved for Module 14 (Analytics Dashboards & Reports) — the only module whose screens are charts-first; `--chart-1`…`--chart-5` were already defined in `globals.css` in anticipation of this.

### Accessibility
- Charts are visual-first by nature — always accompany one with a text/table summary of the same data nearby (Module 14's spec already calls for "Standard Operational Reports" as the tabular counterpart to each dashboard).
- `ChartTooltipContent` is keyboard/focus-reachable via Recharts' built-in tooltip triggers, but don't rely on hover-only tooltips to convey a data point that isn't shown anywhere else (axis labels, a legend, or the accompanying report table should already state it).
- Never use color as the only series distinguisher — pair with the legend's text labels (`ChartLegendContent`), since `--chart-3`/`--chart-4` (amber/slate) sit close in luminance for some color-vision deficiencies.

---

## 19. Toast

**File:** `shared/components/ui/sonner.tsx` (`Toaster`, mounted once in `App.tsx`) + the `toast()` function from the `sonner` package directly.

### Props
`Toaster` itself takes standard `sonner` `ToasterProps` (`position`, `theme` — already wired to `next-themes`, `richColors`, etc.); day-to-day usage doesn't touch `Toaster`'s props at all, just calls the imported `toast()` helper.

### Variants
Driven by which `toast.*` method is called: `toast()` (neutral), `toast.success()`, `toast.error()`, `toast.warning()`, `toast.info()`, `toast.loading()` (each maps to one of the icons wired in `sonner.tsx`: check/x/triangle/info/spinner).

### Usage
```tsx
import { toast } from "sonner";

toast.success("Application submitted", { description: "Reference APP-0042 — you'll be notified once it's verified." });
toast.error("Payment failed", { description: "Please try again or use a different payment method." });
```

### Accessibility
- Sonner renders toasts in an `aria-live` region — they're announced to screen readers without stealing focus, which is the correct pattern for transient, non-blocking status messages.
- Keep toast text self-contained (don't rely on "click here" with no context) since it may be read out of visual context.
- Never put an action a user *must* take in a toast alone (it can auto-dismiss) — a required action belongs in a `Dialog`/`Alert`, not a toast.

---

## 20. Alert

**File:** `shared/components/ui/alert.tsx`

### Props
`Alert` (`variant?: "default" | "destructive"`), `AlertTitle`, `AlertDescription`. Composes with any leading icon as a child (grid-aligned automatically when an `<svg>` is the first child).

### Variants
- `default` — neutral, informational (e.g. `AuditReadOnlyBanner`'s "you are viewing in read-only Auditor mode").
- `destructive` — errors/blocking conditions (validation summary at the top of a form, a failed-payment banner).

### Usage
```tsx
<Alert variant="destructive">
  <TriangleAlert className="size-4" />
  <AlertTitle>Payment could not be confirmed</AlertTitle>
  <AlertDescription>The gateway returned a failure status. No amount was deducted — you can retry from Payment History.</AlertDescription>
</Alert>
```

### Accessibility
- Root renders with `role="alert"` semantics appropriate for a persistent, page-level notice (unlike Toast, which is transient) — use Alert when the message should stay visible until the underlying condition changes, Toast when it's a one-off event notification.
- `AlertTitle`/`AlertDescription` are structured so screen readers get a clear heading + detail, rather than one run-on paragraph.

---

**Next doc:** `docs/11-API-CONTRACTS.md` — the per-module gateway interfaces operating on the entities from `docs/08-DATA-MODEL-OVERVIEW.md`, implemented once by `mockApi` and later by a real HTTP client.
