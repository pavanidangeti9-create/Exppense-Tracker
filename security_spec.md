# Security Specification - SavvyTrack

## 1. Data Invariants
- A transaction must always have a `userId` that matches the authenticated user.
- A user can only read and write their own transactions.
- A user can only read and write their own profile.
- Transactions types are strictly 'income' or 'expense'.
- Amounts must be positive.
- Timestamps must be server-generated.

## 2. The Dirty Dozen Payloads (Targeting Rejection)
1.  **Identity Spoofing**: `{"userId": "someone_else_id", "amount": 100, ...}`
2.  **Anonymous Write**: Write attempt without auth.
3.  **Invalid Type**: `{"type": "robbery", ...}`
4.  **Negative Amount**: `{"amount": -50, ...}`
5.  **PII Leak**: Attempt to list all users.
6.  **Admin Escalation**: Attempt to write to a non-existent `/admins` collection or set a `role` field.
7.  **Resource Poisoning**: Massive string in `purpose`.
8.  **Orphaned Write**: Transaction date in the future or invalid format.
9.  **Key Injection**: Adding `isVerified: true` to a profile.
10. **State Skipping**: (N/A for this simple ledger, but changing `userId` on update is blocked).
11. **Timestamp Spoofing**: Sending client-side `createdAt`.
12. **Broad List Query**: `db.collection('transactions').get()` without a `where('userId', '==', currentUser)`.

## 3. Test Runner (Draft)
I will implement the rules to block these.
