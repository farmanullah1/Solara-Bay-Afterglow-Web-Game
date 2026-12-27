# Palm Mirage Cloud Security Specification

## 1. Data Invariants
1. **Owner-Only Cloud Saves (`/users/{userId}/saves/{slotId}`)**: Only the authenticated, verified user whose UID equals `userId` may `get`, `list`, `create`, `update`, or `delete` their own cloud save slots. `slotId` must be one of `autosave`, `slot1`, `slot2`, `slot3`.
2. **Leaderboard Integrity (`/leaderboards/{boardId}/entries/{userId}`)**: `boardId` must match the fixed allowlist (`dyno-quarter-mile`, `career-earnings`, `stunt-master`, `drift-king`). Document ID `userId` must match `request.auth.uid` and `ownerId` on writes. Zero PII (`email`, `phone`, `address`) is allowed in public leaderboard documents.
3. **Strict Schema & Bounds**: Every string field enforces `.size()` limits and regex guards where applicable; every `create` requires `keys().hasAll(...)` and `keys().hasOnly(...)`; every `update` uses `affectedKeys().hasOnly(...)` wrapped by `isValid*()` and preserves immutable `ownerId` and `createdAt`.
4. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must equal `request.time`.

## 2. The Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated write to `/users/u1/saves/slot1`.
2. Verified user `u2` reading `/users/u1/saves/slot1`.
3. Verified user `u1` creating `/users/u1/saves/invalid-slot-name`.
4. Shadow field injection (`isAdmin: true`) in `CloudSaveSlot`.
5. Spoofed `ownerId: "u2"` written by `u1` to `/users/u1/saves/slot1`.
6. Unverified email (`email_verified: false`) writing to `/leaderboards/career-earnings/entries/u1`.
7. Client-forged timestamp (`updatedAt: "2020-01-01T00:00:00Z"`) instead of `request.time`.
8. Oversized `displayName` (>24 chars) or PII email string injected into `LeaderboardEntry`.
9. Writing negative or absurd `score` (`-500` or `999999999999`) to leaderboard.
10. Overwriting `u1`'s leaderboard entry from `u2`'s session.
11. Mutating immutable `createdAt` or `boardId` during an update.
12. Creating an entry under an arbitrary undeclared board ID `/leaderboards/hacked-board/entries/u1`.

## 3. Red Team Audit Notes
- Catch-all default deny `match /{document=**} { allow read, write: if false; }` is placed first.
- Zero `request.resource` usage in `read` or `delete` rules.
- `allow list` on `/users/{userId}/saves/{slotId}` enforces `request.auth.uid == userId && resource.data.ownerId == request.auth.uid`.
- `allow list` on `/leaderboards/{boardId}/entries/{userId}` restricts to valid allowlisted `boardId` values containing zero PII.
- All `update` rules begin with the validation blueprint helper (`isValidCloudSave` / `isValidLeaderboardEntry`).
