# Solis TV Launcher Security Specification

## 1. Data Invariants
1. Every `LauncherProfile` document must belong strictly to its verified creator (`ownerId == request.auth.uid`) and `ownerId` is immutable after creation.
2. Every subcollection document (`apps/{appId}` and `mediaItems/{mediaId}`) cannot exist without a valid parent `launcherProfiles/{profileId}` owned by the same `request.auth.uid` (Master Gate via `get()`).
3. All `createdAt` and `updatedAt` fields must equal `request.time` on creation, and `createdAt` is immutable while `updatedAt == request.time` on update.
4. No unvalidated shadow keys may be injected into any document (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update).
5. All string fields enforce explicit `.size()` boundaries and document IDs enforce `^[a-zA-Z0-9_\-]+$` up to 128 characters.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read or write to `/launcherProfiles/{profileId}` (`request.auth == null`).
2. Unverified email write (`request.auth.token.email_verified == false`).
3. Identity spoofing: creating a `LauncherProfile` with `ownerId` set to another user's UID.
4. Cross-tenant profile read/update/delete by a different signed-in user.
5. Shadow field injection: adding `isAdmin: true` or `shadowKey: "x"` to a profile create/update.
6. ID poisoning: creating `/launcherProfiles/bad$id` or 200-char ID string.
7. Value poisoning: setting `themeAccent: "not-a-color"` or `name` > 60 chars or `screensaverIdleSec: 999999`.
8. Timestamp forgery: passing a client-forged `createdAt` or `updatedAt` instead of `request.time`.
9. Immutable field mutation: attempting to change `ownerId` or `createdAt` during an update.
10. Orphaned subcollection write: creating an app shortcut under a non-existent or unowned `profileId`.
11. Subcollection list scraping: listing `/launcherProfiles` without scoping to `ownerId == request.auth.uid`.
12. Invalid widget map mutation: injecting an unapproved widget key or out-of-range grid column (`col: 99`).
