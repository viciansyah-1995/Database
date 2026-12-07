# Chat tools and gesture update

Room search searches all message text in the current room through Supabase RLS, with literal wildcard escaping, 30-result keyset pagination and cancellation of obsolete requests. Results and reply quotes navigate to the original message. An original outside the loaded timeline is verified within the room and older pages are loaded contiguously; the operation can be cancelled. Missing messages display an error. Jumping focuses and briefly outlines the target without forcing the conversation to the bottom.

Swipe right on a message to reply and focus the composer. Ordinary bubble taps no longer start replies. Buttons and links retain their own behavior. Vertical intent cancels the horizontal gesture; release after 64px triggers the action. Short swipes and pointer cancellation do not submit actions. A visible reply button supports keyboard and desktop users. Text bubbles also have a copy button with success/failure feedback.

Swipe left on an inbox row to archive it. The archive icon opens the archived list; each row also has a keyboard-accessible archive/restore action. Undo reverses the last action. Archive state is per authenticated participant and persists in Supabase. Archiving preserves the room, messages and the other participant's inbox. Archived rooms remain archived when new messages arrive and can still be opened from Arsip.

The existing Unslop polish continues with compact labeled outline icons for Media, Momen and search, flatter bubbles and quieter message actions. Existing fonts, themes, four main tabs and composers remain in use. See UI-REFINEMENT.md for attribution and the existing theme design.

## Release order

Apply `supabase/migrations/20261207000000_chat_archives.sql` **before deploying this application version**. The inbox now reads chat_archives; deploying the UI without its table would cause inbox loading to fail. Run the archive RLS tests on a disposable local database only. Do not run test fixtures in production. No production migration or deployment is included in this branch.

## Icon

Built-in image_gen edit of public/app-icon.jpg, saved as **public/app-icon-black.png** (1254×1254 PNG). Manifest, browser/Apple metadata and both push notification paths use the new filename so the old blue asset is not reused by URL. Existing installed PWA shortcuts may need removal/reinstallation for the operating system to replace the saved icon.

Final prompt: “Use case: precise-object-edit. Edit target: supplied Database application icon. Replace the entire blue gradient tile with solid pure black. Preserve exactly the white ascending three rounded bars and curved rising arrow silhouette, proportions, placement and rounded-square tile geometry. Flat minimal app icon, remove shadows and blue glow. Keep white exterior corners. No text or additional marks. Square 1024x1024 output.” The tool preserved the source dimensions rather than the requested 1024; the manifest uses the actual dimensions.

## Verification

- Production build and git diff --check passed.
- Node tests: chat-navigation, media-categories, message-links, playlist-links and places-route passed. Navigation tests cover gesture axes/direction, old timeline loading, cancellation, missing targets, repeated-cursor protection, room scoping, literal LIKE wildcards and pagination.
- Disposable PostgreSQL 17: chat-archives.sql passed with participant RLS enabled. Verified own archive/unarchive, duplicate safety, peer/outsider isolation, rejected owner spoofing and anonymous access, and preservation of the room and the peer's archive. Test server stopped afterwards.
- Chrome preview used isolated mock authentication/data, with actual components/services and 143 messages. Verified swipe right and immediate composer focus; short/vertical drags did not start replies; copy success; reply/search navigation to a target outside the first 100 messages; 30+30 search results; empty results; Escape dismissal/focus restoration; keyboard reply; swipe-left archive, restore, undo and opening an archived room.
- Paper theme checked at 320, 390, 768 and 1440 CSS px, with no horizontal page overflow and composer outside the message viewport. Dark Arang checked at 390px. Text contrast sampled on Paper bubbles and header text; this is not a full accessibility audit.
- Physical iOS/touch keyboard behavior, installed PWA icon refresh, real Supabase accounts, cross-device sync and real notification delivery remain unverified. Archive/search network-error messages and cancellation handling exist, but error paths were not all exercised in the browser.
