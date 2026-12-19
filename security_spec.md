# PicnicBites Firestore Security Specification

## 1. Data Invariants
1. **Strict PII Isolation**: `privateContributions` (containing `studentName`, `parentName`, `notes`) is NEVER readable (`get` or `list`) by unauthenticated visitors or non-organiser accounts. Only authenticated, email-verified organisers (`isAdmin()`) may read, update, or delete private contributions.
2. **Public Recommendation Cleanliness**: `publicRecommendations` strictly allowlists non-PII fields (`foodGroupName`, `normalizedKey`, `category`, `totalServings`, `contributorCount`, `likeCount`, `dislikeCount`, `visibilityStatus`, `imageUrl`, `illustrationKey`, `createdAt`, `updatedAt`). Any payload attempting to inject `studentName` or `parentName` is rejected by `keys().hasOnly(...)`.
3. **Atomic Contribution Sync**: Creating a `privateContributions` document requires `existsAfter(/databases/$(database)/documents/publicRecommendations/$(incoming().foodGroupId))`, ensuring no orphaned private contributions can be written without updating or creating the corresponding public recommendation group.
4. **Deterministic Vote Uniqueness**: Every vote document ID must strictly equal `incoming().targetId + '__' + incoming().voterUid`. Public visitors cannot `list` the `votes` collection (preventing voter enumeration) and cannot mutate vote counters by more than `±1` per transaction, nor vote when `publicSettings/picnic.votingStatus != 'open'`.
5. **Organiser-Only Boundaries**: `organiserSettings`, `finalMenu`, `essentialArrangements`, and `admins` deny all public reads and writes.
6. **Bootstrap Seed Lock**: Public creation of `menuItems` is permitted ONLY for the 11 allowlisted initial menu IDs when `publicSettings/picnic` does not yet exist; once seeded, only `isAdmin()` can create or delete menu items.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated PII Read**: Public client runs `getDocs(collection(db, 'privateContributions'))` -> DENIED (`allow list: if isAdmin()`).
2. **Unauthenticated PII Single Get**: Public client runs `getDoc(doc(db, 'privateContributions', 'c1'))` -> DENIED (`allow get: if isAdmin()`).
3. **Shadow Field Injection on Public Recommendation**: Public create on `publicRecommendations/rec1` with extra field `studentName: "Aarav"` -> DENIED (`hasOnly` check).
4. **Inflated Vote Counter Tampering**: Public update on `menuItems/menu-veg-biryani` setting `likeCount: existing + 50` -> DENIED (bounded delta `±1`).
5. **Voting While Closed**: Public vote create/update when `publicSettings/picnic.votingStatus == 'closed'` -> DENIED (`isVotingOpen()` gate).
6. **Forged Vote Document ID**: Public create on `votes/arbitrary_id` where `targetId + '__' + voterUid != voteId` -> DENIED.
7. **Voter Enumeration**: Public client runs `getDocs(collection(db, 'votes'))` -> DENIED (`allow list: if isAdmin()`).
8. **Hidden Recommendation Scraping**: Public client queries `publicRecommendations` without `visibilityStatus == 'visible'` or fetches a hidden doc -> DENIED (`resource.data.visibilityStatus == 'visible'`).
9. **Organiser Settings Access**: Public client reads or writes `organiserSettings/picnic` -> DENIED (`isAdmin()`).
10. **Essential Arrangements Tampering**: Public client reads or edits `essentialArrangements/arr-drinking-water` -> DENIED (`isAdmin()`).
11. **Email Spoofing Attack**: Request with `request.auth.token.email == 'jkmukesh1806@gmail.com'` and `email_verified == false` -> DENIED (`email_verified == true` check).
12. **Resource Poisoning / Oversized Payload**: Public create on `privateContributions` with 2KB `studentName` or 1.5KB document ID -> DENIED (`isValidId()` and `.size() <= 80`).
