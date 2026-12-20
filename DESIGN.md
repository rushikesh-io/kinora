# Kinora design system: "Studio"

Warm, premium and calm enough for yoga, with an energetic coral accent for HIIT and boxing. The live reference, with every token and component rendered from production code, is at **`/design-system`** in the running app (`client/src/pages/DesignSystem.jsx`).

- Tokens: `client/src/index.css` (Tailwind v4 `@theme`)
- Components: `client/src/components/ui.jsx`, `ClassCard.jsx`, `TrainerCard.jsx`, `AuthShell.jsx`
- Class-type photos and icons: `client/src/utils/format.js` → `TYPE_META`, `typePhoto()`

## Why this direction
Most fitness apps are dark and neon, which feels like a gym and alienates yoga and beginner members. Studio uses a cream canvas, a deep forest ink and a single coral accent: it reads as a boutique studio, works for every class type, and stands apart from competitors.

## Principles
1. **Schedule first.** Day, time and spots left are what people scan, so every class surface leads with them.
2. **Photo first.** Fitness is visual. Every class type and trainer has a real photo, with text on a dark gradient so it stays readable.
3. **One accent.** Ink carries text and actions. Coral is the only accent: progress, highlights and celebration. Sage is the calm supporting tone.
4. **Purposeful motion.** Pages fade in, lists rise in sequence and success pops. Motion explains what happened and respects `prefers-reduced-motion`.
5. **Thumb-friendly.** Everything you can tap is at least 40px tall (44px for buttons). On phones, the main action sits in a sticky bottom bar.
6. **Honest UI.** Real icons (lucide-react), never emoji. Real data and true product facts, never invented numbers or testimonials. A color is always paired with a label.

## Color tokens
| Token | Hex | Use |
|---|---|---|
| `ink` | #183024 | Headings, primary buttons, dark sections |
| `ink-700` | #2E4A3C | Body text, primary hover |
| `muted` | #6E6A63 | Secondary text (4.9:1 on cream) |
| `coral-50` | #FEF4F0 | Recommendation and streak chips (text `coral-700`) |
| `coral-400` | #F26A4B | Accent buttons and badges, **ink text only** (4.7:1) |
| `coral-500` | #E4532F | Progress ring, step bars, big numerals |
| `coral-600` | #C2401F | Eyebrows and small accent text (4.8:1 on cream) |
| `sage-100` / `300` / `700` | #E6EDDE / #B9C9A8 / #4A6344 | Calm bands / chart bars / "live" and "free" markers |
| `canvas` | #FBF6EE | Page background |
| `surface` | #FFFFFF | Cards, inputs, sheets |
| `line` / `line-strong` | #EDE5D8 / #DDD2C1 | Card borders / control borders |

On dark (`bg-ink`) sections, use `text-white`, `text-white/75` for secondary text and `text-coral-300` for accents. Never use `coral-600` there.

**Class types** each have one lucide icon, one tinted badge color and one photo: yoga, strength, cardio, HIIT, pilates, zumba, boxing, cycling.

**Status** uses a soft background, dark text and a dot: confirmed (emerald), awaiting payment (amber), completed (sky), cancelled (zinc).

## Typography
- **Fraunces** (soft serif) for `h1`, `h2`, big numbers and the logo: `font-display`. Weight 500–600, tracking −0.02em. Use italic coral for a single emphasized phrase.
- **DM Sans** for everything else, weights 400–700.
- Page title `text-4xl`/`text-5xl font-semibold` with an `eyebrow` above it; section `text-3xl sm:text-4xl font-semibold`; card title `text-base font-bold`; body `text-base`; secondary `text-sm text-muted`.

## Shape and elevation
- Radius: `--radius-control` 12px (inputs), buttons are full pills, `--radius-card` 20px (cards), 32px (`rounded-[2rem]`) for photo heroes and sheets
- Shadow: `--shadow-card` at rest, `--shadow-raised` on hover (`card-hover`) and on floating panels
- Spacing: Tailwind's 4px grid. Cards use `p-4`–`p-6`; sections sit `py-16` apart.

## Motion tokens
| Token | Duration | Use |
|---|---|---|
| `animate-fade` | 400ms | Route changes (the layout keys the page by URL) |
| `animate-rise` | 500ms, soft ease-out | Content entering; with `stagger` + `--i` for lists |
| `animate-pop` | 550ms with overshoot | Success: booking confirmed, quiz selections |
| `card-hover` | 300ms | Cards lift 4px and photos zoom 5% |

## Components (utility classes)
| Class | Purpose |
|---|---|
| `btn-primary` | The main action (one per view) |
| `btn-accent` | Main action on dark backgrounds, or one celebratory action |
| `btn-secondary` / `btn-ghost` / `btn-danger` | Secondary, tertiary, destructive |
| `btn-lg` | 48px size for heroes, checkout and sticky bars |
| `input`, `label` | Form controls with a coral focus ring |
| `card`, `card-hover` | Containers |
| `chip`, `chip-toggle`, `chip-toggle-on` | Badges / 40px selectable filters |
| `eyebrow`, `font-display`, `skeleton`, `stagger` | Section labels, serif, loading, list entrance |

React components: `ClassCard`, `TrainerCard`, `AuthShell`, `TypeIcon`, `TypeBadge`, `StatusBadge`, `Avatar`, `Stars`, `StarInput`, `StatCard`, `Segmented`, `Modal` (a bottom sheet on phones), `EmptyState`, `CardSkeletons`, `PageHeader`, `Field`.

## Key screens
- **Home:** serif hero, photo collage with a live "Up next" schedule, browse-by-type photo tiles, how it works, coaches.
- **Classes:** date strip, filters (a bottom sheet on phones), **Cards / Schedule** views. Schedule is a timetable grouped by day.
- **Class detail:** photo hero, facts grid, capacity bar, sticky Book bar on phones.
- **Checkout → Confirmed:** progress steps, hold timer, then a success screen with **Add to calendar** (Google Calendar, .ics, or by hand).
- **Welcome quiz:** 3 steps (goals, class types, time/level/weekly goal) right after signup.
- **Dashboard:** next-class photo hero, **weekly goal ring, streak and 8-week chart**, stats, classes to review, recommendations.

## States checklist (every list or page)
- Loading: skeletons that match the final layout (`CardSkeletons`)
- Empty: `EmptyState` with a next step
- Error: `EmptyState` with the server message
- Disabled actions say why ("Class is full", "Class has started")

## Accessibility
- Text contrast 4.5:1 or better; coral is never used for body text
- A visible `:focus-visible` outline in ink, plus a "Skip to content" link
- Icon-only buttons have an `aria-label`; toggles use `aria-pressed`; tabs use `role="tab"`/`aria-selected`
- The progress ring and charts have text alternatives (`aria-label`)
- `prefers-reduced-motion` turns animations off
