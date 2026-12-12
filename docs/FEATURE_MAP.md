# Lantern Feature and UI Surface Map

Keep this map current whenever a UI surface, route, drawer, or keyboard shortcut is added or changed. When the map and the code disagree, the code wins and this file is updated in the same change.

## Mapped UI Surfaces (v1 complete)

| Surface | Component | Stable handle (`data-testid` / selector) | Verified by `verify:ui` |
|---|---|---|---|
| Application shell | `src/app/App.tsx` | `[data-testid="lantern-shell"]` | Yes |
| Pixel scene stage + Living Scene signals | `src/components/scenes/SceneStage.tsx`, `useMomentum.ts` | `[data-testid="scene-stage"]` (`--momentum`, `--sprint-progress`) | Yes |
| Top bar | `src/app/App.tsx` | `[data-testid="lantern-topbar"]` | Yes |
| Writing panel | `src/app/App.tsx` | `[data-testid="writing-panel"]` | Yes |
| TipTap editor + toolbar + screenplay ext | `src/components/editor/LanternEditor.tsx`, `EditorToolbar.tsx`, `extensions/screenplay.ts` | `[data-testid="lantern-editor"]`, `[data-testid="editor-toolbar"]`, `[data-testid="editor-content"]` | Yes |
| Selection bubble menu | `src/components/editor/EditorBubbleMenu.tsx` | `[data-testid="editor-bubble-menu"]` | Mounted |
| Mode switch dialog | `src/components/editor/ModeSwitchDialog.tsx` | `[data-testid="mode-switch-toggle"]`, `[data-testid="mode-switch-dialog"]` | Yes |
| Onboarding card | `src/components/onboarding/OnboardingCard.tsx` | `[data-testid="onboarding-card"]` | Yes |
| Scene picker drawer | `src/components/scenes/ScenePicker.tsx` | `[data-testid="scene-picker-toggle"]`, `[data-testid="scene-picker"]`, `[data-testid="scene-thumb-*"]` | Yes |
| Theme toggle (Night / Paper) | `src/app/App.tsx` | `[data-testid="theme-toggle"]` | Yes |
| Sound mixer popover | `src/components/sound/SoundMixerPopover.tsx` | `[data-testid="sound-toggle"]`, `[data-testid="sound-mixer-popover"]` | Yes |
| Sprint timer widget + popover | `src/components/sprint/SprintWidget.tsx` | `[data-testid="sprint-widget-toggle"]`, `[data-testid="sprint-popover"]` | Yes |
| Version history drawer | `src/components/history/VersionHistoryDrawer.tsx` | `[data-testid="history-toggle"]`, `[data-testid="version-history-drawer"]` | Yes |
| Settings drawer | `src/components/settings/SettingsDrawer.tsx` | `[data-testid="settings-toggle"]`, `[data-testid="settings-drawer"]` | Yes |
| Restore backup modal | `src/components/settings/RestoreBackupModal.tsx` | `[data-testid="restore-backup-modal"]` | Mounted |
| Library home + Trash + Backup reminder | `src/components/library/LibraryView.tsx`, `TrashView.tsx`, `BackupReminder.tsx` | `[data-testid="back-to-library"]`, `[data-testid="library-view"]`, `[data-testid="trash-view"]` | Yes |
| Mobile navigation drawer | `src/app/App.tsx` | `[data-testid="mobile-menu-toggle"]`, `[data-testid="mobile-drawer"]` | Yes |
| Footer word count | `src/app/App.tsx` | `[data-testid="lantern-footer"]`, `[data-testid="word-count"]` | Yes |

## Verification Recipe (`npm run verify:ui`)

- Script: `scripts/verify-ui.mjs`
- Server: Vite dev server pinned to `http://127.0.0.1:5173` (`--strictPort`)
- Viewports: Desktop (`1440x900`), Laptop (`1280x720`), Mobile (`390x844`)
- Assertions: write-first editor + quantized `320x180` WebP plate, onboarding dismissal, TipTap typing raises Living Scene `--momentum > 0` and survives reload in IndexedDB Library, ScenePicker loads all 6 `160x90` thumbs and switches scenes + Paper theme, SoundMixerPopover opens and unlocks/toggles cleanly, SprintWidget opens and starts timer, ModeSwitchDialog switches document to Screenplay mode (`data-mode="screenplay"`), SettingsDrawer and VersionHistoryDrawer open cleanly, Laptop and Mobile viewports have zero horizontal overflow, reduced motion keeps editor usable, zero uncaught console or page errors.
- Evidence directory: `reports/ui-verification/<timestamp>/` (`*.png`, `summary.json`, `console.log`).
