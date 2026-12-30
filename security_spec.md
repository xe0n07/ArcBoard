# Meridian Firestore Security Specification

## 1. Data Invariants
1. Every document under `/users/{userId}` is strictly private to the authenticated owner whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. Every vision roadmap under `/users/{userId}/visions/{visionId}` requires an existing parent `/users/{userId}` document (Master Gate via `exists()`), and `ownerId` must match both `userId` and `request.auth.uid`.
3. `createdAt` and `ownerId` / `uid` / `id` are immutable after creation; `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
4. `goals` arrays are strictly bounded (`goals.size() <= 16`) and must contain map entries when non-empty. No binary/base64 image blobs are stored in Firestore.
5. Theme identifiers must belong to the fixed allowlist: `['frost', 'graphite', 'alabaster', 'dusk', 'eucalyptus', 'linen']`.
6. Client users cannot forge shadow fields on either `create` (`hasAll` + `hasOnly`) or `update` (`affectedKeys().hasOnly(...)`).
7. Entitlement flag `hdUnlocked` cannot be escalated directly by client profile `update` (only mutable through verified server flow or owner account creation initialized to `false`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. Unauthenticated read of `/users/alice` -> **DENY**
2. Unauthenticated write to `/users/alice/visions/primary` -> **DENY**
3. Cross-user read: Bob reads `/users/alice` (PII email exposure) -> **DENY**
4. Cross-user list: Bob lists `/users/alice/visions` -> **DENY**
5. Identity spoofing: Bob creates `/users/alice/visions/primary` with `ownerId: "bob"` -> **DENY**
6. Unverified email: Alice with `email_verified: false` writes `/users/alice` -> **DENY**
7. Shadow field on create: Alice creates `/users/alice` with extra `{ isAdmin: true }` -> **DENY**
8. Privilege escalation on update: Alice updates `/users/alice` setting `{ hdUnlocked: true }` -> **DENY**
9. ID poisoning: Alice creates `/users/alice/visions/invalid$id!with*junk` -> **DENY**
10. Timestamp spoofing: Alice creates `/users/alice/visions/primary` with backdated `createdAt` -> **DENY**
11. Unbounded array DoS: Alice saves 25 goals inside `goals` -> **DENY**
12. Invalid theme enum: Alice updates `theme` to `"neon-hack"` -> **DENY**
