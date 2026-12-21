# Minimal collections, wallpaper preferences and chat refresh

Playlist and Keuangan now live in a single Bersama navigation item, with two accessible buttons inside the shared view. The navbar has Bersama, Chat, Contact and Pengaturan. Switching away and returning retains the selected shared category; signing in starts on Playlist. Collection headings, create/refresh actions and list rows stay compact. The common refresh icon uses two circular arrows with connected arrowheads. Detail screens and collaborative permissions are preserved. Styling continues the Unslop direction credited in UI-REFINEMENT.md.

Pengaturan → Wallpaper chat provides Bawaan, Polos, Titik, Garis and Foto sendiri, a live preview, a 0–50% strength slider and an explicit Save action. Reset prepares the original 20% default for saving. Preferences and the optional compressed image are stored together in one IndexedDB record per authenticated user on this device. Custom photos do not leave the device. Photo selection reuses the existing compressor (max input 20 MB, max 1600px long edge, output JPEG up to 700 KiB; EXIF is removed during canvas re-encoding).

The saved wallpaper applies to all rooms for that account/device. Other accounts on the device have separate preferences, and logout/account changes discard or revoke old object URLs. The original private application wallpaper remains the default. A failed image download falls back to the theme background. Local storage failures report an error rather than claiming a save succeeded; blocked or late opens cannot write after rejection. Clearing browser site data removes these device preferences. They are not synchronized between devices or tabs.

Every tap on Chat, including a tap while Chat is already selected, calls the inbox refresh service. Concurrent reads are coalesced. Existing messages remain visible during refresh, and cached-list failures show retry feedback. Existing room refresh and pull-to-refresh behavior continue to work.

## Verification

- Production build and git diff --check passed.
- Node scripts: wallpaper, finances, chat-navigation, media-categories, message-links, playlist-links and places-route passed. Wallpaper tests cover allowed photos/size boundaries, opacity clamping, presets, per-account storage, blocked/denied storage and suppression of a late write after a blocked open.
- Actual application UI/services ran in an isolated copy with a simulated Supabase auth/data boundary. Real browser IndexedDB and the real photo-compression path were used. Production accounts/data were not touched.
- Chat was selected and reselected after adding a simulated incoming message; the inbox read counter advanced and preview/unread count updated. Failure retained the prior conversation and retry recovered it.
- Pattern/opacity save applied in a room and survived page reload. Account B retained its default while A retained its selection. Photo was selected through the native file picker, compressed, saved and rendered in a room after reload. The extension's direct file-chooser API was unavailable; no extension permissions were changed.
- Verified plain mode removes the background layer, Reset restores 20%, successful saving is announced, keyboard range changes work, and returning from wallpaper settings restores focus to its menu row. Photo and preset object URLs are cleaned up by effects.
- Playlist, Keuangan, the shared category switch and four nav labels fit widths 1440/768/390/320 without page overflow. Wallpaper settings/preview checked at 320/390. Light Paper and OS-following dark theme were visually checked; sampled primary/secondary text colors on Paper match contrast ratios 14.14:1 and 6.12:1. This is not a full accessibility audit.
- Follow-up browser checks verified switching Playlist/Keuangan with keyboard Enter, retaining Keuangan after a Chat round trip, successful refresh in both collections, updated chat previews, four navbar items at all tested widths and no browser console errors.
- Physical iOS/PWA, quota exhaustion and real production account flows remain unverified.

No backend migration is required. No production deployment is included in this branch.
