# AKFitness Firestore Security Specification

## Data Invariants
1. **Strict Ownership Isolation**: `/users/{userId}` documents contain personal biometric metrics and training profiles. Only the authenticated owner (`request.auth.uid == userId`) may read, create, update, or delete their document. Blanket `list` queries on `/users` are denied (`allow list: if false;`).
2. **Verified Identity**: Writes require either a verified email token (`request.auth.token.email_verified == true`) or a verified phone OTP token (`request.auth.token.phone_number is string`).
3. **Immutable Ownership & Timestamps**: `uid` and `createdAt` are immutable after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
4. **Strict Payload Boundaries**: Every string and array is bounded (`displayName <= 80`, `savedSplit <= 25`, `uid <= 128` matching `^[a-zA-Z0-9_\\-]+$`). Unknown shadow fields are rejected via `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.

## The Dirty Dozen Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /users/user_a` with `auth: null`.
2. **Cross-User Read (PII Leak)**: `GET /users/user_b` signed in as `user_a`.
3. **Collection Scrape**: `LIST /users` signed in as `user_a`.
4. **UID Spoofing on Create**: `CREATE /users/user_a` with `{ uid: "user_b", ... }`.
5. **Shadow Field Injection on Create**: `CREATE /users/user_a` with extra field `isAdmin: true`.
6. **Unverified Email Write**: `CREATE /users/user_a` with `email_verified: false` and no `phone_number`.
7. **Forged Client Timestamp**: `CREATE /users/user_a` with `createdAt: "2020-01-01"` instead of `request.time`.
8. **Immutable Field Tampering**: `UPDATE /users/user_a` modifying `createdAt` or `uid`.
9. **Oversized Display Name (DoW)**: `UPDATE /users/user_a` with 5,000-char `displayName`.
10. **Unbounded Split Array**: `UPDATE /users/user_a` with `savedSplit` containing 40 elements (> 25 limit).
11. **Invalid Enum Value**: `CREATE /users/user_a` with `authMethod: "superuser"`.
12. **Poisoned Path ID**: `GET /users/../../etc/passwd` or 300-char document ID failing `isValidId()`.
