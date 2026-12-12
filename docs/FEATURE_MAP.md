# Lantern Feature and UI Surface Map

Keep this map current whenever a UI surface, route, drawer, or keyboard shortcut is added or changed. When the map and the code disagree, the code wins and this file is updated in the same change.

## Mapped UI Surfaces (Wave 1 integrated)

| Surface | Component | Stable handle (`data-testid` / selector) | Verified by `verify:ui` |
|---|---|---|---|
| Application shell | `src/app/App.tsx` | `[data-testid="lantern-shell"]` | Yes |
| Pixel scene stage | `src/components/scenes/SceneStage.tsx` | `[data-testid="scene-stage"]` | Yes |
| Top bar | `src/app/App.tsx` | `[data-testid="lantern-topbar"]` | Yes |
| Writing panel | `src/app/App.tsx` | `[data-testid="writing-panel"]` | Yes |
| TipTap editor + toolbar | `src/components/editor/LanternEditor.tsx`, `EditorToolbar.tsx` | `[data-testid="lantern-editor"]`, `[data-testid="editor-toolbar"]`, `[data-testid="editor-content"]` | Yes |
| Selection bubble menu | `src/components/editor/EditorBubbleMenu.tsx` | `[data-testid="editor-bubble-menu"]` | Mounted |
| Onboarding card | `src/components/onboarding/OnboardingCard.tsx` | `[data-testid="onboarding-card"]` | Yes |
| Scene picker drawer | `src/components/scenes/ScenePicker.tsx` | `[data-testid="scene-picker-toggle"]`, `[data-testid="scene-picker"]`, `[data-testid="scene-thumb-*"]` | Yes |
| Theme toggle (Night / Paper) | `src/app/App.tsx` | `[data-testid="theme-toggle"]` | Yes |
| Version history drawer | `src/components/history/VersionHistoryDrawer.tsx` | `[data-testid="history-toggle"]`, `[data-testid="version-history-drawer"]` | Yes |
| Settings drawer | `src/components/settings/SettingsDrawer.tsx` | `[data-testid="settings-toggle"]`, `[data-testid="settings-drawer"]` | Yes |
| Restore backup modal | `src/components/settings/RestoreBackupModal.tsx` | `[data-testid="restore-backup-modal"]` | Mounted |
| Library home + Trash | `src/components/library/LibraryView.tsx`, `TrashView.tsx` | `[data-testid="back-to-library"]`, `[data-testid="library-view"]`, `[data-testid="trash-view"]` | Yes |
| Mobile navigation drawer | `src/app/App.tsx` | `[data-testid="mobile-menu-toggle"]`, `[data-testid="mobile-drawer"]` | Yes |
| Footer word count | `src/app/App.tsx` | `[data-testid="lantern-footer"]`, `[data-testid="word-count"]` | Yes |

## Planned Wave 2 Surfaces

- Sound mixer popover and typing audio packs (`sound-engine`)
- Mode switcher and screenplay ProseMirror extension (`modes-screenplay`)
- Sprint timer widget, word goal ring, and live `--momentum` / `--sprint-progress` signals (`momentum-sprint`)

## Verification Recipe (`npm run verify:ui`)

- Script: `scripts/verify-ui.mjs`
- Server: Vite dev server pinned to `http://127.0.0.1:5173` (`--strictPort`)
- Viewports: Desktop (`1440x900`), Laptop (`1280x720`), Mobile (`390x844`)
- Assertions: first-run write-first shell renders, quantized `320x180` WebP base plate loads (`naturalWidth === 320`), onboarding dismisses cleanly, TipTap typing updates live word count and survives page reload (IndexedDB autosave), ScenePicker opens and switches scenes with 6 loaded thumbnails, Paper theme toggles cleanly, SettingsDrawer and VersionHistoryDrawer open, LibraryView loads and shows saved doc, Laptop and Mobile viewports have zero horizontal overflow, reduced motion works, zero console/page errors.
- Evidence directory: `reports/ui-verification/<timestamp>/` (`*.png`, `summary.json`, `console.log`).
