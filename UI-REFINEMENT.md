# UI, themes and media categories

Visual direction follows the unslop-global-design checklist, adapted from Unslop by Damir Sokolovsky (https://github.com/heydamir/unslop, CC BY 4.0). This is a polish of the existing mobile application, retaining Poppins, application routes, four navigation items, stored theme IDs and data permissions. Flat theme surfaces, quieter borders, consistent outline icons and restrained typography replace decorative gradients, shadows and emoji navigation controls. Shared overrides live in app/clean-ui.css after the existing styles.

Settings now opens a dedicated Tema aplikasi view. Existing themes remain available; Kertas, Daun Sage, Mawar and Arang bring the total to nine. Selection applies immediately, persists through the existing preference storage, supports native radio keyboard navigation and restores focus to the menu when returning. Explicit light/dark themes have complete surface and text tokens; device-following themes retain their behavior. Login succeeds without a success banner, while validation and error feedback remain intact.

Media opens on Gambar and separately queries Gambar, Voice Notes and File. Filtering happens before pagination; changing category resets results and cursor and invalidates outstanding requests. Stickers are excluded from media queries but retained in chat and starred messages. File attachments remain accessible in their own category. No database migration is required.

## Verification

- Production build, git diff --check, node tests/media-categories.mjs, node tests/message-links.mjs and node tests/playlist-links.mjs.
- Before/after Chrome screenshots using an isolated copy with mock authentication, storage and rows; real application components/services execute against the simulated Supabase boundary.
- Theme layout at 1440, 768, 390 and 320 CSS px without page overflow. The app intentionally retains its 480px desktop column.
- Nine themes selected in a dark-preference browser; explicit light themes and dark Arang visually checked. Measured primary/secondary text-to-surface and white primary-button text contrast ratios exceeded 4.5:1 for these rendered samples. This is not a full accessibility audit or a system light-mode emulation test.
- Theme keyboard navigation, return focus, persistence across reload, and login without the former success banner.
- Media: 30 + 2 image pagination, separate voice/file results, no stickers, empty voice state, failed category request and successful retry. Underlying permissions/download endpoints were unchanged.

Real Supabase accounts/storage, physical iOS/PWA, operating-system mode switching and notification permissions were not exercised by this UI simulation. No production release is included in this change.
