# SCOC Store UI/UX

## Product direction

SCOC Store is the in-car software hub for iDrive 7 (MGU) and iDrive 8 (mguHmi). It should feel like a native automotive interface: deliberate, high-contrast, calm while driving, and unmistakably SCOC. It is not a web dashboard.

## Information architecture

The current updater and screen model expose four stable root destinations. Keep their identifiers and action contracts:

| User-facing role | Existing destination | Stable tab key |
| --- | --- | --- |
| Discover software | Store | `store` |
| Manage installed software | Installed | `installed` |
| Browse removable media | USB | `usb` |
| Configure the Store and vehicle connection | Settings | `settings` |

Downloads and diagnostics are contextual experiences, not new root tabs in this iteration. Installation progress belongs on the component page and in the Store status; connection and updater health belong in Settings and their existing detail pages. This avoids inventing updater state or breaking older updater versions.

## Visual system

- Canvas: deep graphite, not pure black.
- Surfaces: restrained translucent graphite panels with thin, low-contrast edges.
- Primary action: SCOC electric blue. Reserve green, amber and red for success, attention and failure states.
- Brand: use the SCOC wordmark and its gauge mark; Motorsport colours remain a small identity detail, never a full-screen decoration.
- Typography: existing baked Inter family. Preserve the renderer's glyph and atlas limits.
- Shape: controlled rounded geometry for touch targets; avoid excessive pills and nested cards.
- Focus: the selected destination must remain obvious at a glance and distinguishable from ordinary touch styling.

## Interaction principles

- Every action remains reachable through iDrive controller focus and push, touch, and BACK.
- Focus order is stable while asynchronous state changes; hidden or disabled actions must not unexpectedly reorder controls.
- Progress, queued work, restart-pending state, compatibility and failure states remain explicit.
- Destructive operations retain their confirmation step.
- No decorative motion or high-frequency visual effects that compete with driving.
- Do not add helper copy that merely repeats a visible label.

## Platform constraints

- iDrive 7 uses the compact layout in `src/store_compact.js`.
- iDrive 8 uses the 2880 × 960 design in `src/am_screens.js`, scaled into the app area.
- Both layouts share `src/store_ui.js` values and the same action contract.
- The HMI widget screens remain the fallback while the renderer is unavailable.
- The Store must remain compatible with the published updater, renderer, uplink and deploy tool versions. No updater protocol or security changes are part of this UI work.

## Delivery gates

1. Keep all existing Store test suites green, including the Node 8 compatibility subset.
2. Generate before/after screenshots for every changed screen in both iDrive layouts.
3. Review focus navigation, touch hit areas, scrolling and BACK behavior.
4. Test on an actual iDrive 7 and iDrive 8 head unit before publishing a release.
5. Keep the work on a feature branch until the owner reviews the screenshots and behavior.
