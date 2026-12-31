# ArcBoard Firestore Security Specification

## 1. Data Invariants
1. Anonymous visitor analytics under `/site_events/{eventId}` are strictly **append-only / write-only** (`allow get, list, update, delete: if false`). Visitors can never read, enumerate, alter, or remove analytics events; only the project owner inspects them inside the Firebase Console.
2. Every `/site_events/{eventId}` write requires an exact allowlist of fields (`eventType`, `sessionId`, `theme`, `device`, `path`, `detail`, `createdAt`), strict enum checks for `eventType`, `theme`, and `device`, regex-bounded `sessionId` (`8..64`), bounded strings (`path <= 64`, `detail <= 64`), and server-enforced timestamp (`createdAt == request.time`).
3. Every document under `/users/{userId}` remains strictly private to the authenticated owner whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
4. Every vision roadmap under `/users/{userId}/visions/{visionId}` requires an existing parent `/users/{userId}` document (Master Gate via `exists()`), and `ownerId` must match both `userId` and `request.auth.uid`.
5. `createdAt` and `ownerId` / `uid` / `id` are immutable after creation; `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
6. Client users cannot forge shadow fields on either `create` (`hasAll` + `hasOnly`) or `update` (`affectedKeys().hasOnly(...)`).

## 2. Adversarial Payloads Covered
1. Anonymous read or list of `/site_events` -> **DENY**
2. Anonymous update or delete of `/site_events/{eventId}` -> **DENY**
3. Shadow field injected into `/site_events/{eventId}` -> **DENY**
4. Forged/invalid `eventType`, `theme`, or `device` enum -> **DENY**
5. Backdated or client-spoofed `createdAt` on `/site_events/{eventId}` -> **DENY**
6. Malformed or oversized `sessionId` / `detail` / `path` -> **DENY**
7. Unauthenticated read/write of `/users/{userId}` or `/users/{userId}/visions/{visionId}` -> **DENY**
8. Cross-user access or identity spoofing under `/users/{userId}` -> **DENY**
9. Privilege escalation of `hdUnlocked` on profile update -> **DENY**
10. Unbounded `goals` array (>16 items) on vision boards -> **DENY**
