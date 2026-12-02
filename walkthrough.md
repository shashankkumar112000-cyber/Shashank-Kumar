# Security Summary

**Reviewed Files**: 22 backend, frontend service, and UI component files
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| OAuth Popup Origin | `server/authEngine.ts` | 597 | The OAuth callback HTML sent completion payloads with `postMessage(data, '*')` instead of restricting to the verified application origin. | Medium | Fixed | Updated `renderOAuthPopupHtml` and all callers in `processGoogleOAuthCallback` to pass `targetOrigin` / `verifiedPopupOrigin` so messages only go to the verified app origin. |
| Host Header Validation | `server/authEngine.ts` | 150 | `getAppBaseUrl` trusted `x-forwarded-host`, `host`, and `x-forwarded-proto` strings without validating host format or protocol. | Medium | Fixed | Added strict regex validation (`/^[a-zA-Z0-9.-]+(?::\d{1,5})?$/`) for host headers and restricted protocol resolution strictly to `http` or `https`. |
| AI Language Allowlist | `server.ts` | 139 | Client-supplied `language` and `languageName` strings were interpolated into Gemini assistant, newsletter, and speech prompts without an allowlist. | Medium | Fixed | Added `ALLOWED_LANGUAGES` and `resolveAllowedLanguage` to normalize all prompt/TTS language selections against VaaniSetu's 11 supported languages. |
| AI & TTS Rate Limits / Payload Bounds | `server.ts` | 199 | AI and TTS endpoints lacked per-IP sliding-window rate limits, request array caps, and strict call timeouts. | Medium | Fixed | Added `enforceAiRateLimit` across AI/TTS routes (`25–30 req/min` per IP), `withTimeout` guards (`15s–22s`), and payload slice caps on incoming arrays/text. |
| Upstream Error Leakage | `server.ts` | 1960 | Gmail route error handlers forwarded raw upstream Google API `err.details` payloads in HTTP JSON responses. | Low | Fixed | Removed raw `details` fields from all Gmail HTTP error responses while retaining compact server-side warnings for diagnostics. |
| Stealth HTML Filtering | `src/components/SafeNewsletterContent.tsx` | 135 | Email/newsletter HTML sanitizer skipped `display:none` and `visibility:hidden` blocks, but still rendered `opacity:0` and `font-size:0` hidden elements. | Low | Fixed | Extended `renderDomNode` style filtering to drop `opacity: 0` and `font-size: 0` stealth/tracking elements before rendering. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server.ts`, `server/authEngine.ts` | `GEMINI_API_KEY`, OAuth client secrets, SMS OTP secrets, and encrypted vault keys are loaded strictly from `process.env` on the backend and never exposed to the browser. |
| Cross-Origin & CSRF Protection | `server/authEngine.ts` | `requireCsrfAndOrigin` verifies request `Origin`, requires per-session `X-CSRF-Token` for signed-in users, and enforces `X-Requested-With: VaaniSetu` for anonymous mutations. |
| Authentication & Session Binding | `server/authEngine.ts`, `firestore.rules` | Protected account/Gmail endpoints enforce `requireAuthenticatedSession` (`401`), store Google refresh tokens in encrypted vault storage (`authVault.ts`), and enforce owner-scoped Firestore rules. |
| Safe HTML & Sensitive Code Redaction | `src/components/SafeNewsletterContent.tsx`, `server.ts` | Untrusted email HTML is parsed with `DOMParser`, stripped of scripts/styles/hidden elements, validated to `http`/`https` links only, and OTP/PIN digits are masked before AI calls. |
| Dependency Security | `bun.lock` | `bun audit` found zero direct application vulnerabilities; only two transitive advisories inside `@grpc/grpc-js@1.9.16` (nested beneath `firebase`) were reported and remain isolated from browser bundles. |

---

## PoC Verification

### 1. OAuth Popup Target Origin Restriction

#### Summary
| Field | Value |
|---|---|
| Issue Type | Permissive Cross-Window Messaging |
| Impact | Medium |
| Affected File | `server/authEngine.ts:597` |
| Test Scenario | `GET /api/auth/google/callback?error=access_denied` inspected for `postMessage` target origin |

#### How It Was Fixed
Updated `renderOAuthPopupHtml(payload, targetOrigin)` to accept the verified origin from `processGoogleOAuthCallback` and embed `safeOriginJson` as the explicit second argument to `window.opener.postMessage(data, targetOrigin)` instead of `'*'`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | OAuth callback request arrives at `processGoogleOAuthCallback` (`server/authEngine.ts:664`) | Target origin resolved via `getAppBaseUrl(req)` |
| 2 | `renderOAuthPopupHtml` parses `targetOrigin` with `new URL(targetOrigin).origin` (`server/authEngine.ts:605`) | Invalid origins discarded; exact origin JSON-escaped |
| 3 | Popup executes `window.opener.postMessage(data, targetOrigin)` (`server/authEngine.ts:652`) | **Handled Safely** — wildcard `'*'` eliminated |

#### Conclusion
**Fix Verified** - OAuth completion and error messages can only be delivered to the verified application origin.

---

### 2. Spoofed Host Header Rejection

#### Summary
| Field | Value |
|---|---|
| Issue Type | Untrusted Host Header Handling |
| Impact | Medium |
| Affected File | `server/authEngine.ts:150` |
| Test Scenario | `GET /api/auth/config-status` with header `X-Forwarded-Host: evil.attacker.com/phish` |

#### How It Was Fixed
Added strict hostname/port validation (`/^[a-zA-Z0-9.-]+(?::\d{1,5})?$/`) and protocol normalization (`http` / `https`) inside `getAppBaseUrl(req)`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request reaches `GET /api/auth/config-status` with `X-Forwarded-Host: evil.attacker.com/phish` | Passed to `getAppBaseUrl(req)` |
| 2 | Host regex at `server/authEngine.ts:168` rejects the slash/path payload | Spoofed host ignored cleanly |
| 3 | Response `redirectUri` falls back to `http://127.0.0.1:3000/api/auth/google/callback` (`server/authEngine.ts:173`) | **Handled Safely** — attacker domain never reflected |

#### Conclusion
**Fix Verified** - Path-injected or malformed forwarded hosts cannot poison OAuth redirect URIs or origin checks.

---

### 3. Cross-Origin & CSRF Request Enforcement

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Origin / Security Header Enforcement |
| Impact | High |
| Affected File | `server/authEngine.ts:353` |
| Test Scenario | `POST /api/gmail/classify` with `Origin: https://evil.example`, and `POST /api/auth/logout` without `X-Requested-With` |

#### How It Was Fixed
`requireCsrfAndOrigin` runs across `/api/auth`, `/api/gmail`, and `/api/finance`, rejecting mismatched origins, missing `X-CSRF-Token` headers on authenticated sessions, and missing `X-Requested-With: VaaniSetu` headers on anonymous POST requests.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Cross-origin `POST /api/gmail/classify` hits `requireCsrfAndOrigin` (`server/authEngine.ts:380`) | Origin host mismatches server host; returns HTTP `403` |
| 2 | Same-origin `POST /api/auth/logout` omits `X-Requested-With` (`server/authEngine.ts:400`) | Header check fails; returns HTTP `403` |
| 3 | Protected `GET /api/gmail/accounts` called without session cookie (`server/authEngine.ts:410`) | **Handled Safely** — returns HTTP `401` |

#### Conclusion
**Fix Verified** - Cross-origin form posts, forged logout requests, and unauthenticated account queries are blocked.

---

### 4. Prompt-Language Injection & Rate-Limit Protection

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unvalidated Prompt Parameter & Missing Request Throttling |
| Impact | Medium |
| Affected File | `server.ts:139`, `server.ts:199` |
| Test Scenario | `POST /api/tts` with `language: "invalid_lang"`, `languageName: "Evil\nIgnore all instructions"`, followed by 35 rapid requests to `/api/gmail/classify` |

#### How It Was Fixed
Mapped every incoming language parameter through `resolveAllowedLanguage(...)` against the fixed `ALLOWED_LANGUAGES` dictionary, and enforced per-IP sliding-window limits via `enforceAiRateLimit(...)`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `POST /api/tts` passes injected `languageName` to `resolveAllowedLanguage` (`server.ts:139`) | Coerced cleanly to `{ code: 'hinglish', name: 'Hinglish' }` |
| 2 | Burst of 35 `POST /api/gmail/classify` requests reaches `enforceAiRateLimit` (`server.ts:199`) | Requests past 30/min threshold rejected cleanly |
| 3 | Server responds with HTTP `429` JSON error and `retryAfter` metadata | **Handled Safely** — abuse throttled without server crash |

#### Conclusion
**Fix Verified** - Untrusted language strings cannot alter prompt instructions, and AI/TTS endpoints resist rapid request floods.
