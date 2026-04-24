# Design Prompt — BJJ Training Journal App

## Context for the Designer / AI

You are designing a **BJJ (Brazilian Jiu-Jitsu) Training Journal** — a mobile-first web app that lets practitioners log every training session with rich detail: what they trained, personal notes, photos, and an effectiveness rating. The app also uses AI to generate periodic training insights and recommendations.

The primary user is a BJJ practitioner who wants a structured, visual, and enjoyable way to track their progress on the mat.

---

## App Overview

**Name**: (TBD — suggestions: RollLog, MatNotes, GuardPass, JiuLog)

**Core concept**: A beautiful, dark-themed training diary where each session entry is a rich card combining visual technique selectors, free-text notes, photos, and a 0–10 rating. AI analyzes the journal periodically and provides actionable summaries.

---

## Key Screens & Features

### 1. Home / Feed (Training Timeline)

- Reverse-chronological feed of training session cards
- Each card shows: date, technique tags (with small icons), rating (visual — stars, bar, or radial gauge), and a preview of the note
- Floating Action Button (FAB) to log a new session
- Top bar with streak counter, weekly summary shortcut, and profile/settings

### 2. New Session Entry (Multi-step or Single Scroll)

**Step 1 — What did you train?**
- Grid of selectable technique categories, each represented by a **custom illustration/icon** depicting the position or movement:
  - **Guard** (closed, open, half, butterfly, De La Riva, spider, lasso, X-guard...)
  - **Passes** (toreando, knee slice, over-under, leg drag, stack pass...)
  - **Sweeps** (scissor, hip bump, flower, pendulum, berimbolo...)
  - **Takedowns** (single leg, double leg, osoto gari, seoi nage, arm drag, pull guard...)
  - **Submissions** (armbar, triangle, kimura, guillotine, rear naked choke, omoplata, leg locks...)
  - **Escapes** (mount escape, side control escape, back escape, turtle recovery...)
  - **Positions / Control** (mount, back control, side control, knee on belly, north-south...)
  - **Transitions & Movement** (shrimping, granby roll, inversions, re-guard...)
- Multi-select enabled — user taps all that apply
- Each option has a **small illustrative drawing** (line-art / sketch style) so the user can visually identify the technique at a glance
- Search/filter bar at the top for quick lookup
- Option to add custom techniques

**Step 2 — Notes**
- Rich text area for detailed notes about the session
- Placeholder prompts to guide writing: *"What worked? What didn't? Any details or concepts from your coach?"*
- Markdown or basic formatting support (bold, lists)

**Step 3 — Photos / Media**
- Upload photos or short videos from the session
- Drag to reorder, tap to preview
- Optional captions per photo

**Step 4 — Rating**
- Slide or tap a 0–10 scale
- Labels at key points: 0 = "Bad day", 5 = "Normal", 10 = "Flow state"
- Optional sub-ratings: Fun, Effectiveness, Effort

### 3. Session Detail View

- Full view of a logged session with all data
- Edit / delete capability
- Share option (export as image card for social media)

### 4. AI Weekly Summary

- Auto-generated (or on-demand) summary every X days (configurable)
- Sections:
  - **What you trained most** — frequency breakdown with visual chart
  - **Strengths** — techniques with consistently high ratings
  - **Areas to improve** — techniques with low ratings or low frequency
  - **Suggestions** — new techniques or drills that complement the user's game
  - **Trends** — rating trends over time, consistency of training
- Card-based layout, visually engaging with charts and icons
- Actionable tips written in a coaching tone

### 5. Stats / Analytics Dashboard

- Training frequency calendar (heatmap like GitHub contributions)
- Technique distribution (pie/donut chart)
- Rating trend over time (line chart)
- Total sessions, average rating, most trained category
- Filter by date range

### 6. Settings / Profile

- Belt rank selector (white through black + degrees)
- Training goals (sessions per week)
- AI summary frequency (weekly, bi-weekly, monthly)
- Notification preferences
- Theme (dark/light — default dark)

---

## Visual Design Direction

### Style
- **Dark theme by default** — deep navy/charcoal backgrounds (#0D1117, #161B22)
- Clean, modern UI with rounded cards and subtle shadows
- Accent color: a vibrant mat-blue or gold (suggesting the gi / competition medals)
- Typography: clean sans-serif (Inter, Nunito, or similar)

### Technique Illustrations
- **Style**: Minimalist line-art or flat vector illustrations
- **Palette**: Monochrome (white/light gray lines) on dark backgrounds, with accent color highlights for selected state
- **Content**: Two simplified human figures demonstrating the position/technique
- **Size**: ~64x64px in the grid, scalable
- **Inspiration**: Think martial arts instructional book sketches, simplified to icon level

### Animations & Micro-interactions
- Smooth card transitions when scrolling the feed
- Satisfying tap feedback when selecting techniques (subtle scale + color shift)
- Rating slider with haptic-style visual feedback
- Confetti or subtle celebration animation when logging a session (streak motivation)

### Layout
- Mobile-first (375px baseline), responsive up to tablet/desktop
- Bottom navigation bar: Home, New Session (+), Stats, Profile
- Cards with generous padding and whitespace
- Technique grid: 3 columns on mobile, 4-5 on tablet/desktop

---

## User Flow Summary

```
Open App
  → Home Feed (see past sessions)
  → Tap "+" FAB
    → Select techniques (visual grid with illustrations)
    → Write notes
    → Upload photos (optional)
    → Rate the session (0-10)
    → Save
  → Session appears in feed
  → Every X days → AI Summary card appears at top of feed
  → Tap Stats → See training analytics
```

---

## Technical Preferences (for implementation later)

- **Frontend**: Angular 19+ (standalone components, signals, modern control flow)
- **Backend**: Supabase (auth, DB, storage) or Firebase
- **AI**: Claude API for summaries and recommendations
- **PWA**: Installable on mobile, works offline
- **Illustrations**: SVG format for technique icons

---

## What I Need from This Design

1. **Complete UI mockups** for all screens listed above
2. **Technique illustration set** — at least one illustration per category (8-10 minimum)
3. **Component library** — buttons, cards, inputs, selectors, rating component
4. **Color palette and typography scale**
5. **Interactive prototype** showing the main user flow (log session → view feed → see AI summary)

---

## Mood / References

- Calm, focused, martial-arts aesthetic (not aggressive or loud)
- Think: Notion's simplicity + Strava's training tracking + a martial arts dojo atmosphere
- The app should feel like a **personal dojo notebook** — something a practitioner is proud to open and use after every class
