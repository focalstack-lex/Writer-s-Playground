# Lantern: Design Spec

Cozy pixel writing environment for aspiring creatives.

- Status: Draft for review
- Date: 2026-12-12
- Revision 2 (2026-12-12): added the living scene (7.1), version history (10, 11), import and backup (15), and projects plus sync-ready fields in the data model (13).
- Revision 3 (2026-12-12): adopted Option A for scenes (generated and 16-color Bayer-quantized 320x180 WebP base plates plus CSS living overlays), defined Paper theme scene behavior, and aligned M0 through M6 with Severus engineering gates (CODE_MAP, FEATURE_MAP, invariant lint rule, verify:ui visual evidence, omnichannel and anti-pill standards).
- Product owner: Lex Matondo
- Author: SubQ Savant (OpenCode session)
- Working title: Lantern (alternatives: Lamplight, Ember, Nightpage)

This document is written for an agent takeover. It is self-contained: a new agent should be able to read it, pick up the next milestone, and continue without the original conversation.

---

## 1. Summary

Lantern is a web-first writing app with a local-first core. A visitor lands on a calm page, picks a mood, and writes immediately. The experience is built around three pillars:

1. Atmosphere: animated pixel-art scenes that quietly respond as you write, typing sounds, and ambience that make sitting down to write feel like entering a cozy place.
2. Zero-friction writing: a familiar rich text editor (Google Docs-style toolbar) with a floating formatting popup on text selection (Reedsy Studio-style), markdown shortcuts, autosave, and export.
3. Momentum: six writing modes with templates, a sprint timer, and word goals.

No account is required. Optional accounts exist only for syncing across devices in a later milestone.

## 2. Goals and non-goals

### Goals

- Open the site and start writing in under five seconds, with no signup.
- Never lose a word: autosave, browsable version history, soft delete, full backup and restore, import, and export.
- Make writing feel relaxing and fun through scene, sound, and a calm interface.
- Serve all aspiring creatives: fiction, essay, poem, journal, blog, screenplay.
- Stay private by default: all data stays in the browser in v1.
- Architected so a desktop app (Tauri) and optional sync can be added later without a rewrite.

### Non-goals for v1

- Real-time collaboration, social features, community.
- AI generation or AI editing.
- Mobile app (responsive layout only, no native app).
- Desktop app (later via Tauri).
- User-uploaded backgrounds or sounds.
- Cloud sync or mandatory accounts.
- Music channel with licensed tracks (see section 8; mixer reserves the channel).
- Comments, outline panel, character notes, corkboard, prompts, streaks, DOCX/EPUB export (all later).
- Project (book) view UI. The data model supports projects and chapter order from v1 (section 13) so the UI can ship later without a migration.

## 3. Audience and success criteria

Audience: aspiring creatives who love writing. Students, hobbyist novelists, poets, journalers, bloggers, screenwriters. Not professional publishing workflows. They use a laptop, may have a modest machine, and want the app to feel like a treat, not a tool.

Success criteria for v1:

- A first-time visitor writes their first sentence within 30 seconds.
- A writer can finish a full sprint (25 minutes) without touching settings.
- Reloading the page never loses more than the last second of typing.
- The app is still pleasant and usable with sound muted and animations reduced.

## 4. Experience principles

- The page is the hero. Chrome recedes; the text is the brightest thing on screen.
- Atmosphere, not dashboard. No red badges, no guilt. Stats are gentle and optional.
- Familiar controls, delightful frame. Google Docs-style editing inside a pixel world.
- Local-first. Your words are yours. The app works offline and exports freely.
- Quiet by default. Sounds start only after a user gesture, and one button mutes everything.
- Slow motion. Animations are ambient and subtle, and respect `prefers-reduced-motion`.

## 5. v1 scope

The seven v1 pillars:

1. Editor: rich text with toolbar, selection bubble menu, markdown shortcuts, smart quotes.
2. Modes and templates: fiction, essay, poem, journal, blog, screenplay.
3. Scenes and themes: six animated pixel scenes that respond to writing momentum (the living scene), per-scene accent, night and paper themes, text panel dimmer.
4. Sounds: five typing packs, per-scene ambience, mixer (keys and ambience; music channel reserved).
5. Sprint timer with optional word goal.
6. Local document library, autosave, version history with restore, soft delete with Trash, import, full backup and restore, export.
7. Settings: typography, scene, sound, sprint defaults, data management.

Optional accounts and sync are milestone 7, after v1.

## 6. Visual design

Identity: cozy pixel art, soft glow, lo-fi night. Reference mood (from product owner's references): a glowing forest at night, a lit apartment block in the dark, a cyberpunk desk with green monitors, a street lamp in a field of tall grass, a cabin with a tall friendly silhouette, a sunset window framing a mountain, a warm cafe interior at dusk, a rainy city office. The references are mood only. All shipped art must be original.

### Typography

- Editor body: Literata (warm serif), with Atkinson Hyperlegible offered as an accessible alternative. Screenplay uses Courier Prime.
- UI: Nunito Sans.
- Pixel accent: Pixelify Sans, used only for the logo, mode labels, and small playful accents. Never for body text.
- Editor size default 18px, range 14 to 24. Line height default 1.7. Measure default 68ch, range 50 to 90.

### Color tokens

All colors live as CSS variables in `src/styles/tokens.css`. No hardcoded colors in components.

Night theme (default):

- `--bg-deep: #0b1020`
- `--bg-panel: rgba(14, 18, 32, 0.72)`
- `--text-primary: #f2ead9`
- `--text-muted: #a8a290`
- `--accent-amber: #f5b85c`
- `--accent-teal: #6ee7c8`
- `--border-soft: rgba(242, 234, 217, 0.12)`

Paper theme: warm cream surface (`#f6f0e2`), ink text (`#2a2620`), muted olive, same per-scene accent logic with adjusted contrast.

- `--bg-deep: #f6f0e2`
- `--bg-panel: rgba(255, 251, 242, 0.90)`
- `--bg-scene-scrim-paper: rgba(246, 240, 226, 0.38)`
- `--text-primary: #2a2620`
- `--text-muted: #6f6a5c`
- `--border-soft: rgba(42, 38, 32, 0.12)`

In Paper theme (`data-theme="paper"`), the scene base plate remains visible around the edges as a calm atmospheric frame, softened by `--bg-scene-scrim-paper` so the transition between scene art and the cream writing panel stays gentle. Each scene defines two accent values (`--accent-scene` for Night and a darkened variant for Paper), both verified to at least 3:1 contrast against their respective panel backgrounds for focus rings, the sprint ring, and small highlights.

### Layout

- Editor screen: full-bleed scene background, centered text column on a translucent panel, slim top bar (document title, save state, sound toggle, settings), footer with word count and sprint widget.
- Panel opacity is user-adjustable with contrast-safe floors (Night: default 0.76, minimum 0.65; Paper: default 0.90, minimum 0.80) paired with a subtle backdrop blur (`backdrop-filter: blur(4px)`) so text always wins over the art.

### Motion

- Scene animation: flickering lamp glow, drifting particles, rain, swaying grass. CSS transforms and opacity only. Slow, 6 to 20 second cycles.
- Scene changes crossfade over 1.2 seconds.
- No bounce, no confetti, no attention-seeking motion.

## 7. Scenes

Six scenes ship in v1. Each has: original pixel art (animated), an ambience loop, an accent color, and a short poetic description.

1. Ember Cabin. A wooden cabin in a dark clearing, warm windows, a tall friendly silhouette at the edge of the trees. Ambience: fireplace crackle and night wind. Accent: amber.
2. Rainy Cafe. A warm cafe interior at dusk, rain on the windows. Ambience: cafe murmur and rain. Accent: warm rose.
3. Night Forest. Glowing teal foliage and fireflies. Ambience: crickets and soft wind. Accent: teal.
4. Lamplight Field. A street lamp in tall grass under a starry sky. Ambience: wind through grass. Accent: golden.
5. Neon Desk. A cyberpunk workstation with green monitors. Ambience: distant city hum and a soft synth pad. Accent: neon green.
6. Fuji Window. A room window framing a pink sunset over a mountain. Ambience: evening breeze. Accent: dusty rose.

Art requirements (Option A, hybrid pixel-art pipeline):

- Base plates: original 16:9 pixel art generated via the project art workflow (`docs/prompts/scene-creation-prompt.md`) and processed through a deterministic local script (`scripts/pixelize-scenes.mjs`). The script nearest-neighbor downscales each base plate to an exact `320 x 180` pixel grid, quantizes it to the scene's declared 16-color palette with subtle 4x4 Bayer dithering, and writes lossless WebP files: `public/scenes/<id>-base.webp` (target 15 to 40 KB) and `public/scenes/<id>-thumb.webp` (`160 x 90`). Optional emissive masks (`public/scenes/<id>-emissive.webp`) isolate windows, lamps, and monitors for smooth glow modulation.
- Rendering: a uniform `SceneStage` component renders the base plate as an `<img>` with `image-rendering: pixelated; object-fit: cover;` so pixels stay razor sharp and never distort across mobile, tablet, laptop, and ultrawide screens.
- Living overlays: ambient motion and Living Scene responses (section 7.1) run as lightweight CSS and SVG overlay layers positioned over the `320 x 180` logical stage. No video files, no multi-hundred-div pixel matrices.
- Composition: keep the central 60 percent width and 50 percent height calm and low contrast, placing rich detail near the edges.
- Provenance: every generated plate, palette, and tool source is recorded in `docs/licenses/art.md`.
- Scene picker thumbnails show the scene name and mood line in clean typography below the artwork. Never stamp floating pill badges over scene art.

### 7.1 Living scene

The scene responds to the act of writing. Progress is something the writer feels in the room, not a number they watch. This is Lantern's signature behavior.

Two signals drive it, both exposed as CSS custom properties on the scene root:

- `--momentum` (0 to 1): how actively the writer is writing right now.
- `--sprint-progress` (0 to 1): elapsed fraction of the active sprint, or word-goal progress if a goal is set. 0 when no sprint is running.

Momentum calculation (`src/lib/momentum.ts`, pure and unit tested):

- Count inserted characters only, divided by 5 to approximate words. Deleting and revising never lowers momentum, so editing is not punished.
- Rolling 60 second window, converted to words per minute, divided by a target rate (default 30 wpm), clamped to 0 to 1.
- Smoothed with exponential easing: rises to full over roughly 10 seconds of steady typing, decays to 0 over roughly 45 seconds after typing stops.
- Written to the DOM at most twice per second, never per keystroke.

Per-scene responses:

| Scene | Momentum response | Sprint response |
|---|---|---|
| Ember Cabin | Window and fire glow warm and brighten | Cabin windows light one by one (four windows, one per quarter) |
| Rainy Cafe | Interior lamps warm, rain layer softens slightly | Cups of steam appear on tables |
| Night Forest | Fireflies fade in by threshold | Foliage glow spreads outward |
| Lamplight Field | Lamp halo grows | Stars brighten across the sky |
| Neon Desk | Monitor glow intensifies, code lines scroll | Additional monitors switch on |
| Fuji Window | Desk lamp warms | Sky shifts from sunset to first stars |

Rules:

- Idle is the scene's normal resting state. The scene never dims below its default, darkens, or shows any negative state when the writer stops.
- Changes are subtle: overlay layers only, opacity and transform only, maximum overlay opacity change of 0.25, transitions of 2 seconds or longer.
- Pre-placed elements fade in by threshold (for example fireflies at momentum 0.2, 0.4, 0.6, 0.8) rather than being spawned dynamically.
- When a sprint completes, the sprint response holds for 10 seconds, then eases back over 5 seconds.
- `prefers-reduced-motion`: particle motion stays off, and glow changes apply as slow static opacity shifts only.
- Toggle: Settings > Scene > "Scene responds to writing" (default on).
- Works with gradient placeholder plates or final quantized WebP plates behind the same `SceneStage` contract, so M2 and M5 never block on art swaps.

## 8. Sound

### Typing packs (5)

- Mechanical: crisp clack, distinct Enter.
- Soft Laptop: muted, low.
- Typewriter: heavy keys, carriage ding on Enter.
- Quill: scratchy, dry.
- Pencil: graphite on paper.

Each pack contains 4 to 6 key variants and a distinct Enter sound. Playback: on keydown in the editor, random variant, pitch jitter +/- 5 percent, volume from the mixer. Space is slightly softer than letters. No sound for modifier keys.

### Ambience

One seamless loop per scene, 30 to 90 seconds, crossfaded over 1.5 seconds on scene change.

### Mixer

- Channels: Keys, Ambience, Music (reserved).
- Per-channel volume sliders, master mute, and a typing pack selector.
- Preferences persist in local settings.
- Audio unlocks only after a user gesture (browser autoplay rules). Until then, the sound toggle shows a muted state.
- Music channel ships only with properly licensed tracks. If none are available, hide the channel rather than ship silence.

### Assets

Royalty-free or commissioned, with license records in `docs/licenses/audio.md`. Keep loops small (OGG and MP3 fallbacks). Lazy load ambience per scene.

## 9. Modes and templates

Each mode defines a starter template, editor rules, and a typography preset. A document's mode is fixed at creation but can be changed later with a warning (formatting may shift).

- Fiction: chapter heading, body text, scene break ornament (typing `***` transforms to a centered ornament), smart quotes on. Template: chapter title plus a short prompt line.
- Essay: title, subtitle, body. Template with a thesis placeholder.
- Poem: preserves leading spaces and line breaks, no auto lists, no justification. Template: title plus two stanza lines.
- Journal: auto date header, freeform body. Template with today's date.
- Blog: title, subtitle, H2/H3 structure, prominent link action.
- Screenplay: element detection (see section 10). Template: FADE IN plus one scene.

## 10. Editor behavior

Engine: TipTap (ProseMirror) with React.

### Top toolbar (Google Docs-style)

Undo, redo, paragraph style dropdown (Normal, H1, H2, H3), bold, italic, underline, strikethrough, bullet list, numbered list, blockquote, code block, link, clear formatting. Buttons show active state based on the cursor position.

### Selection bubble menu (Reedsy Studio-style)

Appears above the selection, dark compact pill with: paragraph style, H1, alignment, bullet list, numbered list, quote, code, bold, italic, underline, strikethrough, clear formatting, link, highlight. Actions apply to the selection. On small screens the bubble becomes a bottom sheet.

### Markdown shortcuts

`#` to H1 (through H3), `-` or `*` to bullet, `1.` to ordered list, `>` to quote, triple backticks to code block, `**bold**`, `*italic*`, `~~strike~~`, `[text](url)`, `***` to scene break ornament in fiction mode. Smart quotes and dashes via the typography extension.

### Screenplay detection

Elements: Scene Heading, Action, Character, Parenthetical, Dialogue, Transition.

- A line starting with INT. or EXT. (case-insensitive) becomes a Scene Heading on Enter.
- After a scene heading, Enter gives Action.
- A short all-caps line at the start of a block becomes Character, and Enter after it gives Dialogue.
- In Dialogue, Enter gives a new Character line after two empty Enters, otherwise a new dialogue line.
- Tab cycles element types manually.
- Transitions like CUT TO: right-align and uppercase.

Styling: Courier Prime, standard indents (character 2.2in, dialogue 1.6in from character, parenthetical 1.4in).

### Autosave and snapshots

- Debounced save to IndexedDB 800ms after the last keystroke, with a maximum wait of 2 seconds during continuous typing. Also save immediately on `visibilitychange` (hidden) and `pagehide`.
- Save indicator: "Saved" with a subtle dot, "Saving" while pending.
- Snapshots are taken every 5 minutes of active editing or every 100 changes, and always before: a version restore, a mode change, a backup restore that touches the document, and leaving the editor with unsnapshotted changes.
- Tiered retention per document: keep every snapshot from the last hour, one per hour for the last 24 hours, one per day for the last 30 days. Hard cap of 60 per document; the oldest are pruned first. Snapshots tagged `before-restore` are kept for at least 7 days.
- Request persistent storage (`navigator.storage.persist`) on first document creation.

### Version history

- Opened from a history icon in the editor top bar or from the command menu.
- Drawer lists snapshots grouped by Today, Yesterday, and date, each showing time, word count, and the word delta from the previous entry.
- Selecting an entry shows a read-only preview in the drawer.
- Actions: "Restore this version" and "Copy text".
- Restore first snapshots the current content (tagged `before-restore`), then replaces the document. Restore is therefore always reversible from the same drawer.
- No diff view in v1. A highlighted diff is a later enhancement.

## 11. Screens and flows

1. Library (home): greeting, "New document" with mode cards (template preview, blank option), "Import" (button plus drag and drop of files onto the library), document list (title, mode, words, updated), search, sort (recent, title), delete. Delete is a soft delete: the document moves to Trash. Trash lists deleted documents with restore and permanent delete (with confirmation); items are purged automatically after 30 days. A scene preview strip lets the user change the current scene mood. A gentle backup reminder can appear here (section 15), never in the editor.
2. Editor: the main screen described in section 6. Back to library, title editing inline, version history drawer, export menu, settings drawer.
3. Scene picker: drawer of scene cards (thumbnail, name, mood line, ambience name).
4. Sound panel: typing pack selector, mixer sliders, mute.
5. Sprint panel: duration presets (10, 15, 25, custom), optional word goal, start, pause, reset, progress ring, gentle chime on completion.
6. Settings: theme (night, paper), scene (including "Scene responds to writing"), typography (font, size, measure, line height, panel opacity), sounds, sprint defaults, data (back up everything, restore from backup, export all, last backup date, clear all with typed confirmation).
7. Version history drawer: described in section 10.
8. Auth (milestone 7): sign in, sign up, sync status.

First-run onboarding: a small card with three steps (pick a scene, pick a sound, start writing) and a "Begin" button that unlocks audio. Skippable.

## 12. Architecture

- Build: Vite, React 18+, TypeScript strict.
- Editor: TipTap (ProseMirror) with StarterKit, underline, link, typography, character count, placeholder, highlight, and a custom screenplay extension.
- State: Zustand stores (`useDocuments`, `useSettings`, `useSprint`, `useSound`).
- Persistence: IndexedDB via Dexie.
- Styling: Tailwind CSS plus CSS variables. All design tokens in `src/styles/tokens.css`.
- Icons: lucide-react only, declared centrally in `src/components/ui/icons.ts`.
- Audio: Howler.js for sample playback and looping, over the Web Audio API for gain and crossfades.
- PWA: vite-plugin-pwa for offline app shell.
- Fonts: self-hosted in `public/fonts`.
- Hosting: any static host (Vercel, Netlify, Cloudflare Pages).
- Tests: Vitest plus Testing Library for units, Playwright for end-to-end editor flows.

No network requests in v1 beyond loading the app's own static assets.

### Suggested file structure

```
docs/
  CODE_MAP.md               generated codebase navigation map (map:code / map:code:check)
  FEATURE_MAP.md            UI surfaces, shortcuts, and verify:ui recipes
  scenes.md                 scene mood lines, 16-color palettes, overlay layers, ambience pairings
  licenses/                 art.md, audio.md
  prompts/                  scene-creation-prompt.md
  superpowers/specs/        this spec and future plans
eslint-rules/               lantern-invariants.js (tokens, zero emojis, zero em/en dashes, icon registry)
scripts/                    generate-code-map.mjs, pixelize-scenes.mjs, verify-ui.mjs
JOURNAL.md                  development journal (updated every session and milestone)
public/
  fonts/
  scenes/                   <id>-base.webp (320x180), <id>-thumb.webp (160x90), optional <id>-emissive.webp
  sounds/typing/            one folder per pack
  sounds/ambience/          one loop per scene
src/
  app/                      shell, routing, layout
  components/
    editor/                 Editor, Toolbar, BubbleMenu, extensions/
    history/                VersionHistoryDrawer, SnapshotPreview
    scenes/                 SceneStage, SceneBackground, ScenePicker, overlays/, useMomentum
    sound/                  SoundProvider, Mixer
    sprint/                 SprintTimer
    library/                DocumentList, NewDocument, ImportDropzone, Trash, BackupReminder
    settings/               SettingsDrawer
    ui/                     primitives, icons.ts
  lib/                      db.ts, storage.ts, export.ts, import.ts, backup.ts, snapshots.ts,
                            momentum.ts, scenes.ts, sound.ts, wordCount.ts, templates.ts, modes.ts
  stores/
  styles/                   tokens.css, editor.css, scenes.css
```

## 13. Data model

```ts
type WritingMode = 'fiction' | 'essay' | 'poem' | 'journal' | 'blog' | 'screenplay';

interface Doc {
  id: string;              // uuid
  title: string;
  mode: WritingMode;
  contentJSON: JSONContent;
  plainText: string;
  wordCount: number;
  projectId: string | null; // null = standalone document
  order: number;            // position within a project (chapter order)
  revision: number;         // incremented on every save; used by sync (M7)
  deletedAt: number | null; // soft delete; non-null = in Trash
  schemaVersion: number;    // content format version, for future migrations
  createdAt: number;
  updatedAt: number;
}

// Projects group documents as chapters of a book. v1 stores the fields;
// the project view UI ships later (see non-goals).
interface Project {
  id: string;
  title: string;
  revision: number;
  deletedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

type SnapshotReason =
  | 'interval' | 'before-restore' | 'before-mode-change'
  | 'before-backup-restore' | 'editor-close';

interface Snapshot {
  id: string;
  docId: string;
  contentJSON: JSONContent;
  wordCount: number;
  reason: SnapshotReason;
  createdAt: number;
}

interface Settings {
  sceneId: string;
  themeMode: 'night' | 'paper';
  editorFont: 'literata' | 'atkinson' | 'courier';
  fontSize: number;
  measure: number;
  lineHeight: number;
  panelOpacity: number;
  livingScene: boolean;     // default true
  backup: {
    lastBackupAt: number | null;
    reminderDismissedAt: number | null;
  };
  sound: {
    enabled: boolean;
    typingPack: string;
    keyVolume: number;
    ambienceVolume: number;
    masterMuted: boolean;
  };
  sprint: {
    durationMinutes: number;
    goalWords: number | null;
  };
}
```

Dexie schema:

```ts
db.version(1).stores({
  docs: 'id, updatedAt, mode, projectId, deletedAt, [projectId+order]',
  projects: 'id, updatedAt, deletedAt',
  snapshots: 'id, docId, createdAt, [docId+createdAt]',
  settings: 'key',
});
```

Note: IndexedDB does not index `null` values. A query on the `deletedAt` index therefore returns only documents in Trash, which is what the Trash view needs. Active documents are listed via `updatedAt` and filtered on `deletedAt === null`. Settings are stored as a single row with `key: 'settings'`.

## 14. Accounts and sync (milestone 7)

- Local-first stays the default. Signing in is optional.
- Provider: Supabase (auth plus Postgres).
- Sync unit: one document row per doc, with `updated_at` and the `revision` counter already present in the v1 data model. Projects sync the same way. Soft deletes (`deletedAt`) sync as tombstones so deletions propagate across devices.
- Conflict rule: last write wins per document, with the losing version saved to a local snapshot before overwrite.
- Sync queue in IndexedDB, retried on reconnect.
- No document leaves the machine unless the user is signed in.

## 15. Export, import, and backup

### Export

- Markdown (.md) from the editor JSON through a serializer.
- Plain text (.txt).
- HTML (.html) with inline styles matching the current theme.
- PDF via a print stylesheet ("Export PDF" opens print).
- Later: DOCX, EPUB.

Filenames: slugified title plus date.

### Import

- Accepts .md and .txt, via the library Import button or drag and drop onto the library. Multiple files allowed; each becomes a new document.
- Validation at the boundary: maximum 5 MB per file, must decode as UTF-8, unsupported types are rejected with a calm message naming the file.
- Markdown is parsed to TipTap JSON with the same schema the editor uses. Raw HTML inside Markdown is stripped, never rendered or executed.
- Title: first H1 if present, otherwise the filename without extension. Mode defaults to essay and can be changed afterwards.
- Import never overwrites existing documents.

### Backup and restore

- "Back up everything" (Settings > Data, and the library menu) downloads one file: `lantern-backup-YYYY-MM-DD.lantern`.
- Format: JSON with `{ format: 'lantern-backup', version: 1, exportedAt, appVersion, docs, projects, snapshots, settings }`. Including snapshots is an option (default on); trashed documents are included.
- Restore (Settings > Data) validates the file against a schema before touching the database. Files with the wrong `format` or a newer `version` than the app supports are rejected with an explanation. Nothing is written if validation fails.
- Before writing, show a preview: number of documents, projects, and snapshots, and the backup date.
- Two restore modes:
  - Merge (default): match by id. The newer `updatedAt` wins; the losing version of any changed document is saved as a snapshot (`before-backup-restore`). Documents not in the backup are untouched.
  - Replace all: requires typed confirmation, and automatically downloads a backup of the current data first.
- Successful backup updates `settings.backup.lastBackupAt`.

### Backup reminder

- Shown in the library only, never in the editor.
- Appears when the writer has written on at least 3 days since the last backup (or since first use) and 7 or more days have passed.
- Copy: "It has been a while since your last backup. Save one now?" with "Back up" and "Not now". "Not now" hides it for 7 days.
- No badges, no counters, no warnings in red.

## 16. Accessibility and performance

- Full keyboard navigation, visible focus rings using the contrast-checked `--accent-scene` for the active theme.
- Contrast on the text panel at least 4.5:1 in both themes, enforced by minimum panel opacity floors (0.65 Night, 0.80 Paper) plus subtle backdrop blur.
- Omnichannel responsiveness: fluid layout verified across mobile (320px to 480px), tablet (481px to 1023px), laptop (1024px to 1440px), and widescreen (1440px+), 40x40px to 44x44px touch targets, collapsible navigation drawer below `md`, zero horizontal page overflow.
- `prefers-reduced-motion` disables scene animation, particle motion, and crossfades; Living Scene glow shifts apply as slow static opacity changes only.
- All audio is optional and muted by default until a gesture.
- Scene WebP base plates lazy loaded (15 to 40 KB each), overlays use transform and opacity only, target 60fps on an integrated GPU.
- Editor stays smooth at 50,000 words (test with a generated document).

## 17. Testing and acceptance criteria

### v1 acceptance checklist

- A fresh visitor can create a document and type within two clicks, and the text survives a reload (autosave within 1 second).
- Bold, italic, underline, strike, H1 to H3, lists, quote, code, and link work from both the toolbar and the bubble menu.
- Selecting text shows the bubble menu above the selection.
- Markdown shortcuts produce the same formatting as the toolbar.
- All six modes create templated documents; screenplay detection handles INT./EXT., character, dialogue, and parenthetical.
- Six scenes render with animation, each with distinct ambience; text remains readable over every scene.
- Five typing packs play on keypress; mixer sliders and master mute work; preferences persist.
- Sprint timer counts down, tracks the word goal, pauses, resets, and chimes at zero.
- Library lists, searches, opens, and deletes documents.
- Export produces valid Markdown, TXT, and HTML; print preview is clean.
- The scene responds to typing (momentum rises while writing, settles when idle, never dims below its default) and to sprint progress; the toggle disables it; reduced motion keeps it static.
- Version history lists snapshots, previews them, and restores; a restore can itself be undone from the drawer.
- Deleted documents go to Trash and can be restored; permanent delete requires confirmation.
- Importing .md and .txt files creates new documents with correct formatting; oversized or invalid files are rejected without side effects.
- A full backup restored into a cleared browser reproduces every document, project, snapshot, and setting exactly (round trip).
- Merge restore never silently discards a newer local version.
- App loads and works offline after the first visit.
- Reduced motion and muted audio leave the app fully usable.
- No data leaves the device in v1 (verify in the network tab).

### Testing

- Unit: word count, slugify, markdown serializer and parser, screenplay detection rules, template generation, momentum calculation (rise, decay, deletions ignored), snapshot retention tiers, backup schema validation, merge conflict rules.
- Integration: autosave and reload, autosave maximum wait during continuous typing, settings persistence, export output, backup round trip, import of sample files including malformed ones.
- E2E (Playwright): create, write, format, switch scene, sprint, export, reload recovery, restore an earlier version, delete and restore from Trash, import files, back up and restore.
- UI verification (`npm run verify:ui` via `scripts/verify-ui.mjs`): drives the running app in Playwright and saves screenshots, `summary.json`, and `console.log` under `reports/ui-verification/<timestamp>/`. Covers all six scenes (full and thumbnail), Night and Paper themes, `--momentum` (0 vs 1), `--sprint-progress` (0 vs 1), `prefers-reduced-motion: reduce`, and responsive viewports (1440x900, 1280x720, 390x844) with zero uncaught console or page errors.
- Manual: audio quality, animation smoothness, readability over each scene.

## 18. Milestones

Each milestone ends with tests passing and a short entry in the journal.

- M0 Setup: Vite + React + TS scaffold, Tailwind, tokens, fonts, app shell, routing, base layout, `src/lib/storage.ts` Tauri-ready adapter boundary, `docs/CODE_MAP.md` generator (`scripts/generate-code-map.mjs` with `map:code` and `map:code:check` in CI), `docs/FEATURE_MAP.md`, `eslint-rules/lantern-invariants.js`, `scripts/verify-ui.mjs` harness, and Second Brain project registration (`Severus/second-brain/notes/Lantern.md`).
- M1 Editor core: TipTap editor, toolbar, bubble menu, markdown shortcuts, autosave, snapshots with tiered retention, version history drawer, library with Trash, export, import, backup and restore. Data model includes project and sync-ready fields from the first schema.
- M2 Atmosphere: generate and quantize the six `320 x 180` 16-color WebP base plates plus `160 x 90` thumbnails (`scripts/pixelize-scenes.mjs`, `docs/licenses/art.md`), `SceneStage`, ambient CSS/SVG overlays in `src/styles/scenes.css`, Night and Paper theme tokens and scrim, settings drawer, typography controls, verified via `npm run verify:ui`.
- M3 Sound: typing packs, ambience, mixer, persistence, audio unlock.
- M4 Modes and templates: six modes, screenplay extension, mode switching.
- M5 Momentum: sprint timer, word goal, footer stats, living scene (momentum and sprint signals wired to every scene).
- M6 Polish: PWA offline, accessibility pass, performance pass, onboarding.
- M7 Optional accounts and sync (post-v1).
- M8 Projects (post-v1): project view, chapter ordering, whole-book word count and export. No schema migration needed.

Definition of done for v1: the acceptance checklist passes, the app is deployed on a static host, and the README explains local development.

## 19. Conventions for contributing agents

- House style: no emojis anywhere, no em-dashes or en-dashes in UI copy, code comments, or docs.
- Anti-pill discipline: no eyebrow pill tags above headings, and no floating pill badges stamped over scene art, thumbnails, or cards.
- Automated invariant lint gate (`eslint-rules/lantern-invariants.js`): enforces token-only colors (no hardcoded hex values in components), zero emojis, zero em-dashes or en-dashes, and icons imported exclusively via `src/components/ui/icons.ts` (lucide-react only).
- Retrieval-first maps: keep `docs/CODE_MAP.md` (`npm run map:code:check`) and `docs/FEATURE_MAP.md` updated in the same change as the code they describe.
- UI verification: any UI or scene change must pass `npm run verify:ui` with captured screenshots and zero console errors under `reports/ui-verification/`. Never claim a UI change works on compile alone.
- Pre-release gates: pass `/antislop`, `/copyright`, and `deploy-checklist` (Severus Security-First Deployment Gate) before shipping.
- Model routing: follow `/sgm` before the first edit of a task; use cheaper Go workhorses for boilerplate and reserve reasoning passes for architecture and custom ProseMirror work.
- Components small and single-purpose. No file over 400 lines without a reason.
- TypeScript strict, no `any` without a comment.
- UI copy is warm, calm, and short. No exclamation marks. No guilt.
- Preserve existing structure and working features. Change only what is necessary.
- Verify with real command output before claiming a task is done.
- Journal every change in `JOURNAL.md`.

## 20. Risks and open questions

Risks:

- Audio licensing and file size. Mitigation: license records, OGG with MP3 fallback, lazy loading.
- Original pixel art production consistency across six scenes. Mitigation: Option A pipeline (consistent art briefs + deterministic `scripts/pixelize-scenes.mjs` 320x180 16-color Bayer quantization + `verify:ui` visual side-by-side inspection); base plates can be swapped individually without code changes.
- IndexedDB eviction by the browser. Mitigation: persistent storage request, recovery snapshots, export reminders.
- Scope creep. Mitigation: the non-goals list and milestones.
- Living scene becomes distracting. Mitigation: overlay-only, capped opacity change, slow transitions, a settings toggle, and manual review during the M5 pass.
- Backup files contain all of a writer's text in plain JSON. Mitigation: state this in the backup dialog; encryption is a later option.

Open questions:

- Final product name (working title Lantern).
- Scene art source: resolved in Rev 3 (Option A: generated original 16:9 art quantized to 320x180 16-color lossless WebP base plates plus CSS/SVG Living Scene overlays).
- Whether comments ship in v1. Current assumption: later.
- Music channel: which licensed tracks, if any.
- Living scene tuning: whether 30 wpm is the right target rate for this audience, and whether it should adapt to each writer's typical pace.
