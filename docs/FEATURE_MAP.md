# Lantern Feature and UI Surface Map

Keep this map current whenever a UI surface, route, drawer, or keyboard shortcut is added or changed. When the map and the code disagree, the code wins and this file is updated in the same change.

## Mapped UI Surfaces (Studio Mode v1)

| Surface | Component | Stable handle (`data-testid` / selector) | Verified by `verify:ui` |
|---|---|---|---|
| Application shell | `src/app/App.tsx` | `[data-testid="lantern-shell"]` (`data-focus-mode`) | Yes |
| Pixel scene stage + Living Scene | `src/components/scenes/SceneStage.tsx`, `useMomentum.ts` | `[data-testid="scene-stage"]` (`--momentum`, `--sprint-progress`) | Yes |
| Studio top bar + mobile drawer | `src/components/studio/StudioTopBar.tsx` | `[data-testid="lantern-topbar"]`, `[data-testid="mobile-menu-toggle"]`, `[data-testid="mobile-drawer"]` | Yes |
| Left and right desktop icon rails | `src/components/studio/LeftIconRail.tsx`, `RightIconRail.tsx` | `[data-testid="left-icon-rail"]`, `[data-testid="right-icon-rail"]`, `[data-testid="focus-mode-toggle"]`, `[data-testid="toolbar-toggle"]`, `[data-testid="find-toggle"]` | Yes |
| Manuscript Binder sidebar | `src/components/studio/ManuscriptBinder.tsx` | `[data-testid="manuscript-binder"]`, `[data-testid="binder-add-chapter"]`, `[data-testid="binder-search"]` | Yes |
| Goals and Insights sidebar | `src/components/studio/GoalsInsightsPanel.tsx`, `src/stores/useGoals.ts` | `[data-testid="goals-insights-panel"]`, `[data-testid="checkin-save-btn"]` | Yes |
| Writing panel + physical page sheet | `src/components/editor/PageSheetFrame.tsx`, `LanternEditor.tsx`, `src/lib/pageSizes.ts` | `[data-testid="writing-panel"]` (`data-page-size`, `data-page-count`), `[data-testid="page-metrics"]`, `[data-testid="page-break-band"]` | Yes |
| Toggleable top toolbar (hidden by default) | `src/components/editor/EditorToolbar.tsx` | `[data-testid="editor-toolbar"]` | Yes |
| 2-row floating Selection Bubble Menu | `src/components/editor/EditorBubbleMenu.tsx` | `[data-testid="editor-bubble-menu"]` | Yes |
| Find and Replace bar (`Ctrl+F`) | `src/components/editor/FindReplaceBar.tsx` | `[data-testid="find-replace-bar"]` | Yes |
| Mode switch dialog + Screenplay ext | `src/components/editor/ModeSwitchDialog.tsx`, `extensions/screenplay.ts` | `[data-testid="mode-switch-toggle"]`, `[data-testid="mode-switch-dialog"]` | Yes |
| Onboarding card | `src/components/onboarding/OnboardingCard.tsx` | `[data-testid="onboarding-card"]` | Yes |
| Scene picker drawer | `src/components/scenes/ScenePicker.tsx` | `[data-testid="scene-picker-toggle"]`, `[data-testid="scene-picker"]` | Yes |
| Sound mixer popover | `src/components/sound/SoundMixerPopover.tsx` | `[data-testid="sound-toggle"]`, `[data-testid="sound-mixer-popover"]` | Yes |
| Sprint timer widget + popover | `src/components/sprint/SprintWidget.tsx` | `[data-testid="sprint-widget-toggle"]`, `[data-testid="sprint-popover"]` | Yes |
| Version history drawer | `src/components/history/VersionHistoryDrawer.tsx` | `[data-testid="history-toggle"]`, `[data-testid="version-history-drawer"]` | Yes |
| Settings drawer + Restore modal | `src/components/settings/SettingsDrawer.tsx`, `RestoreBackupModal.tsx` | `[data-testid="settings-toggle"]`, `[data-testid="settings-drawer"]` | Yes |
| Library home + Trash | `src/components/library/LibraryView.tsx`, `TrashView.tsx` | `[data-testid="back-to-library"]`, `[data-testid="library-view"]`, `[data-testid="trash-view"]` | Yes |

## Verification Recipe (`npm run verify:ui`)

- Script: `scripts/verify-ui.mjs`
- Server: Vite dev server pinned to `http://127.0.0.1:5173` (`--strictPort`)
- Viewports: Desktop (`1440x900`), Laptop (`1280x720`), Mobile (`390x844`)
- Assertions: Studio Mode opens with left Manuscript Binder + right Goals & Insights + top toolbar hidden by default; typing updates word count, Living Scene `--momentum`, and Goals & Insights daily word count; selecting text opens the 2-row Selection Bubble Menu; Toolbar toggle shows/hides `EditorToolbar`; `Ctrl+F` opens Find & Replace; Focus Mode collapses both sidebars (`data-focus-mode="true"`); Binder adds a chapter; Goals Check-in saves cleanly; reload preserves saved prose in Library; ScenePicker loads all 6 `160x90` thumbs and switches to Paper theme; SoundMixer, SprintWidget, ModeSwitchDialog, SettingsDrawer, and VersionHistoryDrawer work cleanly; Laptop and Mobile stay zero-overflow; zero console/page errors.
- Evidence directory: `reports/ui-verification/<timestamp>/` (`*.png`, `summary.json`, `console.log`).
