# GSRelation Security Specification (Phase 0: Payload-First TDD)

## 1. Data Invariants
1. **PII Isolation (`inquiries`, `consultations`, `clients`)**: Inbound contact inquiries and consultation bookings contain PII (`email`, `phone`). Unauthenticated/public visitors may ONLY `create` a new record with forced initial state (`status == 'NEW'` or `'PENDING'`) and server timestamps (`request.time`). Reading, listing, updating, or deleting PII records is strictly restricted to verified `isAdmin()` executives.
2. **Draft Protection (`pressReleases`)**: Unpublished (`DRAFT`, `SCHEDULED`) press releases are embargoed and MUST NOT be readable or listable by non-admin users. Only `status == 'PUBLISHED'` documents are publicly readable.
3. **Immutable Audit Logs (`activityLogs`)**: Audit records can only be created by `isAdmin()` with `createdAt == request.time` and cannot be modified or deleted.
4. **No Self-Assigned Admin Privilege (`admins`)**: Users cannot write to `/admins/{uid}` to elevate their own privileges from the client SDK.
5. **Strict Schema & ID Guarding**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`1..128` chars), all strings enforce explicit `maxLength` bounds, and every `create`/`update` passes `isValid[Entity](incoming())` + `hasOnly` key allowlists.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Unauthenticated PII Scrape (`inquiries` list)**: Anonymous/non-admin user runs `getDocs(collection(db, 'inquiries'))` -> **DENIED**.
2. **Unauthenticated Consultation Read (`consultations` get)**: Non-admin user reads `/consultations/con-1` -> **DENIED**.
3. **Ghost/Shadow Field Injection (`inquiries` create)**: Visitor submits inquiry with extra field `isVerified: true` -> **DENIED** by `hasOnly`.
4. **Pre-Approved Status Spoofing (`inquiries` create)**: Visitor creates inquiry with `status: 'CLOSED_WON'` instead of `'NEW'` -> **DENIED**.
5. **Timestamp Forgery (`consultations` create)**: Visitor creates consultation with backdated `createdAt` not equal to `request.time` -> **DENIED**.
6. **ID Poisoning (`inquiries` create)**: Attacker uses 500-char or slash-injected document ID `../../admin` -> **DENIED** by `isValidId`.
7. **Denial-of-Wallet Payload (`inquiries` create)**: Visitor sends `message` > 3000 chars -> **DENIED** by `.size() <= 3000`.
8. **Self-Privilege Escalation (`admins` write)**: Authenticated non-admin user writes `/admins/<uid>` with `{ role: 'ADMIN' }` -> **DENIED**.
9. **Unverified Admin Email Spoof (`clients` read)**: User with `email: 'girishwakode9@gmail.com'` and `email_verified: false` attempts to list `/clients` -> **DENIED**.
10. **Embargo Leak (`pressReleases` list)**: Public visitor queries `pressReleases` where `status == 'DRAFT'` -> **DENIED**.
11. **Audit Log Tampering (`activityLogs` update/delete)**: Even an admin attempts to `update` or `delete` `/activityLogs/log-1` -> **DENIED**.
12. **Client-Side Message Impersonation (`messages` create)**: Signed-in user attempts to create message with `senderId: 'other-user-uid'` -> **DENIED**.
