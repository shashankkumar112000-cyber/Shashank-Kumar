# VaaniSetu Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership & Verified Identity**: Every user document under `/users/{userId}/...` belongs solely to `userId` (`request.auth.uid == userId`) with `request.auth.token.email_verified == true`.
2. **PII Isolation**: User PII (`email`, `displayName`) lives only in `/users/{userId}/private/profile` and `/users/{userId}/gmailAccounts/{accountId}`, strictly restricted to `isOwner(userId) && isVerifiedUser()`.
3. **No Stored OAuth Secrets**: Gmail OAuth access tokens remain in browser memory only and are rejected if injected into Firestore documents via `keys().hasOnly(...)`.
4. **Immutable Ownership & Creation Timestamps**: `ownerId`/`uid`, document `id`/`accountId`, and `createdAt` can never change after creation. `createdAt == request.time` on create and `updatedAt == request.time` on create/update.
5. **Bounded Arrays & Strings**: Every string checks `.size() <= maxLength` and every array checks `.size() <= MAX` and first-element type checks when non-empty.
6. **Valid Path IDs**: Single-document operations validate `isValidId(userId)` and `isValidId(docId)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
7. **Masked Telecom Numbers & Owner-Isolated AutoPay/Recharge Records**: Mobile recharge records only persist masked numbers (`XXXXXX1234`, max 24 chars), and `autoPaySettings`, `autoPayMandates`, and `mobileRecharges` enforce strict owner isolation, bounded strings/numbers, and server-side timestamps.
8. **Owner-Isolated Payment Offers & Safe Links**: `paymentOffers` documents under `/users/{userId}/paymentOffers/{offerId}` enforce strict owner isolation (`isOwner(userId)`), bounded fields, enum validation for `paymentPlatform`, `offerType`, `offerStatus`, and `sourcePlatform`, `http(s)://` URL verification on client/server before persistence, and immutable `ownerId`/`id`/`createdAt` timestamps.
9. **Owner-Isolated Saved & Spam Message Partitioning**: `savedMessageIds`, `manualSpamMessageIds`, `restoredNonSpamMessageIds`, and `deletedMessageIds` in `/users/{userId}/settings/preferences` enforce strict owner isolation, bounded arrays (`<= 500` strings, `<= 128` chars each), and server-side timestamps.
10. **Owner-Isolated Dashboard Card Order**: `dashboardCardOrder` in `/users/{userId}/settings/preferences` enforces strict owner isolation, bounded arrays (`<= 60` strings, `<= 80` chars each), and server-side timestamps.
11. **Owner-Isolated My Activities**: `activities` documents under `/users/{userId}/activities/{activityId}` enforce strict owner isolation (`isOwner(userId)`), bounded fields, enum validation for `category`, `status`, `sourceType`, and `sourceChannel`, and immutable `ownerId`, `id`, `isDemo`, and `createdAt` timestamps.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Read `/users/userA/settings/preferences` with `auth == null`.
2. **Cross-User PII Read**: Read `/users/userA/private/profile` while signed in as `userB`.
3. **Unverified Email Write**: Create `/users/userA/settings/preferences` with `email_verified: false`.
4. **Identity Spoofing on Create**: User `userB` creates `/users/userA/customTrackers/t1` or sets `ownerId: "userA"` inside `/users/userB/customTrackers/t1`.
5. **Shadow / Ghost Field Injection (Token Exfiltration)**: Include `"accessToken": "ya29..."` or `"isAdmin": true` in `/users/userA/gmailAccounts/acc1`.
6. **Client Timestamp Forgery**: Send `createdAt` or `updatedAt` != `request.time` on create/update.
7. **Immutable Field Mutation**: Update `ownerId`, `id`, or `createdAt` on an existing `/users/userA/watchAlerts/a1`.
8. **Path Variable ID Poisoning**: Create doc with `trackerId` containing invalid characters (`t1/../evil`) or > 128 chars.
9. **Resource Exhaustion (1MB String)**: Set `UserPreferences.pinnedHomeMessageId` or `SmartExpenseDoc.rawNotificationText` beyond `maxLength`.
10. **Unbounded Array / Invalid Element Type**: Send 51 elements in `UserPreferences.hiddenFeatureIds` or pass `[123]` instead of strings.
11. **Value Poisoning on Enum**: Update `UserPreferences.language` to `"invalid_lang"` or `speechRate` to `999`.
12. **Blanket List Scraping**: List `/users/userA/customTrackers` as `userB` or without matching owner boundary.
