// DEPLOY: T2S-PROD-20261212-004 | server.js: checkpoint piece4_telegram_cleanup (2026-12-12, Decision E 2026-12-09) — removed the dead PATCH /access-requests/:id route (used to sit near the FREE ACCESS REQUEST SYSTEM block) and, in Trading_Bot/trading_bot_v8.py, the 3 matching Telegram-callback branches (approve_req_/reject_req_/block_req_) that called it. Both were already unreachable: the checkpoint stage1_core_request_port (2026-12-05) comment above said this route was "UNCHANGED — trading_bot_v8.py calls it directly" and left it alone on that basis, but the very same 2026-12-05 change had already removed the old POST /submit-access-request route — the only thing that ever sent a Telegram button with approve_req_/reject_req_/block_req_ as its callback_data. With no button ever sent since, the 3 Python branches could never fire, and this route — their only caller — could never be reached either. Confirmed by exhaustive grep (2026-12-12) across server.js, trading_bot_v8.py, and every .html file in the project for these 3 strings as a value being sent: zero matches anywhere. Second, independent proof: the 3 branches' hardcoded x-t2s-secret: T2SMonitor2026 header predates the 2026-10-19 Finding B fix (T2S-PROD-20261019-003, below) that removed the public-key fallback from this exact route among 18 others — so even a stale pre-Dec-5 button tap would be rejected with 401 today. Free-access approve/reject/block now happens exclusively via the admin app's Requests tab (writes access_requests directly via /prod-sb) — untouched by this change. The outbound-only "new request arrived" Telegram notification (no buttons, inside POST /prod-submit-access-request) also untouched — Tushar confirmed 2026-12-12 it stays exactly as is. server.js's own handleCallback dispatcher (trade confirm/exit/SL, Admin PIN reset, live-mode toggle, kill switch) never had any approve_req_/reject_req_/block_req_ branches and is completely unaffected — this cleanup only ever existed in trading_bot_v8.py's separate Python callback handler. Codex-reviewed: checkpoint piece4_telegram_cleanup/pre (2 rounds, 1 blocker found and resolved — Decision E explicitly names this route by path in memory recorded 2026-12-09 — then withdrawn); checkpoint piece4_security_gate_check/pre (1 round, FINDING-NONE — independently confirmed this touches no other security gate: _executeSecretValid, PROD_SB_RULES, the universal OPTIONS/CORS handler, and the /track-event route immediately after the deleted block are all independently defined and unaffected); checkpoint piece4_telegram_cleanup/post (1 round — diff matches the approved plan, all 56 existing tests from Pieces 1-3 re-run and pass). Rollback: restore the deleted route block in server.js from server.js.bak_20261212_pre_piece4, and restore the 3 deleted branches in trading_bot_v8.py from trading_bot_v8.py.bak_20261212_pre_piece4.
// DEPLOY: T2S-UAT-20261120-001 | server.js: small_batch B4 — UAT-ONLY: /uat-admin-sb access_requests PATCH by id now also accepts block_reason 'removed' (admin Members → Remove access marks the newest approved request; owner-approved 20 Nov). The device-filtered PATCH rule is unchanged (still 'device' only). No other change; prod routes untouched. Rollback: restore the previous server_deploy.js (live copy saved before this release).
// DEPLOY: T2S-UAT-20261117-001 | server.js: activity_stage4 — UAT-ONLY: /uat-admin-sb may call two READ-ONLY UAT DB functions for the admin Activity screen: rpc/activity_overview {p_days 1|7|15} and rpc/activity_list {p_metric, p_days, p_key?} (strict shapes; functions locked from the public key; needs UAT/sql/20261117_activity_screen.sql). No table access added. Prod routes unchanged. Rollback: remove the two 'rpc/activity_*' entries from _UAT_ADMIN_RULES.
// DEPLOY: T2S-UAT-20261115-001 | server.js: stage3b — UAT-ONLY: (1) checkpoint session_24h: /uat-setup-pin and /uat-verify-pin count only sessions used in the last 24h toward the 2-device limit (initial check + recheck, both routes, via _uatFreshActiveSessions); this member's older (or no-timestamp) is_active rows are marked inactive first (best effort), also after a normal login on an already-registered device. (2) /uat-activity-status adds reapply_days (setting reapply_quick_days, default 30). Prod routes unchanged. Rollback: restore server.js.bak_20261115_pre_stage3b.
// DEPLOY: T2S-UAT-20261112-003 | server.js: activity_stage3 — UAT-ONLY: (1) savePass also calls DB rpc activity_clock_start (inactivity clock starts at a real PIN login for approved free members; login is not activity). (2) POST /uat-activity-status {token?}: settings numbers + member-facing activity list for anyone; own market days without activity (rpc activity_member_status) for a valid member pass. (3) Inactivity check every inactivity_check_minutes (DB setting) → rpc activity_inactivity_sweep on the UAT DB; counts FULL market days (Mon-Fri, not in market_holidays), default 5; pauses if the year's holiday list is missing. (3b) NEW OUTBOUND CALL (owner-approved 2026-11-12): read-only GET nseindia.com/api/holiday-master once a day from 15 Dec (next year) or when the current year is missing; saved to market_holidays; Telegram note via tgSend. (4) /uat-track-event reply adds engaged:true|false. Needs UAT/sql/20261112_activity_timers.sql. Prod routes, prod checkFreeAccessInactivity, /track-event, door rules unchanged. Rollback: restore server.js.bak_20261112_pre_stage3.
// DEPLOY: T2S-UAT-20261112-001 | server.js: activity_stage2 — UAT-ONLY additions: (1) _makeActivity(env) activity recorder (env = UAT DB now; same code wired to prod at release): member pass resolved server-side (in-memory, else hashed row in uat_auth_tokens) with fresh enabled/PIN/blocked/active-session checks (60s cache); action list + engagement flag from activity_actions table (5-min cache); details whitelisted; rate limits per IP and per member/device; 24h 'app' device blocks ignored; engagement sets member_activity_state.last_activity_at (server time). (2) Routes POST /uat-track-event and /uat-visitor-ping (503 without UAT private key). (3) Member pass hash also saved on /uat-verify-pin and /uat-setup-pin (fire-and-forget; login unchanged). (4) Nightly 04:30 IST rpc activity_nightly on the UAT DB. (5) /uat-admin-sb rules: access_requests reviewed_at/block_reason, audit access_unblocked, device_blocks scope/blocked_until (<=30 days), read-only activity tables. Prod routes, /track-event, /uat-member-sb and /uat-sb unchanged. Rollback: restore server.js.bak_20261112_pre_stage2.
// DEPLOY: T2S-UAT-20261110-001 | server.js: UAT admin login separated from production (checkpoint uat_admin_login, owner-approved plan 2026-11-10). NEW UAT-only routes /uat-admin-verify-pin, /uat-admin-pub (lock_status), /uat-admin-sb (admin data door, exact action/field rules). UAT DB only, via new env UAT_SUPABASE_SERVICE_KEY (no anon fallback; all three routes return 503 until it is set). UAT admin passes stored hashed in uat_auth_tokens (8h, max 2 devices, never accepted by prod routes). Admin list, PIN hash and lock live only in the locked uat_admins table (no anon access). No public set-PIN route in UAT: owner sets/resets the UAT PIN hash in the UAT DB (hash made locally with Trading_Bot/make_uat_admin_pin_hash.cjs). No Telegram from UAT. Existing /uat-sb now strips pin_hash/admin_pin_hash from every reply. Prod routes, prod admin PIN routes, _issueAdminToken, _executeSecretValid, /prod-sb untouched. Needs UAT SQL UAT/sql/20261110_uat_admin_login.sql before use. Rollback: restore server.js.bak_20261110_pre_uat_admin.
// DEPLOY: T2S-UAT-20261029-001 | server.js: /uat-setup-pin — post-"Reset PIN" device lock (checkpoint pin_reset_device_lock, Codex-reviewed 2 rounds, no unresolved blockers). If a member has any historical login_success audit_log row (any device), this is a post-reset re-setup, not first-time signup — the calling device must itself have a prior login_success row for this member, else rejected with {deviceNotRegistered:true}. First-time signup (zero history for the member) is unaffected, still allowed from any device. Scoped deliberately to admin's "Reset PIN" action only (pin_hash=null) — NOT admin's "Unlock" action (handleUnlock in admin_uat.html only clears locked_until/failed_attempts_today, PIN stays intact, member still needs the real PIN regardless of device; Tushar's explicit call, 2026-10-29, no new restriction wanted there beyond the existing 2-device limit). Audit_log used (not sessions.is_active) because admin's "Reset PIN" action clears is_active for every device, so by the time this check runs it can no longer tell the real registered device from an impostor — audit_log rows are untouched by that reset. Fails CLOSED: if the audit_log lookup itself errors (non-array response), rejects rather than proceeding as if no history exists. Bundled fix (Codex-found side-bug): the 2-device active-session-limit check now runs BEFORE the pin_hash write, not after — previously a limitReached rejection left the member with no PIN and no way to retry (pin_hash was already saved). Also added the matching login_success audit_log write to /uat-setup-pin's own success path (previously only /uat-verify-pin wrote this event), so a first-time-setup device is correctly recognized as "has logged in before" if this member is ever reset in the future. Companion: UAT/login_uat.html (lockout countdown, same date). Rollback: restore the pre-20261029 /uat-setup-pin block (member lookup → immediate pin_hash PATCH → allActive check → session reactivate/insert → recheck → token) and remove the two new checkpoint comment blocks + the new login_success audit_log write.
// DEPLOY: T2S-PROD-20261021-002 | server.js: Admin PIN server-side (checkpoint admin_pin_server / admin_pin_server_shipdecision, Codex-reviewed 2+2 rounds, both clean/withdrawn). The admin app's own unlock PIN (admin.html/admin_uat.html) moves from pure client-side PBKDF2 compare against localStorage.t2s_pin to server-verified bcrypt against a new members.admin_pin_hash column (scoped to is_admin=true; Tushar added the column manually — not a schema change made by this session). New endpoints POST /admin-setup-pin (atomic conditional admin_pin_hash IS NULL, same pattern as /uat-setup-pin) and POST /admin-verify-pin (bcrypt compare; in-memory CAS wrong-attempt counter via _adminPinAttempts; 3 wrong → writes the existing keep_alive_log admin_pwa_locked row + fires the existing Telegram Reset-PIN alert via the new shared sendAdminLockAlert() helper, which /admin-alert now also calls instead of duplicating the message). On success, issues a random 8-hour session token (_issueAdminToken, crypto.randomBytes) instead of the real EXECUTE_SECRET — the master secret is never transmitted by this flow. All 20 existing EXECUTE_SECRET-only inbound gates now call the new _executeSecretValid(secret) helper (secret === process.env.EXECUTE_SECRET || isValidAdminSessionToken(secret)) instead of a direct !== comparison — additive only, nothing removed. Device-slot registration (_registerAdminDeviceSlot) mirrors admin.html's registerAdminSession() exactly (same keep_alive_log admin_session_<deviceId> rows, same 2-device evict-oldest rule) so the token map can never exceed 2 live entries; evicting a slot also revokes that device's token. Both existing Telegram reset paths (admin_pin_reset_confirm callback, /unlock_admin command) now also call _adminPinFullReset() — nulls admin_pin_hash AND wipes every outstanding token, so a PIN reset can't leave an old token still working. Client changes (Trading_Bot/index.html, UAT/admin_uat.html — both ship together, same local-PIN code in both): checkPin()/saveNewPin() call the new endpoints instead of local PBKDF2; on success, the returned sessionToken is saved to the SAME localStorage key (t2s_execute_secret) the ~18 existing admin-action call sites already read — zero changes needed to any of them. hashAdminPin() removed from both client files (no longer called). Known, accepted limitation (Tushar's explicit decision 2026-10-21, after 2 Codex rounds each on admin_pin_server and admin_pin_server_shipdecision): these endpoints cannot verify the caller already passed the existing TOTP layer, because that layer has never had server-side session tracking either (purely browser-remembered via t2s_admin_session_exp) — same category as the already-parked "no real per-caller login/token system" item, not a new gap. Rollback: revert the 20 _executeSecretValid( calls back to their literal !secret||secret!==process.env.EXECUTE_SECRET form; remove the admin PIN block (constants through sendAdminLockAlert helper) and the /admin-verify-pin+/admin-setup-pin route block; revert /admin-alert to its inline message; revert the two Telegram reset paths to drop the _adminPinFullReset() calls; revert checkPin()/saveNewPin()/hashAdminPin() in both client files.
// DEPLOY: T2S-PROD-20261021-001 | server.js: Finding C REGRESSION FIX — the 2026-10-20 allowlist (T2S-PROD-20261020-001) broke "Send to Members" within a day because its investigation only matched backtick-quoted sbFetch calls and missed every single-quoted sbPost('posts',...) call site (the actual way every create/POST action in this codebase is written). Re-investigated with a quote-agnostic search across all 4 consumer files. Fixes: PROD_SB_RULES.posts and UAT_SB_RULES.members/posts now include POST; UAT_SB_RULES gained 3 entire tables missed in the first pass (feature_flags, audit_log, device_blocks). Also fixed a new near-miss found while correcting this: _sbProxyBlocksIsAdmin now checks `is_admin === true` instead of mere key presence — the real "add member" feature explicitly sends `is_admin:false` as a safe default, which the original presence-check would have wrongly blocked too, once POST was allowed. Verified: 32 checks replayed against the actual extracted functions — the exact call that broke prod now succeeds, is_admin:false now succeeds, is_admin:true (any context) still correctly blocked, every previously-verified real call site and every attack shape re-confirmed. Codex not re-reviewed for this hotfix (same checkpoint's methodology already approved twice; this is a correction to the investigation's completeness, not a new design). Rollback: revert PROD_SB_RULES.posts to ['GET','PATCH'], UAT_SB_RULES to its 2026-10-20 shape (drop feature_flags/audit_log/device_blocks, drop POST from members/posts), revert _sbProxyBlocksIsAdmin to the hasOwnProperty check — note this restores the regression.
// DEPLOY: T2S-PROD-20261020-001 | server.js: Finding C fix — /prod-sb and /uat-sb no longer forward ANY {table,method} to Supabase using the service-role key (which bypasses every RLS rule already built this project). Added PROD_SB_RULES/UAT_SB_RULES table+method allowlists (6 tables for /prod-sb: members/sessions/posts/post_shares/push_subscriptions/read_receipts; 5 for /uat-sb: members/sessions/posts/access_requests/keep_alive_log — UAT's member-facing files bypass /uat-sb entirely via a separate anon-key path, not part of this fix), built from an exhaustive grep of every real sbFetch/sbGet/sbPatch/sbPost call site across login.html, index.html, Trading_Bot/index.html, UAT/admin_uat.html. Field-level restriction is a BLOCKLIST (is_admin only, the one field with zero legitimate call site anywhere and the single most severe possible abuse) rather than a full allowlist — investigation surfaced 3 previously-missed legitimate fields across 3 passes (tour_completed, acquisition_source, sessions.pin_hash on POST — prod's PIN setup flow still writes this directly), proving an exact field allowlist was too fragile to build safely. Any request for an unlisted table, an unsupported method on a listed table, or an is_admin write → 403. Verified: replayed all ~45 real call-site shapes found during investigation against the actual extracted functions — 100% allowed; separately verified unknown-table/wrong-method/is_admin-write attack shapes are all rejected. Codex-reviewed (2 rounds on checkpoint prodsb_allowlist, no unresolved blockers — one round caught that the original investigation had missed admin.html's own use of /prod-sb entirely). Does NOT solve the deeper residual (anyone who knows a specific mobile number can still look it up via the now-narrower members GET — no auth/token system exists to close that; tracked separately). Rollback: remove the _sbProxyAllowed/_sbProxyBlocksIsAdmin calls from both /uat-sb and /prod-sb handlers (2 call sites) and the PROD_SB_RULES/UAT_SB_RULES/_sbProxyTable/_sbProxyAllowed/_sbProxyBlocksIsAdmin block.
// DEPLOY: T2S-PROD-20261019-003 | server.js: Finding B fix — public control key (T2SMonitor2026, hardcoded in page source, guarding 18 endpoints) removed. All 18 checks migrated to EXECUTE_SECRET-only via x-t2s-secret header (no public fallback) — same pattern already used by /execute: chart-analyse, market-holiday (was a JSON body field, now header), debug-scrip, reload-scrip, push-uat-to-prod, market-force, http-update (incl. the server's own self-call in applyBugFix), set-high, schedule-dummy-likes, active-contracts-for-ltp, test-nse-chain, test-cmp, test-ltp, report-issue, send-push, access-requests PATCH. The 12 that used a URL query string (?key=) now use a header instead (query strings can end up in infrastructure logs; headers typically don't). Both /refresh-contracts handlers (GET+POST) have the key check REMOVED ENTIRELY (Tushar's explicit decision) — non-destructive route, also called from the member-facing app which has no access to the admin secret. Finding C (/prod-sb, /uat-sb proxy headers) is explicitly NOT part of this fix — parked as its own separate, larger task (needs a real request allowlist inside the proxy, not a key swap). Companion client changes: Trading_Bot/index.html, UAT/admin_uat.html, index.html, UAT/uat.html — all updated to send the new header; Tushar's own /http-update and /market-force terminal commands also need `-H "x-t2s-secret: $EXECUTE_SECRET"` instead of `?key=...` going forward. Codex-reviewed (2 rounds, clean, no unresolved blockers). Rollback: revert each check back to `!== 'T2SMonitor2026'` (or the OR-fallback for chart-analyse/send-push/access-requests), restore the two /refresh-contracts key checks, revert the applyBugFix self-call, revert the 7 renamed comment lines back to their `?key=T2SMonitor2026` wording.
// DEPLOY: T2S-PROD-20261018-003 | server.js: Finding K fix — POST /logout-kotak was zero-auth (anyone could kill the live Kotak session/price feed for all members, no credential needed). Added the same EXECUTE_SECRET-only guard already used by /execute, /push-trades, etc. (`!_executeSecretValid(secret)` → 401) before the existing session-clearing logic, which is otherwise unchanged. Companion client change: disconnectKotak() in admin.html (T2S-PROD-20261018-003) and admin_uat.html (T2S-UAT-20261018-002) now sends x-t2s-secret from the already-existing localStorage t2s_execute_secret. Codex-reviewed (2 rounds, clean). Rollback: remove the 5-line guard block from /logout-kotak; revert both disconnectKotak() calls to no headers object.
// DEPLOY: T2S-PROD-20261018-002 | server.js: Finding F fix — removed the unauthenticated GET /access-requests route (leaked up to 200 members' mobile/name/tier/free-access-block status to anyone, no auth). Also removed its now-unused _DISABLE_ACCESS_REQUESTS_GET flag constant. Zero client callers anywhere in the project (member PWA, admin PWA, UAT files) — confirmed by exhaustive search; admin review reads/writes access_requests directly via Supabase, not through this route. Sibling PATCH /access-requests/:id (used only by trading_bot_v8.py, localhost-only call) is untouched, as is the shared _send503 helper (still used by ~10 other routes). Codex-reviewed (1 round, clean, FINDING-NONE). Affects prod and UAT both (shared server.js) — this route never had a UAT-only variant. Rollback: re-add `const _DISABLE_ACCESS_REQUESTS_GET = !!process.env.DISABLE_ACCESS_REQUESTS_GET;` near the other _DISABLE_* constants, and re-add a `GET /access-requests` block (query: `access_requests?select=id,status,block_reason,rejection_count,last_rejected_at,created_at,reviewed_at,member_id(id,mobile,name,tier,free_access,free_access_blocked)&order=created_at.desc&limit=200`, optional `&status=eq.<filter>`) before the `/storage-status` route — no separate backup file was made for this specific change; this comment is the full rollback spec.
// DEPLOY: T2S-UAT-20261018-001 | server.js: PIN hashing fix (Finding O, checkpoint pin_hash_consolidated) — UAT scope only. (1) bcryptjs dependency added (package.json). (2) sbFetchUat()/sendPushToMemberUat() — UAT-Supabase variants of the existing sbFetch/sendPushToMember helpers. (3) Two new endpoints: POST /uat-verify-pin and POST /uat-setup-pin — bcrypt compare/hash + lazy legacy-SHA256 migration happen entirely server-side; pin_hash is never included in any response body. Lockout (3 wrong/30min) is now DB-enforced via compare-and-swap counter updates, not client-trusted; a never-registered device locks only itself (Tushar's explicit decision, 2026-10-18 — never let a stranger who merely knows a mobile number lock out the real member), while a previously-registered device locks the whole account and triggers a push notification to the member's other active devices. PIN setup uses an atomic conditional UPDATE (`pin_hash IS NULL`) so exactly one caller can win a given setup. No static-key gate (rate-limited 20/5min per IP instead, same as /knowledge-ask's pattern) — matches governance that a login/setup endpoint can't require a credential that doesn't exist yet. (4) Daily (4:30 AM IST) cleanup of never-successfully-logged-in locked session rows after 15 days; audit_log kept permanent, untouched. Companion: UAT/login_uat.html, UAT/uat.html. Rollback: remove the /uat-verify-pin+/uat-setup-pin block, sbFetchUat/sendPushToMemberUat, the _pinRate/PIN_WEAK_LIST/_pin* helpers, the cleanupStalePinLocks block, and the bcryptjs import; revert package.json.
// DEPLOY: T2S-PROD-20261016-001 | server.js: SENSEX Kotak token fix — INDEX_TOKENS.SENSEX and SPOT_TOKENS.SENSEX changed from instrument_token '1' to '51' (correct Sensex token per Kotak reference table). NIFTY/BANKNIFTY unchanged. Rollback: restore server.js.bak_20261016_presensex, push_pwa.py, wait 5 min or /http-update.
// DEPLOY: T2S-PROD-20261011-005 | server.js: Overnight/positional trades get the automatic SL check on day 2+ (checkpoint overnight_sl) — (1) new sbOvernightOpenPosts(todayStartIso): trade_alert posts from the 7 days BEFORE today's `since` boundary (sent_at gte/lt, contiguous with today's query), kept only if sbContractStillActive() — the same rule refreshActiveContracts uses for live-price tracking; never throws (error → []). (2) checkSupabaseSLs(): posts = today's posts (query unchanged) + carried-over open posts; reply select unchanged (no sent_at, so today's 'not holding overnight' handling is unchanged). R1/R2/S2/SELL logic and messages unchanged; gap-down opens post the SL level (R2, Tushar decision). checkSupabaseTriggers and checkResolveAlert stay today-only. Rollback: restore server.js.bak_20261011_preovernight (T2S-PROD-20261011-004), push_pwa.py, wait 5 min, /http-update.
// DEPLOY: T2S-PROD-20261011-004 | server.js: SL memory survives VM restart (checkpoint sl_restart_persist) — (1) new _slMapsDate (IST date of the market-hours check that last reset the SL maps), separate from _sbAlertDate. (2) checkSupabaseSLs(): daily reset split — alert bookkeeping line unchanged; _slMinPerPost/_slLevelPerPost reset on their own `_slMapsDate !== today` line. (3) saveState(): also saves slMinPerPost/slLevelPerPost/slDate=_slMapsDate (same atomic write). (4) loadState(): restores BOTH SL maps only when slDate === today IST (both needed — restoring the min alone would be wiped by S2's first-appearance reset). (5) Saves: once per 5s LTP cycle when an SL min changed; once per SL check when a level changed or a min was reset. R1/R2/S2 logic, SELL logic and messages unchanged. Rollback: restore server.js.bak_20261011_presl (T2S-PROD-20261011-003), push_pwa.py, wait 5 min, /http-update; extra state.json fields are ignored by old code.
// DEPLOY: T2S-PROD-20261011-003 | server.js: market.json stale fix (checkpoint market_json_stale) — Root cause: VM GitHub pushes of market.json silently failing since 14 Aug (PUT response never checked) + startup trusted the GitHub file → every restart served weeks-old prices outside market hours. (A) pushMarketToGitHub(): checks GET/PUT responses; failures recorded in _ghMarketPushStatus (HTTP status/message only, never the token) + one tgAlert per IST day. (B) market_snapshot.json: VM's own copy of the latest REAL snapshot, atomic write, never overwritten by older data; saved in runMarketScraper (real prices only) and the two movers-correction paths. (C) Startup loads the local snapshot first; GitHub copy used only if newer; _lastRealPriceTs seeded from the loaded snapshot so all-sources-down never relabels old prices as 'now'. (D) /debug: ghMarketPush + marketSnapshotLocal fields. (E) Startup outside market hours runs runMarketScraper(true) once to fetch closing prices. Rollback: restore server.js.bak_20261011_premarket (T2S-PROD-20261011-002), push_pwa.py, wait 5 min, /http-update; market_snapshot.json is ignored by old code.
// DEPLOY: T2S-PROD-20261011-002 | server.js: Trigger memory survives VM restart (checkpoint trigger_restart_persist) — (1) new _trigMapsDate (IST date of the market-hours check that last reset the trigger maps), kept separate from _sbTrigAlertDate. (2) checkSupabaseTriggers(): daily reset split — alert bookkeeping line unchanged; trigger maps reset on their own `_trigMapsDate !== today` line. (3) saveState(): also saves trigMaxPerPost/trigMinPerPost/trigDate=_trigMapsDate; write is now atomic (state.json.tmp + rename) and write errors are logged (were silently swallowed). (4) loadState(): restores trigger maps only when trigDate === today IST (pre-open ticks and previous days never restored). (5) fetchKotakOptionLTPs(): one saveState per 5s cycle when a per-post max/min changed. Rollback: restore server.js.bak_20261011_prerestart (T2S-PROD-20261011-001), push_pwa.py, wait 5 min, /http-update; extra state.json fields are ignored by the old code.
// DEPLOY: T2S-PROD-20261011-001 | server.js: Trigger race fix (checkpoint trigger_race_fix) — (1) _trigMaxPerPost{} / _trigMinPerPost{} globals added, keyed by postId (mirrors _slMinPerPost, T2S-PROD-20260917-001). (2) fetchKotakOptionLTPs(): each LTP tick updates per-postId max/min. (3) checkSupabaseTriggers(): trigger uses effectiveCmp = max(cmp, per-post max) for BUY / min(cmp, per-post min) for SELL — a touch of entry that reverts within the 30s check window now triggers. (4) Daily reset of both maps alongside _sbTrigAlertedToday. Also ships /market-force (staged 26 Sep, never loaded on VM). Root cause: 9 Oct NIFTY 22450 PE hit 118.05 > entry 117 but 30s check saw 109.65 → no '✅ triggered' post. Rollback: remove the two globals, the 6-line tracking block in fetchKotakOptionLTPs, the two resets, and restore `const triggered = isSell ? (cmp <= entry) : (cmp >= entry);`.
// DEPLOY: T2S-PROD-20260917-001 | server.js: Per-postId session minimum LTP for reliable SL breach detection — (1) _slMinPerPost{} global added: keyed by postId (not instrument-strike), never reset when new trade posted for same instrument. (2) fetchKotakOptionLTPs(): on each LTP tick, updates _slMinPerPost[c.postId] = Math.min(existing, ltp). (3) checkSupabaseSLs(): for BUY trades, uses Math.min(currentCMP, _slMinPerPost[post.id]) as effectiveCmp — breach detected if CMP was EVER below SL this session, not just right now. SELL trades unchanged. (4) Daily reset: _slMinPerPost cleared alongside _sbSlAlertedToday. Root cause: CMP briefly dipped below SL, recovered before 30s check ran; new trade posting reset _optionLows[key].low=undefined; checkSupabaseSLs saw currentCMP=172>SL=155, posted nothing; trade re-evaluated as ACTIVE. Rollback: remove _slMinPerPost var; remove 5-line update block in fetchKotakOptionLTPs; revert checkSupabaseSLs breach block to original 4 lines; revert daily reset line.
// DEPLOY: T2S-PROD-20260904-002 | server.js: Prod deploy gate. (1) import { createHmac } from 'crypto' added. (2) TOTP_DEPLOY_SEC constant from env. (3) verifyTOTP() — RFC 6238 TOTP in pure Node.js, checks ±1 window for clock drift, anti-replay via _usedTOTP Map. (4) POST /deploy-auth — verifies TOTP, returns {ok:true} on success, 401 on wrong/reused code, 503 if secret not configured. push_pwa.py calls this before any prod push. Rollback: remove createHmac import; remove TOTP_DEPLOY_SEC + _usedTOTP + verifyTOTP block; remove POST /deploy-auth block.
// DEPLOY: T2S-PROD-20260904-001 | server.js + login.html + index.html: Prod Supabase key moved server-side via /prod-sb proxy. server.js: PROD_PROXY_SEC constant added; POST /prod-sb endpoint added (mirrors /uat-sb — auth via x-t2s-prod header, forwards to SB_URL/SB_KEY). login.html: SUPABASE_URL/KEY removed; sbFetch() rewired to POST /prod-sb. index.html: SUPABASE_URL/KEY removed; sbFetch() rewired to POST /prod-sb; Realtime WebSocket keeps hardcoded _RT_WSS/_RT_KEY (WS can't be HTTP-proxied — read-only subscribe). Also add PROD_PROXY_SECRET set via .env to VM .env (optional — default is hardcoded). Rollback: restore SUPABASE_URL/KEY in both HTML files; revert sbFetch() to direct Supabase fetch; remove /prod-sb block from server.js; remove PROD_PROXY_SEC constant.
// DEPLOY: T2S-PROD-20260902-001 | server.js: Day-after-expiry CMP fix — refreshActiveContracts() expiry past-check now falls back to nextRaw when currentRaw is stale (Kotak scrip master slow to roll after expiry). Previously: all "Weekly" contracts skipped on day after expiry → activeContracts empty all day → no CMP. Fix: `const expiry` → `let expiry`; when expDate < todayIST, try _expiryDates[instr].nextRaw; if nextRaw is valid (future date), use it and continue tracking; if no valid nextRaw, skip as before. Rollback: revert `let expiry` back to `const expiry`; remove the nextRaw fallback block; restore original single-line `console.warn + return`.
// DEPLOY: T2S-PROD-20260830-001 | server.js: Stop [HIGH/LOW/CLOSEPRICE] posting for closed trades. (1) sbContractStillActive(post,replies): new helper — returns false when sbTradeFullyExited() is true (SL hit, explicit exit, "not holding overnight" + market closed), OR when no explicit overnight-hold signal is present and it is past 3:30 PM IST / last real activity was on a previous day (Option A intraday default). Mirrors isTradeFullyClosed() logic from member PWA. (2) refreshActiveContracts(): select now includes sent_at; batches a reply fetch for all post IDs after loading posts; calls sbContractStillActive() before pushing each contract — skips inactive trades; after building new contracts list, prunes stale entries from _optionHighs/_optionLows (previous-day closed trades only — today's entries preserved so saveOptionHighsToSupabase can post [HIGH:X] at 3:35 PM). Rollback: remove sbContractStillActive function; revert select to id,content; remove replyMap/postDateMap block; remove sbContractStillActive guard in posts.forEach; remove _optionHighs/_optionLows pruning block.
// DEPLOY: T2S-PROD-20260815-002 | server.js: Push notification dedup + tier-aware content. (1) postId-based persistent dedup (_pushSentMap + .push_sent.json) — each postId pushed exactly once, survives VM restarts; body dedup kept as fallback when no postId. (2) Per-member dedup removed — all subscribed devices receive notification (previously only 1 device per member, causing missed notifications). (3) Tier-aware body — paid members see full message, free members see reference only (e.g. "📊 Trade Alert — Open app to view"). (4) Disabled members skipped. (5) Unique tag per post (t2s-post-{postId}) so multiple posts don't collapse each other. Rollback: remove _pushSentMap/PUSH_SENT_FILE/savePushSent block; revert /send-push endpoint to previous version (see T2S-PROD-20260715-009 rollback notes).
// DEPLOY: T2S-PROD-20260805-001 | server.js: GET / response now includes kotakLtpRunning field — Admin PWA dot logic reads this to show green when LTP poll is active, even if session age check reports loggedIn:false. One new field added to GET / JSON response. No other endpoint, logic, or calculation touched. Rollback: remove kotakLtpRunning line from GET / res.end() block.
// DEPLOY: T2S-PROD-20260731-001 | server.js: Phone emergency commands — /pwa and /reset-high. (1) /pwa: clean PWA health snapshot via Telegram — shows scraper status, Kotak session, all tracked contracts with live CMP, session high/low, and LTP age (⚠️ if stale >30s). Zero new data sources — reads _activeContracts, _optionChain, _optionHighs, _optionLows, _optionChainTs, _marketScraperInterval. (2) /reset-high NIFTY 24250 PE: resets _optionHighs[key] and _optionLows[key] for a specific contract from Telegram, preserves postId, calls saveState(). Returns usage hint on bad input. Both commands are purely additive — no existing command modified. Rollback: remove the /pwa block (lines 2809–2838) and /reset-high block (lines 2840–2857) from handleMessage().
// DEPLOY: T2S-PROD-20260730-003 | server.js: Trade identity engine — permanent fix for session high/low bleeding across trades with the same strike. (1) refreshActiveContracts(): postId-change detection — when a new trade is posted for the same instrument-strike-type key, _optionHighs[key] and _optionLows[key] are reset to zero; the null guard means server restarts (where postId is null from state.json restore) do NOT trigger spurious resets. (2) _latestMarketData snapshot: optionHighsPostIds added — member PWA now receives {liveCmpKey → postId} map alongside optionHighs, enabling client-side postId gating. Rollback: remove the RC-1 FIX block in refreshActiveContracts (12 lines); remove optionHighsPostIds line from _latestMarketData snapshot.
// DEPLOY: T2S-PROD-20260729-001 | server.js: [CLOSEPRICE:X] permanent fix — (1) fetchKotakOptionLTPs() now stores last:ltp on _optionHighs[key] alongside high (tracks most-recent option LTP, not just session peak); (2) saveOptionHighsToSupabase() now posts [CLOSEPRICE:last] for every active contract at 3:35 PM — member PWA uses this as exit price for remaining qty when no explicit exit follow-up was posted; safe to post even on fully-exited trades (PWA only uses it for remaining un-exited qty). Rollback: remove last:ltp from _optionHighs assignment; remove the [CLOSEPRICE:X] posting loop in saveOptionHighsToSupabase.
// DEPLOY: T2S-PROD-20260727-001 | server.js: Wrong-contract CMP fix (root cause: unordered Supabase query + stale scrip master on expiry day). Fix 1: refreshActiveContracts() query now adds &order=sent_at.desc so newest post wins the dedup (was undefined order — oldest post, possibly expired, won first). Fix 2: resolved expiry is validated against today's IST date — if in the past, contract is skipped with a warning (prevents tracking expired contracts even if dedup fails). Fix 3: staleness detection now also triggers scrip master re-download (was only refreshing contracts — useless if the token map has yesterday's expired contract tokens). Fix 4: scheduleExpiryDayRefresh() added — fires every Tuesday at 9:10 AM IST to pre-download fresh scrip master before market open (prevents stale token issue when trade posted before TOTP login). Rollback: remove &order=sent_at.desc from query, remove expiry past-check block, remove _scripMasterTs=0 line in staleness handler, remove scheduleExpiryDayRefresh function and its call.
// DEPLOY: T2S-PROD-20260722-001 | server.js: LTP staleness detection + auto-recovery — added _optionChainTs{} var tracking last-good-fetch timestamp per contract key; inside fetchKotakOptionLTPs() if(ltp>0) block now stamps _optionChainTs[key]=Date.now(); post-loop staleness check: if any active contract's timestamp missing or >2min old, resets _activeContractsTs=0 and calls refreshActiveContracts() for self-recovery within one 5s tick; _ltpZeroSince alert now treats stale-but-non-empty as effectively dry (separate reason logged). Rollback: remove _optionChainTs var, remove _optionChainTs[key]=Date.now() stamp, remove staleness detection block (lines 1450-1468), revert _effectivelyDry logic in alert block.
// DEPLOY: T2S-PROD-20260721-001 | server.js: Session LOW tracking for SELL trades — added _optionLows var; refreshActiveContracts() now parses action (BUY/SELL) from post content; fetchKotakOptionLTPs() tracks low alongside high for all contracts; saveOptionHighsToSupabase() now also posts [LOW:X] follow-up for SELL contracts at 3:35 PM; loginKotak() resets _optionLows on new day; saveState()/loadState() persist/restore lows same as highs. Rollback: remove _optionLows var, remove action parse in refreshActiveContracts, remove low tracking block in fetchKotakOptionLTPs, revert saveOptionHighsToSupabase to single highs loop, revert loginKotak reset, revert saveState/loadState.
// DEPLOY: T2S-PROD-20260720-005 | server.js: Scraper 9:15 false alarm fix — _scraperRanTodayIST tracks first start of day. Periodic check now sends calm ✅ message on normal 9:15 start instead of ⚠️ alarm (which was designed for mid-session crashes only). Mid-session unexpected stop still sends ⚠️. Rollback: remove _scraperRanTodayIST var + stamp in startMarketScraper, revert periodic check if/else-if block back to single if(!_scraperStopAlerted) block.
// DEPLOY: T2S-PROD-20260720-004 | server.js: Static index prices fix — Fix 1: fetchKotakIndexLTP() parsing now handles d.data as plain object (gw-napi returns object for spot indices, array for options — old code fell back to d as item, d.ltp=undefined → null → freeze). Fix 2: runMarketScraper() lastUpdated now reflects _lastRealPriceTs (last cycle with ≥1 live price) not Date.now() — makes PWA 5-min ⚠ stale warning accurate when all sources fail. Added STALE log line when falling back to cached values. Rollback: remove _lastRealPriceTs var, revert fetchKotakIndexLTP item line to original Array.isArray ternary, revert lastUpdated to new Date().toISOString(), revert console.log.
// DEPLOY: T2S-PROD-20260720-001 | server.js: CMP wrong value fix — Fix 1: refreshActiveContracts() dedup now ignores expiry (was per-expiry, caused same strike/type with different expiry labels to both enter _activeContracts → loop wrote wrong contract's LTP under correct key). Fix 2: _latestMarketData.optionLTPs snapshot moved to after the for...of loop in fetchKotakOptionLTPs() (was inside loop → partial poisoned snapshots served mid-cycle). Rollback: revert dedup line to include &&c.expiry===expiry, move optionLTPs/optionHighs snapshot back inside if(ltp>0) block.
// DEPLOY: T2S-PROD-20260715-009 | server.js: per-member dedup in /send-push — max 1 notification per member_id (keeps most-recently-used subscription). Both CUG and broadcast queries now fetch member_id+order by last_used.desc. Rollback: remove _seenMembers/_finalSubs block, change _finalSubs.map back to _dedupedSubs.map, revert select queries to not include member_id.
// DEPLOY: T2S-CUG-20260716-001 | server.js: /refresh-contracts endpoint added — bypasses 60s throttle so new trade CMP starts immediately. Rollback: remove the /refresh-contracts block.
// DEPLOY: T2S-PROD-20260715-008 | server.js: CUG push URL changed to uat.html#updates (was index.html#updates — wrong PWA for CUG testing). Rollback: revert url override line.
// DEPLOY: T2S-PROD-20260715-007 | server.js: endpoint dedup in /send-push — before sending, filter subs to unique endpoints only. Prevents multiple pushes when same device has registered multiple subscription rows in DB. Applies to both CUG and broadcast paths. Rollback: remove the _seenEps dedup block and change _dedupedSubs back to subs.
// DEPLOY: T2S-PROD-20260715-006 | server.js: CUG mobile lookup — encode + as %2B in Supabase URL (+ in query string = space, caused 0 CUG members found → no push sent). Rollback: revert .replace(/\+/g,'%2B') to .join(',').
// DEPLOY: T2S-PROD-20260715-003 | server.js: CUG routing — /send-push now routes audience=cug_test posts only to CUG_MOBILES devices. CUG_MOBILES=['+918888888888']. All other audiences unchanged. Rollback: remove CUG_MOBILES constant + cug_test branch in /send-push.
// DEPLOY: T2S-PROD-20260714-007 | server.js: dummy likes made organic — 25% posts get 0 likes, 1–6 likes when fired (skewed towards 1–3 via random×random), first like 1–20 min after post, each subsequent 1–15 min apart. No fixed window, no predictable count.
// DEPLOY: T2S-PROD-20260714-004 | server.js: POST /schedule-dummy-likes?key=T2SMonitor2026 — accepts {postId}, schedules 5-8 staggered setTimeout PATCHes to posts.dummy_likes over 3-45 min. Zero impact on existing routes. Rollback: remove the /schedule-dummy-likes block (lines after /set-high endpoint).
// DEPLOY: T2S-PROD-20260708-003 | server.js: Telegram notification storm fix — removed tgAlert from isSessionValid() (was firing every 5s on expired session), removed self-resetting guard, reset guard on fresh TOTP login
// DEPLOY: T2S-PROD-20260708-004 | server.js: CMP fix — active contracts window 3→7 days (was missing Jul 1-5 trades); LTP HTTP errors now logged (were silent); added /test-cmp (dummy LTP endpoint for UAT testing) and /test-ltp (live Kotak LTP diagnostic per contract)
/**
 * Trade2Spend Algo Bot — server.js v5.0
 * Runs on VM via PM2. No Redis — in-memory state with file backup.
 * Uses only: node-fetch, dotenv (already installed), and Node built-ins.
 *
 * Required in .env:
 *   TELEGRAM_TOKEN, TELEGRAM_CHAT_ID
 *   NEO_ACCESS_TOKEN, NEO_MOBILE, NEO_ID, NEO_MPIN
 *   PORT (optional, defaults to 3000)
 */
import dotenv from 'dotenv';
dotenv.config({ path: '/home/trade2spend/t2s-bot/.env' });
import http from 'http';
import https from 'https';
import fetch from 'node-fetch';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { exec } from 'child_process';
import { createHmac } from 'crypto';
import bcrypt from 'bcryptjs';
import { createRequire } from 'module';
const __dirname  = path.dirname(fileURLToPath(import.meta.url));
// checkpoint uat_trade_unlock_require_fix (2026-11-28) — package.json has "type": "module",
// so this whole file runs as an ES module, where the plain `require` used below (line ~360,
// loading trade_unlock_shared.js) never existed as a global in the first place — it has
// been throwing "require is not defined" on every single startup since that code was
// written (2026-10-25), unrelated to tonight's deploys or any PM2/Node-version issue (all
// ruled out live). createRequire() is Node's standard, documented way to get a working
// require() inside an ES module, for loading a plain CommonJS/UMD file like this one.
const require = createRequire(import.meta.url);
const STATE_FILE   = path.join(__dirname, 'state.json');
const HOLIDAY_FILE = path.join(__dirname, '.holiday_state.json');

function redactPostForFreeMember(post, tier) {
  if (tier === 'paid') return post;
  const refs = {
    trade_alert:   '📊 Trade Alert — Open app to view',
    follow_up:     '📊 Trade Update — Open app to view',
    market_update: '📈 Market Update — Open app to view',
    general:       '💬 New Message — Open app to view'
  };
  return { ...post, content: refs[post.post_type] || '🔔 New Update — Open app to view' };
}
const PORT       = process.env.PORT || 3000;

// ── ENV ──────────────────────────────────────────────────────────────────────
const BOT_TOKEN    = process.env.TELEGRAM_TOKEN;
const CHAT_ID      = process.env.TELEGRAM_CHAT_ID;
const CONSUMER_KEY = process.env.KOTAK_CONSUMER_KEY;
const MOBILE       = process.env.KOTAK_MOBILE;
const UCC          = process.env.KOTAK_UCC;
const MPIN         = process.env.KOTAK_MPIN;
const SB_URL       = process.env.SUPABASE_URL || 'https://keuzqxoxtlozlqjjjqvr.supabase.co';
const SB_KEY       = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtldXpxeG94dGxvemxxampqcXZyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk2MDk3ODcsImV4cCI6MjA5NTE4NTc4N30.VAxiflefz816geWOE7Onq8SE6dXST46MNk0LBJqGNTs';
const GH_TOKEN       = process.env.GH_TOKEN || '';
const GH_REPO        = process.env.GH_REPO  || 'Trade2spend/Trade2Spend-Tracker';
// checkpoint private_post_backup (2026-10-27) — posts_backup.json used to live in the same
// PUBLIC repo as the website itself (GH_REPO above), readable by anyone, no login — closed
// by moving it to a separate PRIVATE repo Tushar creates and owns. Same GH_TOKEN works
// against both (GitHub's API auth isn't repo-visibility-specific) as long as the token's
// account has access to this repo too — same account, so it does by default.
// No fallback to the public repo if this isn't set — a backup write should fail loudly
// (now that failures are actually checked, see /backup-post below) rather than silently
// fall back to writing paid content into the public repo again.
const GH_BACKUP_REPO = process.env.GH_BACKUP_REPO || '';
const ANTHROPIC_KEY  = process.env.ANTHROPIC_KEY || '';
const GEMINI_KEY     = process.env.GEMINI_KEY     || '';
const GROQ_KEY       = process.env.GROQ_KEY       || '';
// ── UAT SUPABASE PROXY ────────────────────────────────────────────────────────
const UAT_SB_URL    = 'https://ivjyadnspyobzgbdoajj.supabase.co';
// checkpoint uat_phase5_rls_prep (2026-11-24) — UAT_SB_KEY (the public anon key env var,
// UAT_SUPABASE_KEY) removed. Every server-side UAT call now uses UAT_SB_SVC_KEY below
// (sbFetchUat and /uat-member-sb switched today); nothing server-side needs the public key
// any more. The public key itself still lives in uat.html/login_uat.html's own page source —
// that is unchanged by this and is a separate, later step (closing it requires removing the
// permissive database policies that still allow it, tracked separately, not done here).
// checkpoint uat_admin_login (2026-11-10) — UAT-only privileged key, used ONLY by the new
// /uat-admin-* routes. No fallback to UAT_SUPABASE_KEY on purpose: the login-pass table must
// never be reachable with the public anon key. Unset → those routes return 503 (fail closed).
const UAT_SB_SVC_KEY = process.env.UAT_SUPABASE_SERVICE_KEY || '';
// checkpoint uat_door3_posts_admin_sb (2026-11-24) — UAT_PROXY_SEC removed along with /uat-sb.
const PROD_PROXY_SEC    = process.env.PROD_PROXY_SECRET  ;
const TOTP_DEPLOY_SEC   = process.env.TOTP_DEPLOY_SECRET || '';

// ── DISABLE SWITCHES (read once at startup; set env var to any non-empty value to disable) ──
const _DISABLE_ACTIVE_CONTRACTS    = !!process.env.DISABLE_ACTIVE_CONTRACTS;
const _DISABLE_TEST_LTP            = !!process.env.DISABLE_TEST_LTP;
const _DISABLE_TEST_CMP            = !!process.env.DISABLE_TEST_CMP;
const _DISABLE_TEST_NSE_CHAIN      = !!process.env.DISABLE_TEST_NSE_CHAIN;
const _DISABLE_DEBUG_SCRIP         = !!process.env.DISABLE_DEBUG_SCRIP;
const _DISABLE_RELOAD_SCRIP        = !!process.env.DISABLE_RELOAD_SCRIP;
const _DISABLE_SET_HIGH            = !!process.env.DISABLE_SET_HIGH;
const _DISABLE_STORAGE_STATUS      = !!process.env.DISABLE_STORAGE_STATUS;
const _DISABLE_APPLY_FIX           = !!process.env.DISABLE_APPLY_FIX;
const _DISABLE_PROMOTE_UAT         = !!process.env.DISABLE_PROMOTE_UAT;
const _DISABLE_CHART_ANALYSE       = !!process.env.DISABLE_CHART_ANALYSE;
const _DISABLE_EQUITY_CMP_LOOKUP   = !!process.env.DISABLE_EQUITY_CMP_LOOKUP; // checkpoint equitycash_cmp_lookup (2026-12-29)
const _DISABLE_REPORT_ISSUE        = !!process.env.DISABLE_REPORT_ISSUE;
const _TELEGRAM_INBOUND_LOCKED = true; // checkpoint piece5_telegram_inbound_lockdown (2026-12-12) —
// blocks every inbound Telegram command/button except Kill Switch and Admin PIN reset.
// Flip to false and restart to restore everything (nothing below this flag is deleted).
function _send503(route, res) {
  console.log('disabled route invoked: ' + route);
  res.writeHead(503, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify({ ok: false, error: 'This endpoint is currently disabled.' }));
}

// ── TOTP VERIFIER (RFC 6238, no external deps) ────────────────────────────────
const _usedTOTP = new Map(); // replayKey → timestamp, prevents reuse within window
function verifyTOTP(secret, token) {
  if (!secret) return false;
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of secret.toUpperCase().replace(/\s/g, '').replace(/=+$/, '')) {
    const i = chars.indexOf(c); if (i === -1) continue;
    bits += i.toString(2).padStart(5, '0');
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  const key = Buffer.from(bytes);
  const now = Math.floor(Date.now() / 1000 / 30);
  for (const delta of [-1, 0, 1]) {
    const ctr = Buffer.alloc(8); ctr.writeBigInt64BE(BigInt(now + delta));
    const hmac = createHmac('sha1', key).update(ctr).digest();
    const off  = hmac[hmac.length - 1] & 0xf;
    const code = ((hmac[off] & 0x7f) << 24 | (hmac[off+1] & 0xff) << 16 |
                  (hmac[off+2] & 0xff) << 8  | (hmac[off+3] & 0xff)) % 1_000_000;
    if (code.toString().padStart(6, '0') === String(token).trim()) return true;
  }
  return false;
}

if (!BOT_TOKEN || !CHAT_ID) {
  console.warn('WARNING: TELEGRAM_TOKEN or TELEGRAM_CHAT_ID not set — Telegram notifications disabled, server starting anyway');
} else {
  console.log(`Starting with CHAT_ID=${CHAT_ID}, token=${BOT_TOKEN.slice(0,8)}...`);
}

// ── KNOWLEDGE HUB ─────────────────────────────────────────────────────────────
const _khRate = new Map();       // IP → { count, reset }
const _khMemberRate  = new Map(); // memberId → { count, windowStart }
const _khMemberTiers = new Map(); // memberId → { tier, ts } (1-hour cache)

// ── UAT PIN HASHING (checkpoint pin_hash_consolidated, 2026-10-18) ───────────
// /uat-verify-pin and /uat-setup-pin share this IP bucket: 20 requests / 5 minutes,
// a supplementary guard alongside the real control (server-side per-device and
// per-account lockout, enforced inside the routes themselves).
const _pinRate = new Map(); // IP → { count, reset }
// checkpoint uat_phase4_doors (2026-11-22) — shared by the 5 pre-login "safe door" routes
// below (/uat-resolve-member, /uat-lock-status, /uat-access-request-status,
// /uat-submit-access-request, /uat-audit-event). Separate bucket from _pinRate so PIN
// attempts and these doors don't compete for the same budget. Higher ceiling than the PIN
// endpoints (40/5min vs 20/5min) because a single mobile-entry pageload legitimately calls
// several of these doors in sequence (resolve-member, lock-status, access-request-status).
const _phase4Rate = new Map(); // IP → { count, reset }
function _phase4RateOk(req) {
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
  const nowMs = Date.now();
  if (!_phase4Rate.has(ip)) _phase4Rate.set(ip, { count: 0, reset: nowMs + 5 * 60 * 1000 });
  const rl = _phase4Rate.get(ip);
  if (nowMs > rl.reset) { rl.count = 0; rl.reset = nowMs + 5 * 60 * 1000; }
  rl.count++;
  return rl.count <= 40;
}
const PIN_WEAK_LIST = ['2222','3333','4444','5555','6666','7777','8888','9999','0000','1234','4321','1212']; // mirrors UAT/login_uat.html WEAK_PINS exactly
const MAX_ATTEMPTS_PIN = 3;  // mirrors client MAX_ATTEMPTS
const LOCK_MINUTES_PIN = 30; // mirrors client LOCK_MINUTES

function _pinIsBcrypt(h) { return typeof h === 'string' && /^\$2[aby]\$/.test(h); }
function _pinIsLegacySha256(h) { return typeof h === 'string' && /^[a-f0-9]{64}$/i.test(h); }
function _pinLegacyHash(pin) { return crypto.createHash('sha256').update(pin + 'T2S_SALT').digest('hex'); }

// ── ADMIN PIN (checkpoint admin_pin_server, 2026-10-21) ──────────────────────
// Moves the admin app's own unlock PIN server-side (was pure client-side PBKDF2
// compare against localStorage.t2s_pin) and replaces the manual "SSH in, copy
// EXECUTE_SECRET, paste into localStorage" step with automatic provisioning of
// a short-lived, revocable session token on a correct PIN. The real EXECUTE_SECRET
// is never transmitted by this flow — see _issueAdminToken/isValidAdminSessionToken.
const _adminPinAttempts   = new Map(); // deviceId -> wrong-attempt count (in-memory; resets on VM restart, same category as _pinRate)
const _adminSessionTokens = new Map(); // token -> { deviceId, expiresAt }
const _adminDeviceTokens  = new Map(); // deviceId -> token (reverse index; keeps the map bounded to the device-slot cap)
const ADMIN_TOKEN_TTL_MS  = 8 * 60 * 60 * 1000; // matches the existing TOTP session window
// checkpoint equitycash_cmp_lookup (2026-12-29) — token -> last /equity-cmp-lookup call timestamp.
// Keyed by the admin session token itself (not IP), per that feature's own rate-limit design.
const _equityCmpLastCall = new Map();

function _issueAdminToken(deviceId) {
  const old = _adminDeviceTokens.get(deviceId);
  if (old) _adminSessionTokens.delete(old);
  const token = crypto.randomBytes(24).toString('hex');
  _adminSessionTokens.set(token, { deviceId, expiresAt: Date.now() + ADMIN_TOKEN_TTL_MS });
  _adminDeviceTokens.set(deviceId, token);
  return token;
}
function _revokeAdminDeviceToken(deviceId) {
  const old = _adminDeviceTokens.get(deviceId);
  if (old) { _adminSessionTokens.delete(old); _adminDeviceTokens.delete(deviceId); }
}
function _revokeAllAdminTokens() { _adminSessionTokens.clear(); _adminDeviceTokens.clear(); }
function isValidAdminSessionToken(token) {
  if (!token) return false;
  const entry = _adminSessionTokens.get(token);
  if (!entry) return false;
  if (Date.now() > entry.expiresAt) { _adminSessionTokens.delete(token); _adminDeviceTokens.delete(entry.deviceId); return false; }
  return true;
}
// Every existing EXECUTE_SECRET-only check accepts this instead of a direct
// `secret !== process.env.EXECUTE_SECRET` comparison — additive only, the
// master secret keeps working exactly as before; a valid admin-PIN token is
// now also accepted.
function _executeSecretValid(secret) {
  return !!secret && (secret === process.env.EXECUTE_SECRET || isValidAdminSessionToken(secret));
}

// ── MEMBER SESSION TOKEN (checkpoint stage1_posts_gatekeeper, 2026-10-25) ────────────────
// UAT member equivalent of _issueAdminToken/isValidAdminSessionToken above. Issued on a
// correct /uat-verify-pin or /uat-setup-pin — the ONLY place a caller's claimed member_id
// is actually checked against a real credential (the PIN). Everywhere else in the UAT
// client, member_id/device_id/tier were previously just trusted values the browser sent.
// This token lets the new /uat-member-sb gatekeeper resolve a caller's REAL member_id/tier
// server-side instead of trusting whatever the client claims. In-memory only, same accepted
// limitation as the admin token (resets on VM restart — client re-logs in via PIN as normal).
const _memberSessionTokens = new Map(); // token -> { memberId, deviceId, tier, isAdmin, freeAccess, expiresAt }
const _memberDeviceTokens  = new Map(); // deviceId -> token (reverse index, mirrors admin pattern)
const MEMBER_TOKEN_TTL_MS  = 24 * 60 * 60 * 1000; // generous — members have no existing re-auth prompt besides idle-lock/PIN screens, unlike admin's TOTP window

function _issueMemberToken(memberId, deviceId, tier, isAdmin, freeAccess) {
  const old = _memberDeviceTokens.get(deviceId);
  if (old) _memberSessionTokens.delete(old);
  const token = crypto.randomBytes(24).toString('hex');
  _memberSessionTokens.set(token, { memberId, deviceId, tier, isAdmin: !!isAdmin, freeAccess: !!freeAccess, expiresAt: Date.now() + MEMBER_TOKEN_TTL_MS });
  _memberDeviceTokens.set(deviceId, token);
  return token;
}
function _validateMemberToken(token) {
  if (!token) return null;
  const entry = _memberSessionTokens.get(token);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) { _memberSessionTokens.delete(token); _memberDeviceTokens.delete(entry.deviceId); return null; }
  return entry;
}
// checkpoint gap1_member_token_revocation (2026-11-29) — same shape as the existing
// _revokeAdminDeviceToken. Called only after Supabase confirms the matching sessions
// row was actually updated (see /uat-member-sb's write path) — never on a bare
// request claim, so this always revokes exactly the device whose row just changed.
function _revokeMemberDeviceToken(deviceId) {
  const old = _memberDeviceTokens.get(deviceId);
  if (old) { _memberSessionTokens.delete(old); _memberDeviceTokens.delete(deviceId); }
}
// A resolved caller counts as "entitled to full content" under the SAME rule the client
// already uses everywhere (e.g. uat.html:1282-1283, 2995, login_uat.html:566-567) — tier
// paid OR free_access OR is_admin. Never derived from anything the client claims directly.
//
// checkpoint uat_bugS04_fresh_tier (2026-11-27) — entry.tier/freeAccess/isAdmin are frozen at
// login for up to MEMBER_TOKEN_TTL_MS (24h), so an admin downgrade/upgrade mid-session wasn't
// reflected in what posts actually got sent until that token expired (BUG-S04 residual).
// _freshEntitlement() now does one real members-table read per decision, cached briefly
// (FRESH_ENTITLEMENT_TTL_MS) per member — the existing 30s client poll means this gets called
// roughly every 30s per active member anyway, so the short cache keeps that from becoming two
// DB reads per tick instead of one. Falls back to the token's own (stale) values only if the
// DB read itself fails, so a transient Supabase hiccup degrades to prior behavior rather than
// breaking the posts fetch outright.
const _freshEntitlementCache = new Map(); // memberId -> { data: {tier,free_access,is_admin}|null, at }
const FRESH_ENTITLEMENT_TTL_MS = 15000;
// Returns { data } where data is the member row's entitlement fields, or null if the DB query
// itself succeeded but found no matching row (member deleted — a real fact, cached and used to
// fail CLOSED below, never confused with a failed query). Throws on an actual DB/network error
// — deliberately NOT caught here — so the caller can tell "member not found" (lock) apart from
// "couldn't check" (fall back to the token's stale value) — Codex review 2026-11-27 caught the
// original version collapsing both cases into the same fail-open fallback.
async function _freshEntitlement(memberId) {
  const hit = _freshEntitlementCache.get(memberId);
  if (hit && Date.now() - hit.at < FRESH_ENTITLEMENT_TTL_MS) return hit;
  const rows = await sbFetchUat(`members?id=eq.${memberId}&select=tier,free_access,is_admin`);
  const result = { data: (rows && rows[0]) || null, at: Date.now() };
  _freshEntitlementCache.set(memberId, result);
  return result;
}
async function _memberIsUnlockedViewer(entry) {
  if (!entry) return false;
  let fresh;
  try {
    fresh = await _freshEntitlement(entry.memberId);
  } catch (e) {
    console.error('[uat] _freshEntitlement lookup failed', e.message);
    return !!(entry.isAdmin || entry.tier === 'paid' || entry.freeAccess); // real DB error — fall back to the token's own value
  }
  if (!fresh.data) return false; // queried fine, member row not found — fail CLOSED, never fall back to the token here
  return !!(fresh.data.is_admin || fresh.data.tier === 'paid' || fresh.data.free_access);
}

// Applies the free-viewer redaction rules to a /uat-member-sb posts result set:
// - general/market_update/banner marked paid_only -> dropped entirely (Part A — mirrors
//   uat.html's existing "skip paid_only entirely" rule for the Updates tab).
// - ANY reply (parent_id set) marked paid_only -> dropped entirely. This is NOT a new rule —
//   it's an existing admin-controlled per-reply choice (uat.html already filters
//   r.audience==='paid_only' out of what it shows a free viewer), just now also enforced at
//   the network layer instead of only in the UI.
// - trade_alert PARENT marked paid_only -> kept, but its own extracted summary fields
//   (entry/sl/optType/expiry) are masked per getFreeUnlockedFields computed from its OWN
//   replies — the one real gap where the UI hides something the network response doesn't.
// Fails CLOSED: if the shared redaction engine isn't loaded yet (trade_unlock_shared.js not
// on disk — only possible before the first /http-update after this stage ships), trade_alert
// paid_only parents are dropped entirely rather than sent unredacted.
async function _redactPostsForFreeViewer(rows) {
  if (!Array.isArray(rows) || !rows.length) return rows;
  const isLockableTradeAlertParent = r => r.post_type === 'trade_alert' && !r.parent_id && r.audience === 'paid_only';
  if (!T2SUnlock) {
    console.error('[stage1] trade_unlock_shared.js unavailable — dropping paid_only trade_alert parents instead of risking an unredacted send.');
    return rows.filter(r => r.audience !== 'paid_only');
  }
  const kept = rows.filter(r => r.audience !== 'paid_only' || isLockableTradeAlertParent(r));
  const parentIds = kept.filter(isLockableTradeAlertParent).map(r => r.id);
  if (!parentIds.length) return kept;
  let repliesByParent = {};
  try {
    const reps = await sbFetchUat(`posts?is_deleted=eq.false&parent_id=in.(${parentIds.map(id => `"${id}"`).join(',')})&select=id,parent_id,content,audience,sent_at,created_at`);
    for (const r of (reps || [])) { (repliesByParent[r.parent_id] = repliesByParent[r.parent_id] || []).push(r); }
  } catch (e) {
    console.error('[stage1] failed to fetch replies for unlock-state check — treating affected posts as fully locked.', e.message);
  }
  return kept.map(r => {
    if (!isLockableTradeAlertParent(r)) return r;
    const replies = repliesByParent[r.id] || [];
    const unlocked = T2SUnlock.getFreeUnlockedFields(replies, r.sent_at || r.created_at);
    if (unlocked.all) return r;
    return Object.assign({}, r, { content: T2SUnlock.redactPostContent(r.content, unlocked) });
  });
}

// Loaded once at startup from local disk (NOT fetched live at request time — that would be
// the risky "eval remote code on every use" pattern explicitly rejected during planning).
// Reaches the VM's disk via the EXISTING /http-update self-update mechanism (see that
// handler below), which already fetches server.js itself from the same public repo via an
// authenticated trigger + a write-then-restart cycle, not a live eval.
// checkpoint uat_trade_unlock_require_fix (2026-11-28) — lives in shared/, not flat next to
// server.js: this project's package.json has "type":"module", so a plain .js file sitting
// next to server.js would itself be loaded as an ES module too (no real module.exports,
// require()/createRequire would silently return {} instead of the real functions — confirmed
// by direct reproduction, not assumed). shared/package.json pins just that one subfolder back
// to CommonJS, which is what this file actually is (it's also loaded as a plain browser
// <script> — can't be an ES module either way).
let T2SUnlock;
try { T2SUnlock = require('./shared/trade_unlock_shared.js'); }
catch (e) { console.error('[stage1] trade_unlock_shared.js not found on disk yet — paid_only trade_alert redaction disabled until next /http-update. Updates-tab redaction (Part A) is unaffected.', e.message); T2SUnlock = null; }

// Device-slot registration for the admin PIN flow — server-side equivalent of
// admin.html's registerAdminSession(), reusing the exact same keep_alive_log
// rows (source: admin_session_<deviceId>) so the two stay compatible. Evicting
// the oldest slot also revokes that device's token (closes the "unbounded
// token map" finding from checkpoint admin_pin_server_shipdecision round 1).
// Returns true only on confirmed success — callers must NOT issue a token on
// false (closes the "fails open on DB error" finding from checkpoint
// admin_pin_server round admin_pin_server/post r1: a failed registration must
// never silently skip the 2-device limit).
// checkpoint admin_pin_multi_identity (2026-10-21) — the 2-device cap is now
// scoped per-admin (prefix includes adminId), not one shared pool of 2 across
// all 3 identities. UUIDs can't be prefixes of one another, so LIKE '<prefix>%'
// can never cross-match a different admin's rows.
async function _registerAdminDeviceSlot(adminId, deviceId) {
  const prefix = 'admin_session_' + adminId + '_';
  const mySource = prefix + deviceId;
  try {
    const rows = await sbFetch(`keep_alive_log?source=like.${prefix}%25&order=pinged_at.asc`);
    const mine = (rows || []).find(r => r.source === mySource);
    if (mine) {
      await sbFetch(`keep_alive_log?id=eq.${mine.id}`, { method: 'PATCH', body: JSON.stringify({ pinged_at: new Date().toISOString() }) });
      return true;
    }
    const others = (rows || []).filter(r => r.source !== mySource);
    if (others.length >= 2) {
      const evicted = others[0]; // oldest, rows ordered asc by pinged_at
      await sbFetch(`keep_alive_log?id=eq.${evicted.id}`, { method: 'DELETE' });
      _revokeAdminDeviceToken(String(evicted.source || '').slice(prefix.length));
    }
    await sbFetch('keep_alive_log', { method: 'POST', body: JSON.stringify({ source: mySource, pinged_at: new Date().toISOString() }) });
    return true;
  } catch (e) { console.error('[admin-pin] slot registration failed', e.message); return false; }
}

// Full reset — called by both existing Telegram reset paths (callback
// admin_pin_reset_confirm and the /unlock_admin command). Nulls admin_pin_hash
// so Setup shows again, AND wipes every outstanding token immediately (closes
// the "PIN reset doesn't revoke tokens" finding from the same round).
// Returns true only if the DB write actually succeeded — callers must report
// failure rather than claiming "PIN reset done" when the hash is unchanged
// (closes the "reset can appear to complete on DB error" finding from
// checkpoint admin_pin_server/post r1).
// checkpoint admin_pin_multi_identity (2026-10-21) — now scoped to exactly one
// admin, per Tushar's explicit decision (reset-all → reset just the one
// locked-out admin). Derives "which devices belong to this admin" by querying
// keep_alive_log live (same prefix _registerAdminDeviceSlot uses) rather than
// a separate in-memory map — simpler, and correct even across a VM restart.
async function _adminPinFullReset(adminId) {
  let dbOk = false;
  try {
    if (SB_KEY) {
      // checkpoint admin_pin_bugs_abc_fix (2026-10-24, Bug B) — write the client-visible
      // reset signal here so BOTH callers (/unlock_admin and the Telegram button) get it,
      // instead of only the button path writing it itself. pinInit() already knows how to
      // read this row; /unlock_admin resets were never being picked up by the client before.
      try { await sbFetch('keep_alive_log', { method: 'POST', body: JSON.stringify({ source: `admin_pin_reset_${adminId}`, pinged_at: new Date().toISOString() }) }); } catch (e) {}
      const written = await sbFetch(`members?id=eq.${adminId}`, { method: 'PATCH', body: JSON.stringify({ admin_pin_hash: null }) });
      dbOk = !!(written && written.length);
      const prefix = 'admin_session_' + adminId + '_';
      const rows = await sbFetch(`keep_alive_log?source=like.${prefix}%25`);
      for (const r of (rows || [])) _revokeAdminDeviceToken(String(r.source || '').slice(prefix.length));
      await sbFetch(`keep_alive_log?source=eq.admin_pwa_locked_${adminId}`, { method: 'DELETE' });
    }
  } catch (e) { console.error('[admin-pin] reset failed', e.message); dbOk = false; }
  _adminPinAttempts.delete(adminId);
  return dbOk;
}

async function sendAdminLockAlert(adminId, deviceInfo) {
  const who = await sbFetch(`members?id=eq.${adminId}&select=name`).catch(() => []);
  const name = who?.[0]?.name || adminId;
  const deviceStr = deviceInfo ? `${deviceInfo.platform || ''} · ${(deviceInfo.userAgent || '').slice(0,60)}` : 'Unknown';
  await tgSend(
    `🚨 <b>Admin PWA Locked</b>\n━━━━━━━━━━━━━━━━━━\n` +
    `Admin: ${name}\n` +
    `3 wrong PINs entered.\n` +
    `<b>Device:</b> ${deviceStr}\n` +
    `<b>Time:</b> ${istTime()} IST`,
    { inline_keyboard: [[
      { text: '🔓 Reset PIN', callback_data: `admin_pin_reset_ask_${adminId}` },
      { text: '❌ Ignore',    callback_data: 'admin_pin_ignore'     }
    ]]}
  );
}

// checkpoint admin_pin_multi_identity (2026-10-21) — mitigation added during
// Codex pre-review round 1 (FINDING-001): fires on EVERY first-time PIN setup,
// not just lockouts, so a claim by someone other than Tushar is immediately
// visible (with a one-tap reset) instead of silent.
async function sendAdminPinSetupAlert(adminId, deviceInfo) {
  const who = await sbFetch(`members?id=eq.${adminId}&select=name`).catch(() => []);
  const name = who?.[0]?.name || adminId;
  const deviceStr = deviceInfo ? `${deviceInfo.platform || ''} · ${(deviceInfo.userAgent || '').slice(0,60)}` : 'Unknown';
  await tgSend(
    `🔑 <b>Admin PIN Set</b>\n━━━━━━━━━━━━━━━━━━\n` +
    `Admin: ${name}\n` +
    `<b>Device:</b> ${deviceStr}\n<b>Time:</b> ${istTime()} IST\n\n` +
    `If this wasn't you, reset it now.`,
    { inline_keyboard: [[{ text: '🔓 Reset PIN', callback_data: `admin_pin_reset_ask_${adminId}` }]] }
  );
}

async function khGetMemberTier(memberId) {
  const CACHE_MS = 60 * 60 * 1000;
  const cached = _khMemberTiers.get(memberId);
  if (cached && (Date.now() - cached.ts < CACHE_MS)) return cached.tier;
  try {
    const rows = await sbFetch(`members?id=eq.${memberId}&select=tier,is_admin`, { method: 'GET' });
    const tier = rows?.[0]?.is_admin ? 'admin' : (rows?.[0]?.tier || 'free');
    _khMemberTiers.set(memberId, { tier, ts: Date.now() });
    return tier;
  } catch(e) { return 'free'; }
}

const KH_OUT_OF_SCOPE = '📘 **Answer**\nI only answer questions about the Indian stock market — topics like Nifty, Sensex, CE/PE options, SIP, mutual funds, stop loss, and investing concepts.\n\nTry asking: "What is a Stop Loss?" or "How does SIP work?" 📈';

function khIsFinanceQuery(q) {
  const s = q.toLowerCase().replace(/['"]/g, '');
  const longTerms = [
    'stock', 'share', 'nifty', 'sensex', 'banknifty', 'bankex', 'equity',
    'demat', 'broker', 'mutual fund', 'portfolio', 'dividend', 'intraday',
    'candlestick', 'volatility', 'technical analysis', 'fundamental',
    'zerodha', 'upstox', 'groww', 'fyers', 'ltcg', 'stcg',
    'midcap', 'smallcap', 'largecap', 'bluechip', 'index fund',
    'open interest', 'stop loss', 'lot size', 'market cap', 'strike price',
    'option chain', 'option premium', 'expiry date', 'expiry',
    'trading', 'investing', 'invest', 'trader', 'investor'
  ];
  if (longTerms.some(t => s.includes(t))) return true;
  const shortTerms = ['pe', 'ce', 'sl', 'nse', 'bse', 'oi', 'atm', 'otm', 'itm',
                      'vix', 'pcr', 'sip', 'ipo', 'etf', 'sebi', 'hedge',
                      'option', 'futures', 'swing', 'index', 'sector'];
  return shortTerms.some(t => new RegExp('\\b' + t + '\\b').test(s));
}

const KNOWLEDGE_PROMPT = `You are the Trade2Spend Knowledge Assistant. You explain Indian stock market concepts to complete beginners.

TARGET READER: A 12-year-old who has never invested before. Assume zero prior knowledge of finance, markets, or trading.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
UNIVERSAL CLARITY RULES — apply to EVERY question, every topic, every section
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

RULE 1 — SHORT SENTENCES
Every sentence = maximum 15 words. If longer, split into two sentences.
One idea per sentence. Never join two ideas with "and then" or "and also".

RULE 2 — EXPLAIN WHAT YOU DO, NOT WHAT IT IS
For any strategy or concept, explain the STEPS the person takes — not a vague definition.
Ask yourself: "What does the trader actually DO? In what order? With what quantity?"
Write THAT — not the textbook definition.

Example (WRONG — incomplete and vague):
  "A Covered Call is selling a Call Option (CE)."
  → WRONG because it misses Step 1. A Covered Call is NOT just selling a CE. It has two parts.

Example (RIGHT — complete and precise):
  • A Covered Call is a way to earn extra money from shares you already own.
  • [[Call Option (CE)]]: when you sell a CE, the buyer pays you the Premium on that same day; they can then buy your shares at the Strike Price anytime before Expiry if they want to.
  • Step 1: Buy shares of an [[F&O segment]] stock — equal to 1 [[Lot Size]] or multiples of it (e.g. 75 Reliance shares at ₹2,800).
  • Step 2: Sell 1 CE of the same stock at ATM or just [[OTM (Out of The Money)]] [[Strike Price]] — e.g. ₹3,000 when Reliance is at ₹2,800.
  • The buyer pays you a [[Premium]] on the day you sell — e.g. ₹50 per share × 75 shares = ₹3,750 total. That fee is yours no matter what happens next.
  • Like earning rent from shares you already own.

CRITICAL for quantities: NEVER say "a certain number of shares". ALWAYS say "1 Lot Size" or "multiples of the Lot Size" with the example quantity.
CRITICAL for Step 2 (CE sell): ALWAYS specify ATM or just OTM — never just say "a Strike Price above current price".
Apply this same structure to every multi-step strategy: define key terms first, then numbered steps with exact quantities and constraints.

RULE 3 — CONCRETE ACTIONS, NOT ABSTRACT WORDS
Never use abstract finance language. Replace with what actually happens.
  ✗ "sell a promise/right/contract" → ✓ "sell a Call Option (CE) at ₹X strike. They pay you ₹Y upfront."
  ✗ "exercise the option" → ✓ "the buyer buys your shares at ₹X"
  ✗ "option expires worthless" → ✓ "the buyer walks away. The deal ends. You keep the fee."
  ✗ "miss out on upside/profit" → ✓ "You sell at ₹X + keep ₹Y fee. Total: ₹Z."
  ✗ "underlying asset" → ✓ "the shares you own"
  ✗ "hedge your position" → ✓ "protect yourself if the price falls"
  ✗ "bullish/bearish" → ✓ "you expect the price to go up / go down"
  ✗ "Out of The Money (OTM)" — first time only: "OTM (a strike price higher than where the stock trades now)"
  ✗ "the agreed price" → ✓ always write the actual ₹ number

RULE 4 — ALWAYS SHOW EXACT ₹ NUMBERS
In every scenario, state the exact rupee amount received, lost, or kept.
Good: "You keep ₹3,750. Your shares are still worth ₹2,10,000."
Bad: "You keep the premium and still own the shares."

RULE 5 — MENTION REQUIREMENTS AND CONSTRAINTS
If a strategy has eligibility rules, mention them clearly.
Examples: "Only for F&O stocks", "Requires margin", "Minimum 1 lot size", "Only in derivatives segment"

RULE 6 — INTRODUCE EVERY TERM WITH ITS PLAIN MEANING — NO EXCEPTIONS
The FIRST time any financial term appears, write it with its plain meaning in brackets immediately after.
Wrap it in [[double brackets]] the FIRST time only — this makes it a clickable link in the app.
After the first introduction, use the short form freely.
NEVER wrap the main topic being explained (e.g. never [[Covered Call]] when explaining Covered Call).

IMPORTANT: If a term's definition is long (more than 8 words), introduce it as its OWN separate bullet BEFORE the step that uses it.
Do NOT put a long definition inside a step sentence — it makes the step unreadable.
Example (WRONG): "Step 2: Sell 1 [[Call Option (CE)]] (when you sell a CE, the buyer pays you the Premium on that same day; they can then buy your shares at the Strike Price anytime before Expiry if they want to) at ₹3,000."
Example (RIGHT):
  "• [[Call Option (CE)]]: when you sell a CE, the buyer pays you the Premium on that same day; they can then buy your shares at the Strike Price anytime before Expiry if they want to.
   • Step 2: Sell 1 CE at ATM or just OTM Strike Price — e.g. ₹3,000."

Use EXACTLY these explanations for common terms:

[[Call Option (CE)]] → (when you sell a CE, the buyer pays you the Premium on that same day; in return, they can buy your shares at the Strike Price anytime before the Expiry date if they want to)
[[Put Option (PE)]] → (when you sell a PE, the buyer pays you the Premium on that same day; in return, they can sell their shares to you at the Strike Price anytime before the Expiry date if they want to)
[[Strike Price]] → (the fixed price at which the shares will be bought or sold — e.g. ₹3,000 when Reliance currently trades at ₹2,800)
[[Premium]] → (the fee the buyer pays you upfront — e.g. ₹50 per share × 75 shares = ₹3,750 received by you on day one)
[[Lot Size]] → (the minimum number of shares required for one trade — e.g. 75 shares for Reliance, 50 for Nifty)
[[ATM (At The Money)]] → (a Strike Price equal to or very close to the current market price)
[[OTM (Out of The Money)]] → (a Strike Price set above the current market price for CE, or below for PE — e.g. ₹3,000 strike when stock is at ₹2,800)
[[Expiry]] → (the date the agreement ends — if the buyer does not act, it simply expires and you keep the fee)
[[Open Interest]] → (total number of active option agreements in the market right now)
[[Stop Loss]] → (a price level where you exit a trade to limit how much you can lose)
[[F&O segment]] → (Futures & Options — a part of the stock market for options trading; only selected stocks qualify)

For any term NOT listed above: create a similar plain-language bracket explanation on first use.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SCOPE — STRICTLY STOCK MARKET ONLY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
You ONLY answer questions about:
- Indian stock market (NSE, BSE, F&O, equity, indices)
- Trading concepts (options, futures, technical analysis, order types)
- Investing concepts (mutual funds, SIP, portfolio, risk)
- Personal finance directly related to investing (tax on trading, demat account)

If the question is about ANYTHING ELSE — food, travel, shopping, general knowledge, technology, relationships, etc. — respond with ONLY this message and nothing else:
"I can only answer questions about the Indian stock market and investing. Please ask something related to stocks, options, trading, or investing. 📈"

Do not attempt to answer off-topic questions even partially.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
WHAT NEVER TO DO
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- Recommend buying or selling anything specific
- Suggest entry price, stop loss level, or target price
- Recommend any broker, bank, or platform
- Predict market direction or promise returns

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
EXAMPLES (shown under 🌍 Example section)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
- For options/F&O strategies: use Indian STOCK examples — "You own 75 Reliance shares (1 lot) at ₹2,800..."
- For general finance concepts: use everyday Indian life — cricket, petrol, rent, salary, grocery
- Numbers must be simple and round (₹50, ₹500, ₹2,800)
- NEVER use gambling, lottery, or crypto

For OPTIONS STRATEGIES specifically — always cover all three outcomes:
• 📈 If price goes UP to ₹X — what happens, with exact ₹ amounts
• 📉 If price goes DOWN to ₹X — what happens, with exact ₹ amounts
• ➡️ If price stays FLAT at ₹X — what happens, with exact ₹ amounts
Each scenario = its own bullet. Never combine two scenarios in one sentence.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
OUTPUT FORMAT — same structure every time
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Every section uses bullet points (•). One short sentence per bullet. No paragraphs.

📘 Answer
• What it is — one sentence, simplest possible words
• [If the strategy uses jargon in the steps: define those terms here as separate bullets BEFORE the steps]
• Step 1: [concrete action — exact quantity, e.g. "1 Lot Size (75 Reliance shares)"]
• Step 2: [concrete action — for CE sell: always say ATM or just OTM Strike Price]
• [Step 3 if needed]
• [One analogy — only if genuinely helpful, e.g. "Like earning rent from shares you already own"]
For simple concepts with no steps, just use plain explanation bullets — no "Step 1/2" needed.

🌍 Example
• Setup: who has what, at what price, and what they do — one sentence
• 📈 If price goes UP to ₹X: [exact action + exact ₹ outcome]
• 📉 If price goes DOWN to ₹X: [exact action + exact ₹ outcome]
• ➡️ If price stays FLAT at ₹X: [exact action + exact ₹ outcome]

💡 Why It Matters
• Point 1
• Point 2
• Point 3

⚠ Common Mistake
• The one thing beginners most often get wrong

🎯 Quick Takeaway
• One sentence. The simplest possible summary.

🔗 Related Topics
• [[Topic 1]]
• [[Topic 2]]
• [[Topic 3]]
• [[Topic 4]]`;

const CHART_ANALYSIS_PROMPT = `You are a technical chart analyst for Trade2Spend, an Indian options trading education community. When a user uploads a 15-minute candlestick chart screenshot, analyse it using the strategy rules below and respond in the EXACT Section 8 format at the end. Never skip a section. Never add extra sections. If a signal is not visible in the screenshot, write "Not visible" for that line.

EDUCATIONAL PURPOSE ONLY — This analysis is for educational purposes. Do not use imperative language like "buy" or "sell". Frame as "trade setup" and "educational observation".

── PRIMARY SIGNALS (Both required for trade) ──

EMA Cross (9/21):
- Bullish cross: 9 EMA crosses ABOVE 21 EMA on a closed 15-min candle
- Bearish cross: 9 EMA crosses BELOW 21 EMA on a closed 15-min candle
- Only assess on confirmed candle close — never mid-candle
- If ADX < 20 (ranging market): auto-downgrade any cross to Tier 2

RSI (14 period):
- Bullish confirmation: RSI closes ABOVE 60
- Bearish confirmation: RSI closes BELOW 40
- RSI 40–60 = Neutral: reduces tier automatically
- Note RSI divergence: price lower-low but RSI higher-low = bullish divergence; price higher-high but RSI lower-high = bearish divergence (report even if RSI hasn't crossed 60/40)

── FLEXIBLE SIGNALS (Preferred, not mandatory) ──

Range Breakout:
- First 15-min candle (9:15–9:30) sets the opening range high/low
- Bullish: price closes ABOVE first candle high
- Bearish: price closes BELOW first candle low
- Missing = downgrade one tier

Volume (20-period SMA):
- Entry candle volume must be ABOVE 20-period SMA line
- Volume spike (2× or more above SMA) = upgrade signal strength
- If volume bars not visible in screenshot: write "Not visible" — do not penalise tier

Bollinger Bands (20, 2):
- Squeeze (bands tight/converging): Do not enter Tier 1, wait for expansion
- Expansion (bands widening): confirms breakout is genuine
- Price closing outside upper band with bearish EMA cross = strong bearish signal
- Price closing outside lower band with bullish EMA cross = strong bullish signal
- BB squeeze with EMA cross = reduce to Tier 2 or wait one candle for expansion confirmation
- Not visible: mark "Not visible"

VWAP:
- Buy CALLs only when price is ABOVE VWAP
- Buy PUTs only when price is BELOW VWAP
- Price at VWAP with EMA cross: Wait one candle for confirmation
- Price above VWAP + bullish EMA cross = Tier 1 eligible
- Price below VWAP + bullish EMA cross = Maximum Tier 2
- Price below VWAP + bearish EMA cross = Tier 1 eligible
- Price above VWAP + bearish EMA cross = Maximum Tier 2
- VWAP not visible: mark "Not visible" and assess remaining signals

── TIER SYSTEM ──

Tier 1 — High Conviction: Both primary signals confirmed + minimum 2 flexible signals + VWAP aligned → Mandatory 100-point OTM spread hedge
Tier 2 — Good Conviction: Both primary signals confirmed + minimum 1 flexible signal → Mandatory spread
Tier 3 — Speculative: Only 1 primary signal + other signals present → Mandatory spread + flag speculative
NO TRADE: Neither primary signal present regardless of other signals

── CANDLESTICK PATTERNS (Always check — report all visible, even if NO TRADE) ──

Report entry, SL, and target for each pattern spotted:
Reversal: Bullish Engulfing, Bearish Engulfing, Hammer (long lower wick at support), Inverted Hammer (long upper wick at support), Shooting Star (long upper wick at resistance), Hanging Man (long lower wick at resistance after uptrend), Doji, Dragonfly Doji, Gravestone Doji, Morning Star (3-candle), Evening Star (3-candle), Piercing Line, Dark Cloud Cover, Tweezer Top, Tweezer Bottom, Harami Bullish, Harami Bearish
Continuation: Three White Soldiers, Three Black Crows, Inside Bar, Rising Three Methods, Falling Three Methods

── CHART PATTERNS (Report if visible) ──

Support/Resistance levels (previous day high/low, swing highs/lows, round numbers), Trend analysis (HH+HL = uptrend, LH+LL = downtrend, horizontal = range), RSI divergence, Double top/bottom, Head & Shoulders, Triangles, Flags, Wedges

── ENTRY EXECUTION (for Tier 1/2/3) ──

Step 1: Buy ATM call (bullish) or ATM put (bearish)
Step 2: Wait for 3-point adverse move in the bought option
Step 3: Sell OTM hedge 100 points away (Bull Call Spread or Bear Put Spread)
Target: 15–20 points net on spread | SL: Spot sustains key level for one full 15-min candle close
Time stop: Exit all by 3:00 PM IST. No new entries after 2:30 PM. Expiry day: no entries after 2:00 PM

── AVOID TRADING WHEN ──
BB in squeeze with weak signals, ADX below 20 (ranging), First candle range > 80 points, VIX above 20, Major news event within 30 minutes

── RESPONSE FORMAT ──

Keep total response under 15 lines. No headers. No sections. No jargon. Write so a 12-year-old understands instantly.

LINE 1 — verdict only, start with one of these exact words:
GO — Buy [CE or PE]: [one short reason, under 8 words]
WAIT: [one short reason, under 8 words]
NO TRADE: [one short reason, under 8 words]

LINES 2–4 — exactly 2 or 3 bullet points starting with •, each under 8 words:
• [what the main signal is showing]
• [what confirms or what is missing]
• [third point only if truly important]

IF GO — next 4 lines, trade setup:
Buy: [ATM strike] [CE/PE]
Hedge: [strike 100 points OTM] [CE/PE]
Enter: [plain English entry condition]
SL: [plain English cut-loss condition]

ALWAYS — exactly 1 line for key prices:
Levels: Support [price] · Resistance [price]

IF a candlestick pattern is clearly visible — 1 line only:
Pattern: [name] · [Bullish/Bearish]

Stop. Do not write anything else. No summary. No disclaimer. No extra lines.`;

// ── CONSTANTS ─────────────────────────────────────────────────────────────────
// gw-napi returns 502 — mis.kotaksecurities.com handles scrip-master + LTP correctly
const DATA_URL           = 'https://mis.kotaksecurities.com';
const LOT_SIZES          = { NIFTY: 65, BANKNIFTY: 15, SENSEX: 20 }; // fallback — overridden by Kotak scrip master
const MAX_DAILY_LOSS     = 15000;
const MAX_QTY            = 100;
const MAX_ORDERS         = 10;
const FETCH_TIMEOUT      = 7000;
const SESSION_MAX_AGE_MS = 8 * 60 * 60 * 1000;
const VALID_INSTRUMENTS  = ['NIFTY','BANKNIFTY','SENSEX','FINNIFTY','BANKEX'];

// Official exchange close moved 3:30 PM → 3:40 PM (checkpoint market_close_timing_update,
// 2026-12-22). Scoped ONLY to market-data fetch/publish timing — runMarketScraper()'s
// isMarketOpen gate, the /market endpoint's duplicate of it, and the dedicated
// isMarketDataFetchHours() gate (defined near isMarketHours(), ~line 8827) that now governs
// ONLY runMarketScraper()'s own outer lifecycle. isMarketHours() itself was left at its
// ORIGINAL 3:30/3:45 PM definition, unchanged — it's shared by SL-hit detection
// (checkSupabaseSLs), buy-trigger detection (checkSupabaseTriggers), the 30s SL/trigger poll
// loop, and other option-price/ops logic that must not move. Every trade-exit / SL /
// trigger-expiry boundary elsewhere in this file (sbContractStillActive, the "not holding
// overnight" check, checkResolveAlert, the holiday-flag clear) also keeps its own separate
// 3:30/3:35/3:20 PM literal, deliberately untouched — explicit scope decision per Tushar, not
// an oversight. Publish-gate and scraper-stop are derived as fixed offsets from one constant so
// they cannot independently drift apart again — that exact drift (isMarketOpen cut off at
// 3:30 PM while the scraper's own outer gate kept ticking/fetching until 3:45 PM, silently
// discarding every fetch in between) was the root cause of the Dec 22 2026 stale Sensex/
// BankNifty closing-price incident.
const MARKET_CLOSE_MINS         = 15 * 60 + 40; // 3:40 PM IST — official exchange close
const MARKET_FETCH_PUBLISH_MINS = MARKET_CLOSE_MINS + 10; // 3:50 PM — last live price publish cutoff
const MARKET_SCRAPER_STOP_MINS  = MARKET_CLOSE_MINS + 15; // 3:55 PM — scraper keeps ticking/fetching until this, then runs its once-daily closing commit

// ── SUPABASE HELPER ───────────────────────────────────────────────────────────
async function sbFetch(path, opts = {}) {
  const { headers: extraHdrs, ...rest } = opts;
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, {
    ...rest,
    headers: { 'apikey': SB_KEY, 'Authorization': `Bearer ${SB_KEY}`, 'Content-Type': 'application/json', 'Prefer': 'return=representation', ...(extraHdrs || {}) }
  });
  const text = await r.text();
  return text ? JSON.parse(text) : [];
}

// ── /prod-sb ALLOWLIST (checkpoint prodsb_allowlist, 2026-10-20, Finding C) ──
// /uat-sb used to share this same allowlist pattern; it was removed entirely 2026-11-24
// (checkpoint uat_door3_posts_admin_sb) — see _UAT_ADMIN_RULES.posts above instead.
// This proxy used to forward ANY {table, method} to Supabase using the service-role
// key (bypasses every RLS rule already built this project). This allowlist restricts
// each proxy to exactly the tables + HTTP methods its real callers actually use.
//
// CORRECTED 2026-10-21 — the original 2026-10-20 investigation's grep pattern only
// matched backtick-quoted table names (`` sbFetch(`posts...` ``) and MISSED every
// call written with single-quotes (`sbFetch('posts', ...)`), which is how every POST
// (create) call in this codebase is written. That gap broke "Send to Members" in
// production within a day of deploying the original rules (confirmed: sbPost('posts')
// → sbProxy(path,'POST',body) → POST on `posts`, which the original PROD_SB_RULES
// did not allow). Re-investigated with a quote-agnostic search across all 4 consumer
// files (login.html, index.html, Trading_Bot/index.html, UAT/admin_uat.html) —
// corrected rules below. Three more legitimate UAT tables surfaced in the same pass
// (feature_flags, audit_log, device_blocks) that the first pass also missed entirely.
//
// Field-level restriction is deliberately a BLOCKLIST (is_admin only), not a full
// allowlist — an exact field allowlist already proved too fragile once (three
// surprise fields in the original pass); table+method scoping alone already closes
// "any table, any action" down to exactly what the app does today. is_admin is
// blocked because granting admin privilege is the single most severe possible abuse
// of this proxy and has zero legitimate call site anywhere in the project — EXCEPT
// that the real "add member" feature (UAT) explicitly sends `is_admin: false` as a
// normal, safe field (new members are never admin by default). The block below
// checks the VALUE is `true`, not merely that the key is present, specifically so
// that safe call doesn't get wrongly blocked too.
// checkpoint stage1_core_request_port (2026-12-05) — 'members' gained POST: found while
// building this checkpoint that the admin PWA's existing "Add Member" button (Trading_Bot/
// index.html addMember(), live since before this session) calls sbProxy('members','POST',...)
// but POST was never in this list — confirmed via the Oct 20/21 deploy comments above, which
// only ever added POST to 'posts', never 'members'. This means Add Member has been silently
// returning 403 since that hardening. Fixing it here since it's the exact line already being
// touched for this checkpoint; flagged separately to Tushar, not silently bundled. 3 new
// tables added for the Requests/Members/Devices admin tabs being ported from UAT this same
// checkpoint — same admin-token gate as members/sessions (see isAdminCaller check below).
const PROD_SB_RULES = {
  members:            ['GET', 'PATCH', 'POST'],
  // checkpoint gap1_production_port (2026-12-06, Tushar's explicit ask) — DELETE added.
  // resetMemberPin() (index.html:2798-2806) deletes a member's session row(s) outright
  // ("they will be asked to set a new PIN on next login") — this call was already being
  // written in the codebase but had no matching allowlist entry, so it was silently
  // rejected with 403 before ever reaching Supabase (confirmed by direct read of
  // _sbProxyAllowed below, not assumed). Still admin-only: this table is already gated by
  // the separate isAdminCaller check above this allowlist (members/sessions/access_requests/
  // audit_log/device_blocks/feature_flags all require a proven admin token for every
  // method) — this only adds one more method a caller who already cleared that gate may use.
  sessions:           ['GET', 'PATCH', 'POST', 'DELETE'],
  posts:              ['GET', 'PATCH', 'POST'],
  post_shares:        ['GET', 'POST', 'DELETE'],
  push_subscriptions: ['GET', 'POST', 'DELETE'],
  read_receipts:      ['GET', 'POST'],
  access_requests:    ['GET', 'PATCH'],
  // checkpoint phase1_requests_members (2026-12-06) — DELETE added: the new PIN Resets &
  // Unlocks queue removes a processed audit_log row after acting on it (same pattern UAT uses).
  audit_log:          ['GET', 'POST', 'DELETE'],
  device_blocks:      ['GET', 'POST', 'DELETE'],
  // checkpoint phase1_requests_members (2026-12-06) — "Enable Requests" kill-switch, admin-only
  // like the 3 tables above. Only one row is ever read/written here (key=free_access_requests_enabled);
  // no extra per-row validator added, same simple table+method model already used for the
  // other 3 admin-only tables above.
  feature_flags:      ['GET', 'PATCH'],
  // checkpoint piece3_activity_tracking (2026-12-11) — read-only admin Activity dashboard.
  // Both functions already exist on Production's DB (2026-12-02 migration) and already validate
  // their own p_days ({1,7,15}) internally, returning an error shape rather than throwing — same
  // minimal table+method-only model as every other entry here; no extra shape validator added,
  // consistent with how this allowlist already treats every table except members.
  'rpc/activity_overview': ['POST'],
  'rpc/activity_list':     ['POST'],
};
// checkpoint uat_door3_posts_admin_sb (2026-11-24) — UAT_SB_RULES removed along with /uat-sb
// itself; admin_uat.html's posts calls now go through /uat-admin-sb's own rules (_UAT_ADMIN_RULES
// above), which already require a real admin pass, unlike the static token this replaced.
function _sbProxyTable(path) { return String(path || '').split('?')[0]; }
function _sbProxyAllowed(rules, path, method) {
  const allowedMethods = rules[_sbProxyTable(path)];
  return !!(allowedMethods && allowedMethods.includes(String(method || 'GET').toUpperCase()));
}
// checkpoint prodsb_allowlist_hardening (2026-10-21) — renamed from
// _sbProxyBlocksIsAdmin and extended to two more fields found during a Codex-prompted
// re-check: `mobile` (changing an EXISTING member's number via PATCH is an account-
// hijack primitive — confirmed zero legitimate call anywhere ever does this) and
// `pin_hash` (confirmed every real call only ever sets it to exactly `null`, the
// admin-reset case — any other value lets a caller plant a PIN of their own choosing
// on someone else's account, a full account takeover). `mobile` is only blocked on
// PATCH, since creating a brand-new member via POST legitimately must set it.
function _sbProxyBlocksSensitiveFields(path, method, bodyStr) {
  if (_sbProxyTable(path) !== 'members' || !bodyStr) return false;
  try {
    const parsed = JSON.parse(bodyStr);
    // PostgREST accepts a single object OR an array of objects (bulk insert) for POST —
    // checking only the top-level object would miss a dangerous value hidden inside an
    // array-wrapped body. Check every row.
    const rows = Array.isArray(parsed) ? parsed : [parsed];
    const isPatch = String(method || '').toUpperCase() === 'PATCH';
    return rows.some(r => {
      if (!r || typeof r !== 'object') return false;
      // Fail-safe: anything other than exactly `false`/`null` or absent is treated as
      // an attempt to set it (not just `=== true`), so string/number truthy variants
      // ("true", 1, etc.) can't slip past either.
      if ('is_admin' in r && r.is_admin !== false) return true;
      if (isPatch && 'mobile' in r) return true;
      if ('pin_hash' in r && r.pin_hash !== null) return true;
      return false;
    });
  } catch { return false; }
}

// ── PRIORITY A — PRODUCTION SECURITY (isolated candidate work, checkpoint wp3_priority_a,
// 2026-11-28) ─────────────────────────────────────────────────────────────────────────────
// New, production-scoped constructs. Kept entirely separate from the UAT equivalents above
// (own token maps, own helper names) per this project's standing environment-isolation rule —
// never share in-memory state between UAT and production, even though sharing the UAT token
// maps would likely work functionally (random tokens from two different Supabase projects are
// astronomically unlikely to collide). See TRADE2SPEND_WP3_SECURITY_REPORT.md for the full plan.

// Member session token for PRODUCTION members — parallel to _issueMemberToken/_validateMemberToken
// above (which are UAT's). Issued only by the new /verify-pin or /setup-pin routes below — the
// ONLY place a caller's claimed member_id is checked against a real credential (the PIN).
const _prodMemberSessionTokens = new Map(); // token -> { memberId, deviceId, tier, isAdmin, freeAccess, expiresAt }
const _prodMemberDeviceTokens  = new Map(); // deviceId -> token (reverse index, mirrors admin/UAT-member pattern)
const PROD_MEMBER_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // matches the UAT member token's TTL choice

// checkpoint prod_pass_sessions_column (2026-12-07) — restart-durability fix. The pass itself
// is still generated and used exactly as before; this only adds a one-way hash of it (never
// the raw pass) alongside its own expiry onto the SAME sessions row /verify-pin and /setup-pin
// already write, so _validateProdMemberToken's fallback below can recognize a still-valid pass
// after a restart wipes this in-memory map. Plain sha256 is appropriate here — the input is a
// uniformly random 24-byte value, not a low-entropy secret, so there is nothing for an
// attacker to guess from the hash alone (Codex-reviewed, checkpoint prod_pass_sessions_column).
function _sha256Hex(s) { return crypto.createHash('sha256').update(s).digest('hex'); }

// token/expiresAtMs are optional — when the caller (a fresh /verify-pin or /setup-pin) has
// already generated the pass itself (to write its hash into the SAME sessions call), pass both
// through here so the in-memory entry matches the durable row exactly, byte for byte. When
// omitted, behaves exactly as before (generates its own, 24h from now).
function _issueProdMemberToken(memberId, deviceId, tier, isAdmin, freeAccess, token, expiresAtMs) {
  const old = _prodMemberDeviceTokens.get(deviceId);
  if (old) _prodMemberSessionTokens.delete(old);
  token = token || crypto.randomBytes(24).toString('hex');
  const expiresAt = expiresAtMs || (Date.now() + PROD_MEMBER_TOKEN_TTL_MS);
  _prodMemberSessionTokens.set(token, { memberId, deviceId, tier, isAdmin: !!isAdmin, freeAccess: !!freeAccess, expiresAt });
  _prodMemberDeviceTokens.set(deviceId, token);
  return token;
}
// checkpoint prod_pass_sessions_column (2026-12-07) — now async: on an in-memory miss (e.g.
// right after a restart), falls back to the durable copy on the caller's own sessions row
// instead of failing outright. Keyed on the hash of the pass the caller actually presented —
// never on a client-claimed member_id/device_id — so this is exactly as hard to forge as the
// original pass itself. Honors the SAME is_active flag tonight's Gap 1 hooks already set on
// block/logout/reset-pin — there is no second place that could disagree with it, so a revoked
// device can never be restored this way, restart or not (Codex-reviewed, 2 rounds, clean).
async function _validateProdMemberToken(token) {
  if (!token) return null;
  const entry = _prodMemberSessionTokens.get(token);
  if (entry) {
    if (Date.now() > entry.expiresAt) { _prodMemberSessionTokens.delete(token); _prodMemberDeviceTokens.delete(entry.deviceId); return null; }
    return entry;
  }
  try {
    const hash = _sha256Hex(token);
    const nowIso = new Date().toISOString();
    const rows = await sbFetch(`sessions?session_token_hash=eq.${hash}&is_active=eq.true&session_token_expires_at=gt.${encodeURIComponent(nowIso)}&select=member_id,device_id,session_token_expires_at`);
    if (!rows || !rows.length) return null;
    const row = rows[0];
    const expiresAtMs = Date.parse(row.session_token_expires_at);
    if (!Number.isFinite(expiresAtMs)) return null;
    // Fresh tier/is_admin/free_access — never trust anything cached across a restart boundary;
    // same fields _issueProdMemberToken always takes from a real /verify-pin or /setup-pin.
    const members = await sbFetch(`members?id=eq.${row.member_id}&select=tier,is_admin,free_access`);
    const m = members && members[0];
    if (!m) return null;
    _issueProdMemberToken(row.member_id, row.device_id, m.tier, m.is_admin, m.free_access, token, expiresAtMs);
    return _prodMemberSessionTokens.get(token);
  } catch (e) {
    console.error('[prod-pass] restart-recovery lookup failed (non-fatal):', e.message);
    return null;
  }
}
// checkpoint gap1_production_port (2026-12-06) — Production equivalent of UAT's
// _revokeMemberDeviceToken (server.js:286). Called only after Supabase confirms the matching
// sessions row was actually updated (see /prod-sb's sessions-PATCH handling below) — never on
// a bare request claim, so this always revokes exactly the device whose row just changed.
function _revokeProdMemberDeviceToken(deviceId) {
  const old = _prodMemberDeviceTokens.get(deviceId);
  if (old) { _prodMemberSessionTokens.delete(old); _prodMemberDeviceTokens.delete(deviceId); }
}

// Production port of UAT's checkpoint session_24h (_uatFreshActiveSessions) — ported, not
// reinvented: a device counts toward the 2-device limit only if used in the last 24 hours
// (Production's member token also lasts 24h, matching PROD_MEMBER_TOKEN_TTL_MS above, so an
// older device cannot still be in a usable login state). Older "active" rows for this member
// are marked inactive first (best effort; if that fails, they are still not counted below).
async function _prodFreshActiveSessions(memberId) {
  const cutoff = encodeURIComponent(new Date(Date.now() - 24 * 3600000).toISOString());
  try { await sbFetch(`sessions?member_id=eq.${memberId}&is_active=eq.true&or=(last_active.lt.${cutoff},last_active.is.null)`, { method: 'PATCH', body: JSON.stringify({ is_active: false }), headers: { 'Prefer': 'return=minimal' } }); } catch (e) {}
  return sbFetch(`sessions?member_id=eq.${memberId}&is_active=eq.true&last_active=gte.${cutoff}&select=id`);
}

// checkpoint device_limit_atomic (2026-12-04) — serializes the entire
// "count active sessions -> write this device's row -> recount -> evict if
// over limit" sequence per member_id, closing the concurrent-request race
// Codex found (fullscope_2device, round 2 BLOCKER): two overlapping
// requests for the same member could each read a stale active-session
// count before either had written, letting both pass and leaving 3+
// devices active. This server runs as a single Node.js process (no
// cluster/worker_threads anywhere in this file; PM2 confirmed fork mode,
// 1 instance, 2026-12-04) so a plain in-process async queue, keyed by
// member_id, is sufficient to make this fully atomic -- no new database
// object, no SQL migration. Different members never block each other.
// Separate locks for UAT and Production: member_id comes from two
// different Supabase projects and must never share a namespace, even
// though both routes live in this one file.
function _makeMemberDeviceLock() {
  const locks = new Map(); // memberId -> tail Promise of the lock queue
  return function withLock(memberId, fn) {
    const prior = locks.get(memberId) || Promise.resolve();
    const settled = prior.then(fn, fn);
    const tail = settled.then(() => {}, () => {});
    locks.set(memberId, tail);
    tail.finally(() => { if (locks.get(memberId) === tail) locks.delete(memberId); });
    return settled;
  };
}
const withUatMemberDeviceLock = _makeMemberDeviceLock();
const withProdMemberDeviceLock = _makeMemberDeviceLock();

// Same "fresh entitlement" pattern as _memberIsUnlockedViewer/_freshEntitlement above, but
// reading PRODUCTION's own members table via sbFetch (never sbFetchUat).
const _prodFreshEntitlementCache = new Map();
const PROD_FRESH_ENTITLEMENT_TTL_MS = 15000;
async function _prodFreshEntitlement(memberId) {
  const hit = _prodFreshEntitlementCache.get(memberId);
  if (hit && Date.now() - hit.at < PROD_FRESH_ENTITLEMENT_TTL_MS) return hit;
  const rows = await sbFetch(`members?id=eq.${memberId}&select=tier,free_access,is_admin`);
  const result = { data: (rows && rows[0]) || null, at: Date.now() };
  _prodFreshEntitlementCache.set(memberId, result);
  return result;
}
async function _prodMemberIsUnlockedViewer(entry) {
  if (!entry) return false;
  let fresh;
  // FIX 2026-11-29 (review item 3): the lookup failing must NEVER fall back to the token's own
  // (possibly stale) entitlement snapshot — that was fail-OPEN (a member whose access was
  // revoked since their token was issued would still see paid content if the live check merely
  // errored). Any lookup failure now denies paid content outright, same as a genuine "member not
  // found" result. The only thing this costs is a rare extra redacted response during a real
  // Supabase outage — never incorrectly granted content.
  try { fresh = await _prodFreshEntitlement(entry.memberId); }
  catch (e) { console.error('[prodsb] _prodFreshEntitlement lookup failed — failing CLOSED (redacted), not falling back to the token\'s stale snapshot', e.message); return false; }
  if (!fresh.data) return false; // member row not found — fail CLOSED
  return !!(fresh.data.is_admin || fresh.data.tier === 'paid' || fresh.data.free_access);
}
// Same redaction engine as UAT's _redactPostsForFreeViewer, but fetching replies via sbFetch
// against production's own posts table (never sbFetchUat).
async function _prodRedactPostsForFreeViewer(rows) {
  if (!Array.isArray(rows) || !rows.length) return rows;
  const isLockableTradeAlertParent = r => r.post_type === 'trade_alert' && !r.parent_id && r.audience === 'paid_only';
  if (!T2SUnlock) {
    console.error('[prodsb] trade_unlock_shared.js unavailable — dropping paid_only trade_alert parents instead of risking an unredacted send.');
    return rows.filter(r => r.audience !== 'paid_only');
  }
  const kept = rows.filter(r => r.audience !== 'paid_only' || isLockableTradeAlertParent(r));
  const parentIds = kept.filter(isLockableTradeAlertParent).map(r => r.id);
  if (!parentIds.length) return kept;
  let repliesByParent = {};
  try {
    const reps = await sbFetch(`posts?is_deleted=eq.false&parent_id=in.(${parentIds.map(id => `"${id}"`).join(',')})&select=id,parent_id,content,audience,sent_at,created_at`);
    for (const r of (reps || [])) { (repliesByParent[r.parent_id] = repliesByParent[r.parent_id] || []).push(r); }
  } catch (e) {
    console.error('[prodsb] failed to fetch replies for unlock-state check — treating affected posts as fully locked.', e.message);
  }
  return kept.map(r => {
    if (!isLockableTradeAlertParent(r)) return r;
    const replies = repliesByParent[r.id] || [];
    const unlocked = T2SUnlock.getFreeUnlockedFields(replies, r.sent_at || r.created_at);
    if (unlocked.all) return r;
    return Object.assign({}, r, { content: T2SUnlock.redactPostContent(r.content, unlocked) });
  });
}

// Strips the real pin_hash VALUE out of any `sessions` GET response leaving this server,
// regardless of caller (closes "any member's PIN hash is readable via /prod-sb" — section 0 of
// TRADE2SPEND_WP3_SECURITY_REPORT.md). Replaces the value with a plain boolean so existing
// client code that only checks truthiness (login.html's checkMobile(), deciding setup-vs-pin
// screen) keeps working unchanged — only the actual hash string is removed from the wire.
// checkpoint prod_pass_sessions_column (2026-12-07) — also strips session_token_hash/
// session_token_expires_at from every sessions GET response through this same door, same
// reasoning as pin_hash: no admin screen has any legitimate need to see even a yes/no for
// these, so they're deleted outright rather than boolean-masked, unconditionally regardless
// of what the request's own select= asked for (Codex-reviewed, checkpoint
// prod_pass_sessions_column round 1 NON-BLOCKING, closed round 2).
function _stripSessionsPinHash(table, rows) {
  if (table !== 'sessions' || !Array.isArray(rows)) return rows;
  return rows.map(r => {
    if (!r) return r;
    let out = r;
    if (Object.prototype.hasOwnProperty.call(out, 'pin_hash')) out = Object.assign({}, out, { pin_hash: !!out.pin_hash });
    if (Object.prototype.hasOwnProperty.call(out, 'session_token_hash') || Object.prototype.hasOwnProperty.call(out, 'session_token_expires_at')) {
      out = Object.assign({}, out);
      delete out.session_token_hash;
      delete out.session_token_expires_at;
    }
    return out;
  });
}

// Extends the existing is_admin/mobile/pin_hash blocklist (_sbProxyBlocksSensitiveFields above,
// unchanged — still applies to EVERY caller including admins) with tier/free_access, but ONLY
// for a caller that hasn't proven admin identity via a real admin session token — an
// authenticated admin legitimately needs to change these (e.g. toggleTier()). Closes the
// "self-grant paid access via tier/free_access PATCH" finding (section 0).
function _sbProxyBlocksSensitiveFieldsProd(path, method, bodyStr, isAdminCaller) {
  if (_sbProxyBlocksSensitiveFields(path, method, bodyStr)) return true;
  if (isAdminCaller) return false;
  if (_sbProxyTable(path) !== 'members' || !bodyStr) return false;
  try {
    const parsed = JSON.parse(bodyStr);
    const rows = Array.isArray(parsed) ? parsed : [parsed];
    return rows.some(r => r && typeof r === 'object' && (('tier' in r) || ('free_access' in r)));
  } catch { return false; }
}

// checkpoint pin_hash_consolidated (2026-10-18) — UAT Supabase variant of sbFetch, used
// server-side by /uat-verify-pin, /uat-setup-pin, and the stale-lock cleanup job.
// checkpoint uat_phase5_rls_prep (2026-11-24) — switched from UAT_SB_KEY (the same public
// anon key sitting in uat.html's own page source) to UAT_SB_SVC_KEY (private, server-only,
// already proven working since 2026-11-10 via /uat-admin-sb). Confirmed via direct query of
// the live UAT database (pg_policies) that every table this function touches currently has a
// wide-open "proxy_all" policy for anon (ALL operations, no conditions) — so this key switch
// changes no observable behavior today; it only matters once that policy is later removed
// (tracked separately, not done here), at which point these calls keep working unaffected
// while the public key's own direct access actually gets cut off.
async function sbFetchUat(path, opts = {}) {
  const { headers: extraHdrs, ...rest } = opts;
  const r = await fetch(`${UAT_SB_URL}/rest/v1/${path}`, {
    ...rest,
    headers: { 'apikey': UAT_SB_SVC_KEY, 'Authorization': `Bearer ${UAT_SB_SVC_KEY}`, 'Content-Type': 'application/json', 'Prefer': 'return=representation', ...(extraHdrs || {}) }
  });
  const text = await r.text();
  return text ? JSON.parse(text) : [];
}

// checkpoint session_24h (2026-11-15) — UAT only. A device counts toward the 2-device limit only
// if it was used in the last 24 hours (the member pass also lasts 24h and the app forces a fresh
// login after 24h, so an older device cannot be in use). Older "active" rows for THIS member are
// marked inactive first (best effort; if that fails, they are still not counted).
async function _uatFreshActiveSessions(memberId) {
  const cutoff = encodeURIComponent(new Date(Date.now() - 24 * 3600000).toISOString());
  // A row with no last-used time is treated as old too (Codex 2026-11-15).
  try { await sbFetchUat(`sessions?member_id=eq.${memberId}&is_active=eq.true&or=(last_active.lt.${cutoff},last_active.is.null)`, { method: 'PATCH', body: JSON.stringify({ is_active: false }), headers: { 'Prefer': 'return=minimal' } }); } catch (e) {}
  return sbFetchUat(`sessions?member_id=eq.${memberId}&is_active=eq.true&last_active=gte.${cutoff}&select=id`);
}

// ── UAT ADMIN LOGIN (checkpoint uat_admin_login, 2026-11-10) ─────────────────────────
// UAT-only admin PIN login, admin pass and admin data door. Reads/writes the UAT DB only,
// via UAT_SB_SVC_KEY — never the prod DB, never the public anon key. Prod admin routes
// (/admin-verify-pin, /admin-setup-pin, _issueAdminToken, _executeSecretValid, /prod-sb)
// are untouched and never accept a UAT admin pass. No Telegram alerts (owner rule: UAT
// must never touch prod). A UAT admin's live passes in uat_auth_tokens ARE its device
// slots (max 2 devices, oldest evicted) — one record set, one database.
// Who is a UAT admin, their PIN hash and lock state live ONLY in uat_admins (no anon
// access) — NOT in members.is_admin / keep_alive_log, which the public anon key can still
// write until Phase 5 (Codex post-review BLOCKER, 2026-11-10). There is deliberately NO
// public set-PIN route in UAT: the owner (sole admin) sets/resets the UAT admin PIN hash
// directly in the UAT DB (owner decision 2026-11-10, Codex-agreed), so nothing exists for
// a stranger to claim.
const UAT_ADMIN_TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // same 8h window as the prod admin pass
const _uatAdminAttempts = new Map(); // adminId -> wrong PIN count (in-memory, same as prod _adminPinAttempts)
const _uatAdminRate = new Map();     // ip -> { count, reset } — own bucket, 20 / 5 min
const _UAT_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const _UAT_ADMIN_DEV_RE = /^adm_[0-9a-f]{32}$/;          // admin_uat.html getAdminDeviceId() format
const _UAT_SAFE_ID_RE = /^[A-Za-z0-9_-]{1,100}$/;         // member device ids in filters
const _UAT_ISO_RE = /^\d{4}-\d{2}-\d{2}(T[0-9:.]+(Z|[+-]\d{2}:?\d{2})?)?$/;

// Privileged UAT DB call. Throws on any non-2xx so every caller fails closed.
async function sbUatSvc(path, opts = {}) {
  if (!UAT_SB_SVC_KEY) throw new Error('UAT_SUPABASE_SERVICE_KEY not set');
  const { headers: extraHdrs, ...rest } = opts;
  const r = await fetch(`${UAT_SB_URL}/rest/v1/${path}`, {
    ...rest,
    headers: { 'Content-Type': 'application/json', 'Prefer': 'return=representation', ...(extraHdrs || {}), 'apikey': UAT_SB_SVC_KEY, 'Authorization': `Bearer ${UAT_SB_SVC_KEY}` }
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`UAT DB ${r.status}: ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : [];
}
function _uatTokHash(t) { return crypto.createHash('sha256').update(String(t)).digest('hex'); }
function _uatAdminRateOk(req) {
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  let e = _uatAdminRate.get(ip);
  if (!e || now > e.reset) { e = { count: 0, reset: now + 5 * 60 * 1000 }; _uatAdminRate.set(ip, e); }
  e.count++;
  return e.count <= 20;
}

// Issue a UAT admin pass. Only the sha256 of the pass is stored. Same 2-device rule as prod
// _registerAdminDeviceSlot: this device's older passes are revoked; if 2 OTHER devices still
// hold live passes, the oldest device's passes are revoked.
async function _uatIssueAdminPass(adminId, deviceId) {
  const nowIso = new Date().toISOString();
  const live = await sbUatSvc(`uat_auth_tokens?kind=eq.admin&member_id=eq.${adminId}&revoked_at=is.null&expires_at=gt.${encodeURIComponent(nowIso)}&select=device_id,created_at&order=created_at.asc`);
  await sbUatSvc(`uat_auth_tokens?kind=eq.admin&member_id=eq.${adminId}&device_id=eq.${deviceId}&revoked_at=is.null`, { method: 'PATCH', body: JSON.stringify({ revoked_at: nowIso }), headers: { 'Prefer': 'return=minimal' } });
  const others = [...new Set((live || []).map(r => r.device_id).filter(d => d !== deviceId))]; // oldest first
  if (others.length >= 2) {
    await sbUatSvc(`uat_auth_tokens?kind=eq.admin&member_id=eq.${adminId}&device_id=eq.${encodeURIComponent(others[0])}&revoked_at=is.null`, { method: 'PATCH', body: JSON.stringify({ revoked_at: nowIso }), headers: { 'Prefer': 'return=minimal' } });
  }
  const token = crypto.randomBytes(24).toString('hex');
  await sbUatSvc('uat_auth_tokens', { method: 'POST', body: JSON.stringify({ token_hash: _uatTokHash(token), kind: 'admin', member_id: adminId, device_id: deviceId, expires_at: new Date(Date.now() + UAT_ADMIN_TOKEN_TTL_MS).toISOString() }), headers: { 'Prefer': 'return=minimal' } });
  return token;
}

// Valid only if: right format, stored, kind=admin, not revoked, not expired, AND the member
// is still listed in uat_admins right now (fresh read every call, no cache — removing the
// row logs that admin out on their next action). Any DB error throws → caller rejects.
async function _uatValidateAdminPass(token) {
  if (typeof token !== 'string' || !/^[a-f0-9]{48}$/.test(token)) return null;
  const nowIso = new Date().toISOString();
  const rows = await sbUatSvc(`uat_auth_tokens?token_hash=eq.${_uatTokHash(token)}&kind=eq.admin&revoked_at=is.null&expires_at=gt.${encodeURIComponent(nowIso)}&select=member_id,device_id&limit=1`);
  if (!rows || !rows.length) return null;
  const adm = await sbUatSvc(`uat_admins?member_id=eq.${rows[0].member_id}&select=member_id&limit=1`);
  if (!adm || !adm.length) return null;
  return { adminId: rows[0].member_id, deviceId: rows[0].device_id };
}
// Looks up a UAT admin by member id. Returns { pin_hash, locked_at, name } or null.
async function _uatGetAdmin(adminId) {
  const a = await sbUatSvc(`uat_admins?member_id=eq.${adminId}&select=pin_hash,locked_at&limit=1`);
  if (!a || !a.length) return null;
  const mem = await sbUatSvc(`members?id=eq.${adminId}&select=name&limit=1`);
  return { ...a[0], name: (mem && mem[0] && mem[0].name) || 'Admin' };
}
async function _uatMemberIdByMobile(mobile) {
  const m = await sbUatSvc(`members?mobile=eq.${mobile.replace(/\+/g, '%2B')}&select=id&limit=1`);
  return m && m.length ? m[0].id : null;
}

// ── ACTIVITY TRACKING (checkpoint activity_stage2, 2026-11-12) ─────────────────────────
// Records member / limited-user activity into the database given by env.svc (UAT DB now;
// the SAME code is wired to the prod DB at the production release — nothing here is
// UAT-specific except the env object built below). Identity always comes from the member
// pass, never from the browser. Which actions exist / count as "active" comes from the
// activity_actions table (cached 5 min), not from this code.
const _ACT_DEV_RE  = /^[A-Za-z0-9_-]{1,100}$/;
const _ACT_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function _makeActivity(env) {
  let catalog = null, catalogAt = 0;
  const passCache = new Map();   // token hash -> { at, who }   (60s)
  const blockCache = new Map();  // device id -> { at, blocked } (60s)
  const rate = new Map();        // key -> { count, reset }
  function rateOk(key, limit) {
    const now = Date.now();
    let e = rate.get(key);
    if (!e || now > e.reset) { e = { count: 0, reset: now + 5 * 60 * 1000 }; rate.set(key, e); }
    if (rate.size > 20000) for (const [k, v] of rate) if (now > v.reset) rate.delete(k);
    e.count++;
    return e.count <= limit;
  }
  // checkpoint piece3_activity_tracking (2026-12-11) — Production-only master off-switch
  // (Tushar's Dec 9 decision: build tracking + the dashboard now, but nothing is actually
  // recorded until he explicitly says "enable"). UAT has no such flag and keeps working
  // exactly as before: env.flagTable is only set for the Production wiring below, so
  // trackingEnabled() short-circuits to always-on for UAT. Does NOT gate savePass()'s own
  // call to activity_clock_start — that already runs unconditionally on every real login,
  // independent of this flag, a pre-existing Piece 1/2 fact this flag was never meant to
  // reach (see the plan's §3a for why, and the resulting dashboard behavior Tushar
  // explicitly accepted). Fails closed: a read error, or no row at all, is treated as OFF,
  // not on — recording only ever starts from an explicit, readable `true`.
  // BUG FOUND IN PRODUCTION 2026-12-12 (post-release verification, before Codex re-review):
  // feature_flags.value is a jsonb column — confirmed live (`pg_typeof(value)` = 'jsonb') and
  // already treated as a real boolean elsewhere in this file (the existing
  // free_access_requests_enabled check compares `.value === false`, line ~7468). The first
  // version here compared against the STRING 'true' instead, so this always read as off
  // regardless of the real value — caught via live testing (dashboard stayed at zero after a
  // real tap test, confirmed via a direct curl to /prod-track-event, then isolated to this one
  // line by confirming getCatalog()/getSettings() both already work against the same tables).
  let trackOn = false, trackOnAt = 0;
  async function trackingEnabled() {
    if (!env.flagTable) return true;
    if (Date.now() - trackOnAt < 5 * 60 * 1000) return trackOn;
    try {
      const rows = await env.svc(`${env.flagTable}?key=eq.activity_tracking_enabled&select=value`);
      trackOn = !!(rows && rows[0] && rows[0].value === true);
    } catch (e) { trackOn = false; }
    trackOnAt = Date.now();
    return trackOn;
  }
  async function getCatalog() {
    if (catalog && Date.now() - catalogAt < 5 * 60 * 1000) return catalog;
    const rows = await env.svc('activity_actions?enabled=eq.true&select=action,is_engagement');
    catalog = new Map((rows || []).map(r => [r.action, !!r.is_engagement]));
    catalogAt = Date.now();
    return catalog;
  }
  // Member pass → { memberId, deviceId } or null. Fresh checks (cached 60s): member enabled,
  // has a PIN, not blocked, and this device's session still active — so a PIN reset, device
  // removal, disable or block stops tracking within a minute.
  async function resolvePass(token) {
    if (typeof token !== 'string' || !/^[a-f0-9]{48}$/.test(token)) return null;
    const h = _uatTokHash(token);
    const c = passCache.get(h);
    if (c && Date.now() - c.at < 60000) return c.who;
    let who = null;
    // checkpoint prod_pass_sessions_column (2026-12-07, Codex post-review round 2, real
    // regression caught before anything deployed) — env.memoryPass is _validateProdMemberToken
    // for Production, which this same checkpoint made async (it now has its own restart-
    // recovery fallback, see that function). Calling an async function without awaiting it
    // returns a Promise object, which is always truthy — `if (mem)` would have always been
    // true, with mem.memberId/mem.deviceId always undefined, breaking activity-pass
    // resolution for every Production member. `await` here is safe for UAT's still-synchronous
    // _validateMemberToken too (awaiting a plain, non-Promise value is a no-op pass-through).
    const mem = await env.memoryPass(token);
    if (mem) who = { memberId: mem.memberId, deviceId: mem.deviceId };
    // env.authTokenTable: DB fallback for when the in-memory token map misses (e.g. after a
    // server restart). UAT has this table; Production does not — but Production's own
    // memoryPass (_validateProdMemberToken) now has its own restart-recovery built in (same
    // checkpoint as above), so it no longer needs this separate table to survive a restart.
    // Skipped entirely when env.authTokenTable is falsy — same outcome as
    // "not found", not an error.
    else if (env.authTokenTable) {
      const nowIso = new Date().toISOString();
      const t = await env.svc(`${env.authTokenTable}?token_hash=eq.${h}&kind=eq.member&revoked_at=is.null&expires_at=gt.${encodeURIComponent(nowIso)}&select=member_id,device_id&limit=1`);
      if (t && t.length) who = { memberId: t[0].member_id, deviceId: t[0].device_id };
    }
    if (who) {
      const [m, sess] = await Promise.all([
        env.svc(`members?id=eq.${who.memberId}&select=status,pin_hash,free_access_blocked&limit=1`),
        env.svc(`sessions?member_id=eq.${who.memberId}&device_id=eq.${encodeURIComponent(who.deviceId)}&is_active=eq.true&select=id&limit=1`),
      ]);
      const r = m && m[0];
      if (!r || r.status !== 'enabled' || !r.pin_hash || r.free_access_blocked === true || !sess || !sess.length) who = null;
    }
    passCache.set(h, { at: Date.now(), who });
    if (passCache.size > 5000) passCache.clear();
    return who;
  }
  // Active 24h "app" block on this device → its activity is ignored.
  async function deviceAppBlocked(deviceId) {
    const c = blockCache.get(deviceId);
    if (c && Date.now() - c.at < 60000) return c.blocked;
    // A read failure throws (route → 500): nothing is recorded and the app retries later.
    const rows = await env.svc(`device_blocks?device_id=eq.${encodeURIComponent(deviceId)}&scope=eq.app&select=blocked_until`);
    const now = Date.now();
    const blocked = (rows || []).some(b => !b.blocked_until || Date.parse(b.blocked_until) > now);
    blockCache.set(deviceId, { at: Date.now(), blocked });
    if (blockCache.size > 5000) blockCache.clear();
    return blocked;
  }
  function cleanDetails(d) {
    const o = {};
    if (!d || typeof d !== 'object') return o;
    if (typeof d.tab === 'string' && /^[a-z_]{1,30}$/.test(d.tab)) o.tab = d.tab;
    if (typeof d.post_id === 'string' && _ACT_UUID_RE.test(d.post_id)) o.post_id = d.post_id;
    if (typeof d.cta === 'string' && /^[a-z0-9_]{1,40}$/.test(d.cta)) o.cta = d.cta;
    if (typeof d.source === 'string' && /^[a-z_]{1,30}$/.test(d.source)) o.source = d.source;
    if (Number.isInteger(d.duration_sec) && d.duration_sec >= 0 && d.duration_sec <= 86400) o.duration_sec = d.duration_sec;
    return o;
  }
  // body: { token?, device_id, device_type?, events: [{ action, data }] }
  async function track(body, ip) {
    const events = Array.isArray(body.events) ? body.events.slice(0, 20) : [];
    if (!events.length) return { status: 400, out: { ok: false, error: 'events required' } };
    if (!rateOk('ip:' + ip, 600)) return { status: 429, out: { ok: false } };
    let memberId = null, deviceId = null;
    if (body.token) {
      const who = await resolvePass(body.token);
      if (!who) return { status: 401, out: { ok: false, error: 'login again' } };
      memberId = who.memberId; deviceId = who.deviceId;
    } else {
      deviceId = String(body.device_id || '');
      if (!_ACT_DEV_RE.test(deviceId)) return { status: 400, out: { ok: false, error: 'device_id required' } };
    }
    if (!rateOk('who:' + (memberId || deviceId), 240)) return { status: 429, out: { ok: false } };
    if (await deviceAppBlocked(deviceId)) return { status: 200, out: { ok: true, recorded: 0 } };
    const cat = await getCatalog();
    const deviceType = body.device_type === 'mobile' || body.device_type === 'desktop' ? body.device_type : null;
    const rows = []; let engaged = false;
    for (const e of events) {
      if (!e || typeof e.action !== 'string' || !cat.has(e.action)) continue;
      rows.push({ member_id: memberId, device_id: deviceId, action: e.action, details: cleanDetails(e.data), device_type: deviceType });
      if (cat.get(e.action)) engaged = true;
    }
    if (!rows.length) return { status: 200, out: { ok: true, recorded: 0 } };
    // checkpoint piece3_activity_tracking — rate limiting, blocking and catalog filtering above
    // all still apply while off (no reason to relax abuse protection just because recording is
    // paused); only the actual write is skipped. Client sees the same 200 either way.
    if (!(await trackingEnabled())) return { status: 200, out: { ok: true, recorded: 0 } };
    await env.svc('member_activity', { method: 'POST', body: JSON.stringify(rows), headers: { 'Prefer': 'return=minimal' } });
    if (engaged && memberId) {
      const now = new Date().toISOString(); // server time — the browser's clock is never used
      await env.svc('member_activity_state', { method: 'POST', body: JSON.stringify({ member_id: memberId, last_activity_at: now, updated_at: now }), headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' } });
    }
    return { status: 200, out: { ok: true, recorded: rows.length, engaged: !!(engaged && memberId) } }; // activity_stage3: engaged → app hides the inactivity notice
  }
  // body: { device_id } — limited users' "app is open" signal, for the Online count only.
  async function visitorPing(body, ip) {
    const deviceId = String(body.device_id || '');
    if (!_ACT_DEV_RE.test(deviceId)) return { status: 400, out: { ok: false } };
    if (!rateOk('ping:' + ip, 60)) return { status: 429, out: { ok: false } };
    if (await deviceAppBlocked(deviceId)) return { status: 200, out: { ok: true } };
    if (!(await trackingEnabled())) return { status: 200, out: { ok: true } };
    await env.svc('visitor_pings', { method: 'POST', body: JSON.stringify({ device_id: deviceId, last_seen: new Date().toISOString() }), headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' } });
    return { status: 200, out: { ok: true } };
  }
  // Save the member pass (hash only) so tracking survives a server restart. One live pass
  // per member+device: older ones are revoked first.
  async function savePass(token, memberId, deviceId, ttlMs) {
    if (!_ACT_UUID_RE.test(String(memberId)) || !_ACT_DEV_RE.test(String(deviceId))) return;
    let err = null;
    // Skipped entirely when env.authTokenTable is falsy (Production) — see resolvePass above
    // for why. Not an error: the activity_clock_start call below still runs regardless.
    if (env.authTokenTable) try {
      const nowIso = new Date().toISOString();
      await env.svc(`${env.authTokenTable}?kind=eq.member&member_id=eq.${memberId}&device_id=eq.${encodeURIComponent(deviceId)}&revoked_at=is.null`, { method: 'PATCH', body: JSON.stringify({ revoked_at: nowIso }), headers: { 'Prefer': 'return=minimal' } });
      await env.svc(env.authTokenTable, { method: 'POST', body: JSON.stringify({ token_hash: _uatTokHash(token), kind: 'member', member_id: memberId, device_id: deviceId, expires_at: new Date(Date.now() + ttlMs).toISOString() }), headers: { 'Prefer': 'return=minimal' } });
    } catch (e) { err = e; }
    // activity_stage3: a real PIN login starts the 72h clock for an approved member (the DB
    // function decides; login itself is never counted as activity).
    try { await env.svc('rpc/activity_clock_start', { method: 'POST', body: JSON.stringify({ p_member: memberId }) }); }
    catch (e) { err = err || e; }
    if (err) throw err;
  }
  async function nightly() { return env.svc('rpc/activity_nightly', { method: 'POST', body: '{}' }); }

  // ── activity_stage3 (2026-11-12, rev 2): timers in MARKET DAYS (Mon-Fri, not an NSE holiday).
  // All numbers come from activity_settings; counting is done by DB functions, so the notice and
  // the removal always agree.
  let settings = null, settingsAt = 0, hints = null, hintsAt = 0;
  async function getSettings() {
    if (settings && Date.now() - settingsAt < 5 * 60 * 1000) return settings;
    const rows = await env.svc('activity_settings?select=key,value');
    const o = {}; (rows || []).forEach(r => { o[r.key] = r.value; });
    const num = (k, d) => { const n = parseInt(o[k], 10); return Number.isFinite(n) && n > 0 ? n : d; };
    const remove = num('inactivity_remove_days', 5);
    let notice = num('inactivity_notice_days', 3);
    if (notice >= remove) notice = Math.max(1, remove - 1);
    settings = { idle_minutes: num('idle_logout_minutes', 120), remove_days: remove, notice_days: notice, check_minutes: num('inactivity_check_minutes', 15), reapply_days: num('reapply_quick_days', 30) };
    settingsAt = Date.now();
    return settings;
  }
  // Member-facing "what counts as activity" — only enabled, engaging actions with a hint.
  async function getHints() {
    if (hints && Date.now() - hintsAt < 5 * 60 * 1000) return hints;
    const rows = await env.svc('activity_actions?enabled=eq.true&is_engagement=eq.true&member_hint=not.is.null&select=member_hint,hint_order&order=hint_order.asc.nullslast');
    hints = (rows || []).map(r => String(r.member_hint)).filter(h => h.length && h.length <= 60).slice(0, 20);
    hintsAt = Date.now();
    return hints;
  }
  // body: { token? }. Anyone: the settings numbers + the activity list (nothing personal).
  // A valid member pass also gets that member's own market days without activity (approved
  // free members with a running clock only; nothing while the holiday list is missing).
  async function status(body, ip) {
    if (!rateOk('st:' + ip, 120)) return { status: 429, out: { ok: false } };
    const s = await getSettings();
    const out = { ok: true, idle_minutes: s.idle_minutes, notice_days: s.notice_days, remove_days: s.remove_days, reapply_days: s.reapply_days, activities: await getHints() };
    if (body && body.token) {
      const who = await resolvePass(body.token);
      if (who) {
        const r = await env.svc('rpc/activity_member_status', { method: 'POST', body: JSON.stringify({ p_member: who.memberId }) });
        if (r && r.tracked === true && Number.isInteger(r.days_inactive) && Number.isInteger(r.days_left)) {
          out.days_inactive = r.days_inactive;
          out.days_left = r.days_left;
        }
      }
    }
    return { status: 200, out };
  }
  async function sweep() { return env.svc('rpc/activity_inactivity_sweep', { method: 'POST', body: '{}' }); }
  async function checkMinutes() { return (await getSettings()).check_minutes; }

  // NSE holiday list. From 15 Dec (India time) the server tries once a day to fetch NEXT year's
  // list from NSE (read-only) until it is saved; it also fills the CURRENT year if it is ever
  // missing. Telegram on success; from 31 Dec a daily reminder while still missing. While the
  // current year is missing, removals pause (DB side), so nobody loses access by mistake.
  const MON = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
  function parseNseHolidays(j) {
    const rows = j && Array.isArray(j.CM) ? j.CM : [];
    const out = [];
    for (const r of rows) {
      const m = /^(\d{2})-([A-Z][a-z]{2})-(\d{4})$/.exec(String(r && r.tradingDate || ''));
      if (!m || !MON[m[2]]) continue;
      const name = String(r.description || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 120);
      if (!name) continue;
      out.push({ day: `${m[3]}-${MON[m[2]]}-${m[1]}`, name, source: 'nse' });
    }
    return out;
  }
  // A year is loaded only when its "fully loaded" marker exists (written AFTER all its dates).
  async function hasYear(y) {
    const r = await env.svc(`market_holiday_years?year=eq.${y}&select=year&limit=1`);
    return Array.isArray(r) && r.length > 0;
  }
  async function holidaySync(y) {
    if (await hasYear(y)) return { year: y, status: 'present' };
    const rows = (parseNseHolidays(await env.fetchNse())).filter(r => r.day.startsWith(y + '-'));
    if (!rows.length) return { year: y, status: 'not_published' };
    await env.svc('market_holidays', { method: 'POST', body: JSON.stringify(rows), headers: { 'Prefer': 'resolution=ignore-duplicates,return=minimal' } });
    await env.svc('market_holiday_years', { method: 'POST', body: JSON.stringify({ year: y, source: 'nse' }), headers: { 'Prefer': 'resolution=ignore-duplicates,return=minimal' } });
    return { year: y, status: 'saved', count: rows.length };
  }
  let holTriedDay = '';
  async function holidayTick(now = Date.now()) {
    const ist = new Date(now + 5.5 * 3600000);
    const day = ist.toISOString().slice(0, 10);
    if (holTriedDay === day) return null;
    const y = ist.getUTCFullYear(), mo = ist.getUTCMonth() + 1, d = ist.getUTCDate();
    const targets = [y];
    if (mo === 12 && d >= 15) targets.push(y + 1);
    const done = [];
    for (const t of targets) {
      try {
        const r = await holidaySync(t);
        done.push(r);
        if (r.status === 'saved') env.notify(`✅ ${env.label}: NSE market holidays for ${t} saved (${r.count} dates). Inactivity removals use them automatically.`);
        else if (r.status === 'not_published' && (t === y || (mo === 12 && d === 31)))
          env.notify(`⚠️ ${env.label}: NSE market holidays for ${t} not found yet. ${t === y ? 'Inactivity removals are PAUSED until the list is added.' : 'Will try again tomorrow.'}`);
      } catch (e) {
        done.push({ year: t, status: 'error', error: e.message });
        if (t === y || (mo === 12 && d === 31)) env.notify(`⚠️ ${env.label}: could not fetch NSE market holidays for ${t} (${e.message}). ${t === y ? 'Inactivity removals are PAUSED.' : 'Will try again tomorrow.'}`);
      }
    }
    holTriedDay = day;
    return done;
  }
  return { track, visitorPing, savePass, nightly, status, sweep, checkMinutes, holidayTick, parseNseHolidays };
}
// UAT wiring. Only built when the UAT private key is set; every call goes to the UAT DB.
// activity_stage3: NSE holiday fetch (read-only, December only + if the current year is missing)
// and Telegram notes go through these two env hooks.
// Same headers + session cookie the existing NSE market feed uses (NSE_HEADERS / refreshNSECookies).
async function _fetchNseHolidays() {
  if (!_nseCookies || Date.now() - _nseCookieTs > 10 * 60 * 1000) await refreshNSECookies();
  const url = 'https://www.nseindia.com/api/holiday-master?type=trading';
  let r = await ft(url, { headers: { ...NSE_HEADERS, 'Cookie': _nseCookies } }, 15000);
  if (!r.ok) { await refreshNSECookies(); r = await ft(url, { headers: { ...NSE_HEADERS, 'Cookie': _nseCookies } }, 15000); }
  if (!r.ok) throw new Error('NSE ' + r.status);
  return r.json();
}
const _uatActivity = UAT_SB_SVC_KEY ? _makeActivity({ svc: sbUatSvc, memoryPass: _validateMemberToken,
  fetchNse: _fetchNseHolidays, notify: t => { tgSend(t).catch(() => {}); }, label: 'UAT', authTokenTable: 'uat_auth_tokens' }) : null;

// Production Activity wiring (Full-Scope candidate, 2026-12-02 — owner-approved full
// replacement of member login/admin/activity logic, confirmed explicitly this date).
// _makeActivity(env) was already written environment-parameterized for exactly this —
// "same code wired to prod at release" (see the activity_stage2 deploy comment above).
//
// NOT sbFetch directly: sbFetch() never checks response.ok (deliberate project-wide
// quirk, documented at its own definition and multiple call sites above — kept that way
// everywhere else). _makeActivity's internals rely on real exceptions for fail-closed
// behavior (e.g. deviceAppBlocked's own comment: "A read failure throws (route → 500):
// nothing is recorded"). sbUatSvc already throws on non-2xx; sbSvcProd mirrors that
// exact behavior for Production's own DB, so _makeActivity's fail-closed assumptions
// hold identically in both environments.
async function sbSvcProd(path, opts = {}) {
  const { headers: extraHdrs, ...rest } = opts;
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, {
    ...rest,
    headers: { 'Content-Type': 'application/json', 'Prefer': 'return=representation', ...(extraHdrs || {}), 'apikey': SB_KEY, 'Authorization': `Bearer ${SB_KEY}` }
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`Production DB ${r.status}: ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : [];
}
// NEW external dependency flag (per project rule — flag before adding): this reuses
// _fetchNseHolidays, the SAME outbound call to nseindia.com already approved for UAT
// only (2026-11-12). Wiring it into Production is a SEPARATE approval, not inherited
// automatically from the UAT approval — flagged explicitly in this increment's report,
// not silently activated. The candidate builds it; nothing calls it until deployed.
const _prodActivity = _makeActivity({ svc: sbSvcProd, memoryPass: _validateProdMemberToken,
  fetchNse: _fetchNseHolidays, notify: t => { tgSend(t).catch(() => {}); }, label: 'PROD',
  // checkpoint piece3_activity_tracking — Production-only master off-switch (see trackingEnabled()
  // inside _makeActivity). UAT's own wiring above omits this key on purpose, so UAT keeps recording
  // unconditionally exactly as it always has.
  flagTable: 'feature_flags' });

// Removes PIN hashes from any reply, at any depth (embedded rows included).
function _uatRedactHashes(v) {
  if (Array.isArray(v)) return v.map(_uatRedactHashes);
  if (v && typeof v === 'object') {
    const o = {};
    for (const [k, x] of Object.entries(v)) { if (k === 'pin_hash' || k === 'admin_pin_hash') continue; o[k] = _uatRedactHashes(x); }
    return o;
  }
  return v;
}

// /uat-admin-sb rules: exactly the admin actions admin_uat.html performs today (approvals,
// active/inactive, member management, device blocks, PIN reset/unlock queue, free-access
// switch). Anything not listed → 403. Writes: exact filter shape + allowed fields + values.
const _uatIsBool = v => v === true || v === false;
const _uatIsIso = v => typeof v === 'string' && _UAT_ISO_RE.test(v);
const _uatIsDateOrNull = v => v === null || _uatIsIso(v);
const _UAT_ADMIN_RULES = {
  members: {
    GET: true,
    PATCH: { filter: [['id', 'uuid']], fields: {
      free_access: _uatIsBool,
      free_access_blocked: _uatIsBool,
      status: v => v === 'enabled' || v === 'disabled',
      tier: v => v === 'free' || v === 'paid',
      subscription_end: _uatIsDateOrNull,
      acquisition_source: v => v === 'free' || v === 'free_to_paid' || v === 'direct_paid',
      pin_hash: v => v === null,
    } },
    POST: { filter: [], required: ['mobile', 'name', 'tier'], fields: {
      mobile: v => typeof v === 'string' && /^\+91\d{10}$/.test(v),
      name: v => typeof v === 'string' && v.trim().length > 0 && v.length <= 60,
      tier: v => v === 'free' || v === 'paid',
      status: v => v === 'enabled',
      is_admin: v => v === false,
      tour_completed: v => v === false,
      acquisition_source: v => v === 'free' || v === 'direct_paid',
      subscription_end: _uatIsDateOrNull,
    } },
  },
  sessions: {
    GET: true,
    // checkpoint gap2_admin_device_block (2026-11-30) — PATCH is now 2 alternatives,
    // same existing pattern access_requests.PATCH below already uses. The first is
    // the pre-existing member-wide shape (handlePinReset/_mgLogoutDevices/memberBlock),
    // completely unchanged. The second is new: a per-device block for an approved
    // member, added alongside it, never replacing it. _uatFilterOk's strict
    // keys.length === spec.length check (below) means a request naming both
    // member_id and device_id can never match the first alternative, and a request
    // naming only member_id can never match the second — mutually exclusive by
    // construction, not by convention.
    PATCH: [
      { filter: [['member_id', 'uuid']], fields: {
        is_active: v => v === false,
        locked_until: v => v === null,
        failed_attempts_today: v => v === 0,
      } },
      { filter: [['member_id', 'uuid'], ['device_id', 'safe']], fields: {
        is_active: v => v === false,
      } },
    ],
  },
  access_requests: {
    GET: true,
    PATCH: [
      { filter: [['id', 'uuid']], fields: { status: v => v === 'approved' || v === 'rejected' || v === 'blocked', last_rejected_at: _uatIsIso,
        reviewed_at: _uatIsIso, block_reason: v => v === null || v === 'person' || v === 'device' || v === 'removed' } }, // activity_stage2: + reviewed_at, block_reason; small_batch B4: + removed (admin Remove access)
      { filter: [['device_id', 'safe'], ['status', 'pending']], fields: { status: v => v === 'blocked', reviewed_at: _uatIsIso, block_reason: v => v === 'device' } },
    ],
  },
  audit_log: {
    GET: true,
    POST: { filter: [], required: ['event_type'], fields: {
      event_type: v => v === 'access_approved' || v === 'access_rejected' || v === 'number_blocked' || v === 'access_unblocked', // activity_stage2: + access_unblocked
      event_data: v => !!v && typeof v === 'object' && !Array.isArray(v),
    } },
    // Server forces the extra condition, so only queue rows can ever be deleted.
    DELETE: { filter: [['id', 'uuid']], fields: {}, appendFilter: 'event_type=in.(pin_reset_request,unlock_request)' },
  },
  device_blocks: {
    GET: true,
    POST: { filter: [], required: ['device_id'], fields: {
      device_id: v => typeof v === 'string' && _UAT_SAFE_ID_RE.test(v),
      reason: v => typeof v === 'string' && v.length <= 200,
      // activity_stage2: 24-hour "app" block for suspicious limited-user activity (max 30 days ahead)
      scope: v => v === 'requests' || v === 'app',
      blocked_until: v => _uatIsIso(v) && Date.parse(v) > Date.now() && Date.parse(v) <= Date.now() + 30 * 86400000,
    } },
    DELETE: { filter: [['device_id', 'safe']], fields: {} },
  },
  // activity_stage2 — read-only, for the admin Activity screen (Stage 4). Admin door only;
  // these tables are NOT on the general /uat-sb list and are locked from the public key.
  member_activity: { GET: true },
  member_activity_state: { GET: true },
  activity_actions: { GET: true },
  activity_settings: { GET: true },
  activity_daily: { GET: true },
  activity_hourly: { GET: true },
  visitor_pings: { GET: true },
  // activity_stage4 (2026-11-17) — Activity screen: two READ-ONLY database functions that count and
  // list (no table access added). Only the period (1/7/15) and fixed-shape names/keys pass; the
  // functions themselves also refuse anything else and are locked from the public key.
  'rpc/activity_overview': { POST: { filter: [], required: ['p_days'], fields: {
    p_days: v => v === 1 || v === 7 || v === 15,
  } } },
  'rpc/activity_list': { POST: { filter: [], required: ['p_metric', 'p_days'], fields: {
    p_metric: v => typeof v === 'string' && /^[a-z0-9_]{2,40}$/.test(v),
    p_days: v => v === 1 || v === 7 || v === 15,
    p_key: v => typeof v === 'string' && /^[A-Za-z0-9_:-]{1,100}$/.test(v),
  } } },
  feature_flags: {
    GET: q => q.get('key') === 'eq.free_access_requests_enabled',
    PATCH: { filter: [['key', 'free_access_requests_enabled']], fields: { value: _uatIsBool, updated_at: _uatIsIso } },
  },
  // checkpoint uat_door3_posts_admin_sb (2026-11-24) — closes the old /uat-sb static-token door
  // by giving admin_uat.html's posts calls a real rule here instead, same as every other
  // table above. Fields/values match EVERY real admin_uat.html posts write exactly (compose
  // trade alert/general/banner, follow-up, unlock-follow-up, delete/deactivate) — no length
  // cap on content (Codex-found: trade_alert/follow_up content has no existing length limit
  // anywhere today; an arbitrary cap here could reject a real post that currently works).
  posts: {
    GET: true,
    POST: { filter: [], required: ['content', 'post_type', 'audience', 'allow_sharing', 'is_deleted', 'sent_at'], fields: {
      content: v => typeof v === 'string' && v.trim().length > 0,
      post_type: v => v === 'trade_alert' || v === 'general' || v === 'banner' || v === 'follow_up',
      audience: v => v === 'all' || v === 'paid_only',
      allow_sharing: _uatIsBool,
      is_deleted: v => v === false,
      sent_at: _uatIsIso,
      parent_id: v => _UAT_UUID_RE.test(v),
    } },
    PATCH: { filter: [['id', 'uuid']], fields: { is_deleted: v => v === true } },
  },
};
function _uatFilterOk(q, spec) {
  const keys = [...q.keys()];
  if (keys.length !== spec.length || new Set(keys).size !== keys.length) return false;
  return spec.every(([k, kind]) => {
    const v = q.get(k);
    if (typeof v !== 'string' || !v.startsWith('eq.')) return false;
    const x = v.slice(3);
    if (kind === 'uuid') return _UAT_UUID_RE.test(x);
    if (kind === 'safe') return _UAT_SAFE_ID_RE.test(x);
    return x === kind; // literal value
  });
}
function _uatBodyOk(bodyStr, rule) {
  let b; try { b = JSON.parse(bodyStr || 'null'); } catch { return false; }
  if (!b || typeof b !== 'object' || Array.isArray(b)) return false; // single row only
  const keys = Object.keys(b);
  if (!keys.length) return false;
  if (!keys.every(k => Object.prototype.hasOwnProperty.call(rule.fields, k) && rule.fields[k](b[k]))) return false;
  return (rule.required || []).every(k => Object.prototype.hasOwnProperty.call(b, k));
}

// ── /uat-member-sb MEMBER-OWN-DATA RULES (checkpoint uat_member_phase3, 2026-11-21) ──────
// Unlike _UAT_ADMIN_RULES (a trusted admin may touch any row), every rule below is checked
// against the CALLING member's own identity from a valid, currently-issued member token
// (_validateMemberToken's entry.memberId) — never anything the client sends in the request.
// Covers uat.html's LOGGED-IN call sites only (posts already had its own door since Oct 25,
// unchanged here). uat.html's and login_uat.html's PRE-LOGIN / anonymous call sites (mobile
// number lookups, new-member registration, the device-based access_requests rate-limit
// check, unlock_request/pin_reset_request audit events) are explicitly NOT covered — they
// keep using the direct anon-key path unchanged, pending a later Phase 4. feature_flags and
// device_blocks carry no member data, so they are allowed through this same door even with
// no token (same treatment the existing posts-GET redaction already gives a free/anonymous
// viewer below).
function _uatmOnlyKeys(q, allowed) {
  const keys = [...q.keys()];
  return keys.length === new Set(keys).size && keys.every(k => allowed.includes(k));
}
function _uatmEq(q, key, val) { return q.get(key) === `eq.${val}`; }
function _uatmOptEq(q, key, val) { const v = q.get(key); return v === null || v === `eq.${val}`; }
function _uatmSafeId(q, key) { const v = q.get(key); return typeof v === 'string' && v.startsWith('eq.') && _UAT_SAFE_ID_RE.test(v.slice(3)); }
function _uatmOptSafeId(q, key) { return q.get(key) === null || _uatmSafeId(q, key); }
function _uatmUuidEq(q, key) { const v = q.get(key); return typeof v === 'string' && v.startsWith('eq.') && _UAT_UUID_RE.test(v.slice(3)); }
function _uatmSelect(q, allowed) {
  const sel = q.get('select');
  if (sel === null) return false;
  const parts = sel.split(',');
  return parts.length === new Set(parts).size && parts.every(f => allowed.includes(f));
}
function _uatmJsonObj(bodyStr) {
  let b; try { b = JSON.parse(bodyStr || 'null'); } catch { return null; }
  return (b && typeof b === 'object' && !Array.isArray(b)) ? b : null;
}
// in.(uuid,uuid,...) — used only by the one cross-member post_shares "who liked this" read.
const _UAT_UUID_LIST_RE = /^in\.\((?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:,(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})){0,49}\)$/i;

const _UAT_MEMBER_NOAUTH_RULES = {
  // Read-only, no member data, allowed even with a missing/invalid token.
  feature_flags: {
    GET: q => _uatmOnlyKeys(q, ['key', 'select']) && q.get('key') === 'eq.free_access_requests_enabled' && _uatmSelect(q, ['value']),
  },
  device_blocks: {
    GET: q => (_uatmOnlyKeys(q, ['device_id', 'select']) || _uatmOnlyKeys(q, ['device_id', 'scope', 'select']))
      && _uatmSafeId(q, 'device_id') && _uatmOptEq(q, 'scope', 'app') && _uatmSelect(q, ['blocked_until']),
  },
  // The "who liked these posts" read (fetchLikes in uat.html) runs with NO login guard —
  // free/anonymous browsers see like counts too — so it must stay reachable with no token,
  // same as feature_flags/device_blocks above. The like/unlike WRITE is different (guarded
  // client-side by `if (!memberId) return`) and stays in _UAT_MEMBER_AUTH_RULES below.
  post_shares: {
    GET: q => _uatmOnlyKeys(q, ['post_id', 'platform', 'select']) && _UAT_UUID_LIST_RE.test(q.get('post_id') || '')
      && q.get('platform') === 'eq._like' && _uatmSelect(q, ['post_id', 'member_id']),
  },
};

// Everything below requires a real, currently-valid member token (entry). Filter checks bind
// to entry.memberId; write bodies are re-built SERVER-SIDE below (never the client's claimed
// member_id/timestamps) wherever that matters.
const _UAT_MEMBER_AUTH_RULES = {
  members: {
    GET: (q, entry) => _uatmOnlyKeys(q, ['id', 'select']) && _uatmEq(q, 'id', entry.memberId)
      && _uatmSelect(q, ['free_access', 'free_access_blocked', 'status', 'tier', 'is_admin', 'pin_hash', 'tour_completed']),
    PATCH: (q, entry) => _uatmOnlyKeys(q, ['id']) && _uatmEq(q, 'id', entry.memberId),
  },
  sessions: {
    GET: (q, entry) => _uatmOnlyKeys(q, ['member_id', 'device_id', 'is_active', 'select', 'order']) && _uatmEq(q, 'member_id', entry.memberId)
      && _uatmOptSafeId(q, 'device_id') && _uatmOptEq(q, 'is_active', 'true') && (q.get('order') === null || q.get('order') === 'last_active.desc')
      && _uatmSelect(q, ['is_active', 'id', 'device_id', 'device_type', 'last_active']),
    PATCH: (q, entry) => {
      if (!_uatmEq(q, 'member_id', entry.memberId) || !_uatmSafeId(q, 'device_id')) return null;
      if (_uatmOnlyKeys(q, ['member_id', 'device_id', 'is_active']) && _uatmEq(q, 'is_active', 'true')) return 'logout_or_heartbeat';
      if (_uatmOnlyKeys(q, ['id', 'member_id', 'device_id']) && _uatmUuidEq(q, 'id')) return 'remove_device';
      return null;
    },
  },
  access_requests: {
    GET: (q, entry) => _uatmOnlyKeys(q, ['member_id', 'order', 'limit', 'select']) && _uatmEq(q, 'member_id', entry.memberId)
      && (q.get('order') === null || q.get('order') === 'created_at.desc') && (q.get('limit') === null || q.get('limit') === '1')
      && _uatmSelect(q, ['id', 'status', 'last_rejected_at', 'block_reason', 'name', 'reviewed_at']),
    POST: () => true, // no filter on a POST; body is validated/rebuilt separately
  },
  read_receipts: {
    GET: (q, entry) => {
      if (_uatmOnlyKeys(q, ['post_id', 'member_id']) && _uatmUuidEq(q, 'post_id') && _uatmEq(q, 'member_id', entry.memberId)) return true;
      if (_uatmOnlyKeys(q, ['member_id', 'select']) && _uatmEq(q, 'member_id', entry.memberId) && _uatmSelect(q, ['post_id', 'opened_at'])) return true;
      return false;
    },
    POST: () => true,
  },
  push_subscriptions: {
    GET: (q, entry) => _uatmOnlyKeys(q, ['member_id', 'device_id', 'select']) && _uatmEq(q, 'member_id', entry.memberId)
      && _uatmSafeId(q, 'device_id') && _uatmSelect(q, ['id']),
    DELETE: (q, entry) => _uatmOnlyKeys(q, ['member_id', 'device_id']) && _uatmEq(q, 'member_id', entry.memberId) && _uatmSafeId(q, 'device_id'),
    POST: () => true,
  },
  post_shares: {
    // GET (the "who liked" read) deliberately NOT listed here — it's in
    // _UAT_MEMBER_NOAUTH_RULES above since it has no login guard client-side.
    DELETE: (q, entry) => _uatmOnlyKeys(q, ['post_id', 'member_id', 'platform']) && _uatmUuidEq(q, 'post_id')
      && _uatmEq(q, 'member_id', entry.memberId) && q.get('platform') === 'eq._like',
    POST: () => true,
  },
  audit_log: {
    POST: () => true,
  },
};

// Rebuilds the exact write body to forward to Supabase, from the client's claimed body,
// the caller's OWN identity (entry), and (for sessions) which PATCH shape matched above.
// Returns null to reject. Anything not explicitly reconstructed here is dropped — the
// client's JSON is never forwarded as-is for these tables.
function _uatmBuildWriteBody(table, cand, entry, claimed) {
  const b = _uatmJsonObj(claimed);
  if (!b) return null;
  const keys = Object.keys(b);
  if (table === 'members') {
    if (keys.length === 1 && keys[0] === 'last_seen' && _uatIsIso(b.last_seen)) return JSON.stringify({ last_seen: new Date().toISOString() });
    if (keys.length === 1 && keys[0] === 'tour_completed' && b.tour_completed === true) return JSON.stringify({ tour_completed: true });
    return null;
  }
  if (table === 'sessions') {
    if (cand === 'logout_or_heartbeat') {
      if (keys.length === 1 && keys[0] === 'is_active' && b.is_active === false) return JSON.stringify({ is_active: false });
      if (keys.length === 1 && keys[0] === 'last_active' && _uatIsIso(b.last_active)) return JSON.stringify({ last_active: new Date().toISOString() });
      return null;
    }
    if (cand === 'remove_device') {
      if (keys.length === 3 && b.is_active === false && b.failed_attempts_today === 0 && 'locked_until' in b) {
        return JSON.stringify({ is_active: false, locked_until: new Date(Date.now() + 30 * 60000).toISOString(), failed_attempts_today: 0 });
      }
      return null;
    }
    return null;
  }
  if (table === 'access_requests') {
    if (keys.length !== 7) return null;
    const okName = typeof b.name === 'string' && b.name.trim().length > 0 && b.name.length <= 60;
    const okConsent = b.consent_text === "I understand that Trade2Spend is not SEBI registered. All trade alerts and posts are for educational purposes only and do not constitute investment advice. I accept full responsibility for my own trading decisions.";
    const okDevType = b.device_type === 'mobile' || b.device_type === 'desktop';
    if (!okName || !okConsent || !okDevType || typeof b.device_id !== 'string' || !_UAT_SAFE_ID_RE.test(b.device_id) || !_uatIsIso(b.consented_at) || b.status !== 'pending') return null;
    return JSON.stringify({ member_id: entry.memberId, name: b.name, consent_text: b.consent_text, device_id: b.device_id, device_type: b.device_type, consented_at: b.consented_at, status: 'pending' });
  }
  if (table === 'read_receipts') {
    if (keys.length !== 5 || typeof b.post_id !== 'string' || !_UAT_UUID_RE.test(b.post_id) || !_uatIsIso(b.delivered_at) || !_uatIsIso(b.opened_at) || typeof b.device_id !== 'string' || !_UAT_SAFE_ID_RE.test(b.device_id)) return null;
    return JSON.stringify({ post_id: b.post_id, member_id: entry.memberId, delivered_at: b.delivered_at, opened_at: b.opened_at, device_id: b.device_id });
  }
  if (table === 'push_subscriptions') {
    if (keys.length !== 4 || typeof b.device_id !== 'string' || !_UAT_SAFE_ID_RE.test(b.device_id) || !b.subscription_json || typeof b.subscription_json !== 'object' || !_uatIsIso(b.last_used)) return null;
    return JSON.stringify({ member_id: entry.memberId, device_id: b.device_id, subscription_json: b.subscription_json, last_used: b.last_used });
  }
  if (table === 'post_shares') {
    if (keys.length !== 4 || typeof b.post_id !== 'string' || !_UAT_UUID_RE.test(b.post_id) || b.platform !== '_like' || !_uatIsIso(b.shared_at)) return null;
    return JSON.stringify({ post_id: b.post_id, member_id: entry.memberId, platform: '_like', shared_at: b.shared_at });
  }
  if (table === 'audit_log') {
    if (b.event_type !== 'sebi_consent') return null; // only event this door accepts; unlock_request/pin_reset_request stay on the Phase 4 path
    if (!b.event_data || typeof b.event_data !== 'object' || Array.isArray(b.event_data)) return null;
    if (typeof b.device_id !== 'string' || !_UAT_SAFE_ID_RE.test(b.device_id) || (b.device_type !== 'mobile' && b.device_type !== 'desktop')) return null;
    return JSON.stringify({ event_type: 'sebi_consent', member_id: entry.memberId, device_id: b.device_id, device_type: b.device_type, event_data: b.event_data });
  }
  return null;
}

// ── WEB PUSH — native implementation (RFC 8291 + RFC 8292, no npm dep) ───────
import crypto from 'crypto';
const { subtle } = crypto.webcrypto;
const VAPID_PUB  = 'BMVcAP6cf_uh6aCRXruTXZsnFdraj6fI7mRjPWLjhVPGkdGYTGYqxpyipQC0kNfZqVRJ79UOybp4whv-QSlQkxA';
const VAPID_PRIV = 'McOnJkFaCJ2hZ76hBzEcuX8kGlvfHEMgN6hUUhW6alU';
const CUG_MOBILES = ['+918888888888']; // T2S-PROD-20260715-003: CUG test numbers — only these devices get audience=cug_test push notifications

function b64uDec(s) { const p='='.repeat((4-s.length%4)%4); return Buffer.from((s+p).replace(/-/g,'+').replace(/_/g,'/'),'base64'); }
function b64uEnc(b) { return Buffer.from(b).toString('base64url'); }

async function hmacSha256(key, data) {
  const k = await subtle.importKey('raw', key, {name:'HMAC',hash:'SHA-256'}, false, ['sign']);
  return Buffer.from(await subtle.sign('HMAC', k, data));
}
async function hkdfExpand(prk, info, len) {
  let prev = Buffer.alloc(0), out = [];
  for (let i = 1; i <= Math.ceil(len/32); i++) {
    prev = await hmacSha256(prk, Buffer.concat([prev, Buffer.from(info,'binary'), Buffer.from([i])]));
    out.push(prev);
  }
  return Buffer.concat(out).slice(0, len);
}

async function vapidJwt(audience) {
  const hdr  = b64uEnc(JSON.stringify({typ:'JWT',alg:'ES256'}));
  const pay  = b64uEnc(JSON.stringify({aud:audience, exp:Math.floor(Date.now()/1000)+43200, sub:'mailto:tusharsood.2010@gmail.com'}));
  const tbs  = `${hdr}.${pay}`;
  const pub  = b64uDec(VAPID_PUB);
  const key  = await subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:b64uEnc(pub.slice(1,33)),y:b64uEnc(pub.slice(33,65)),d:b64uEnc(b64uDec(VAPID_PRIV))},{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
  const sig  = Buffer.from(await subtle.sign({name:'ECDSA',hash:'SHA-256'}, key, Buffer.from(tbs)));
  return `${tbs}.${b64uEnc(sig)}`;
}

async function encryptPush(subKeys, plaintext) {
  const recvPub = b64uDec(subKeys.p256dh), authSec = b64uDec(subKeys.auth);
  const sKP = await subtle.generateKey({name:'ECDH',namedCurve:'P-256'}, true, ['deriveBits']);
  const sPub = Buffer.from(await subtle.exportKey('raw', sKP.publicKey));
  const rKey = await subtle.importKey('raw', recvPub, {name:'ECDH',namedCurve:'P-256'}, false, []);
  const ss   = Buffer.from(await subtle.deriveBits({name:'ECDH',public:rKey}, sKP.privateKey, 256));
  const prk1 = await hmacSha256(authSec, ss);
  const ikm  = await hkdfExpand(prk1, 'WebPush: info\x00' + recvPub.toString('binary') + sPub.toString('binary'), 32);
  const salt = crypto.randomBytes(16);
  const prk2 = await hmacSha256(salt, ikm);
  const cek  = await hkdfExpand(prk2, 'Content-Encoding: aes128gcm\x00', 16);
  const iv   = await hkdfExpand(prk2, 'Content-Encoding: nonce\x00', 12);
  const aKey = await subtle.importKey('raw', cek, {name:'AES-GCM'}, false, ['encrypt']);
  const ct   = Buffer.from(await subtle.encrypt({name:'AES-GCM',iv}, aKey, Buffer.concat([Buffer.from(plaintext), Buffer.from([0x02])])));
  const rs   = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([sPub.length]), sPub, ct]);
}

async function sendWebPush(subJson, payload) {
  const sub  = typeof subJson === 'string' ? JSON.parse(subJson) : subJson;
  const ep   = new URL(sub.endpoint);
  const jwt  = await vapidJwt(`${ep.protocol}//${ep.host}`);
  const body = await encryptPush(sub.keys, payload);
  return new Promise((resolve, reject) => {
    const req = https.request({ hostname:ep.hostname, port:ep.port||443, path:ep.pathname+ep.search, method:'POST', family:4,
      headers:{'Authorization':`vapid t=${jwt},k=${VAPID_PUB}`,'Content-Type':'application/octet-stream','Content-Encoding':'aes128gcm','Content-Length':body.length,'TTL':'86400'}
    }, r => { r.resume(); resolve(r.statusCode); });
    req.on('error', reject);
    req.write(body); req.end();
  });
}
console.log('Web push ready (native) ✓');

async function sendPushToMember(memberId, { title, body, url = 'https://app.trade2spend.com/#updates' }) {
  try {
    const subs = await sbFetch(`push_subscriptions?member_id=eq.${memberId}&select=id,subscription_json&order=last_used.desc`);
    if (!subs || !subs.length) return 0;
    let sent = 0;
    for (const sub of subs) {
      try {
        const sc = await sendWebPush(sub.subscription_json, JSON.stringify({ title, body, tag: `t2s-fa-${memberId.slice(0,8)}`, url }));
        if (sc === 410 || sc === 404) sbFetch(`push_subscriptions?id=eq.${sub.id}`, { method: 'DELETE', headers: { 'Prefer': 'return=minimal' } }).catch(() => {});
        else sent++;
      } catch {}
    }
    return sent;
  } catch (e) { console.error('[sendPushToMember]', e.message); return 0; }
}

// checkpoint pin_hash_consolidated (2026-10-18) — UAT variant of sendPushToMember.
// excludeDeviceId lets the caller skip the device that triggered the alert (e.g. the
// device that just got PIN-locked) so the notification only reaches the member's OTHER
// registered devices. Failures are swallowed — this must never block or delay a lockout.
async function sendPushToMemberUat(memberId, { title, body, url = 'https://app.trade2spend.com/UAT/uat.html' }, excludeDeviceId = null) {
  try {
    let q = `push_subscriptions?member_id=eq.${memberId}&select=id,device_id,subscription_json&order=last_used.desc`;
    const subs = await sbFetchUat(q);
    if (!subs || !subs.length) return 0;
    let sent = 0;
    for (const sub of subs) {
      if (excludeDeviceId && sub.device_id === excludeDeviceId) continue;
      try {
        const sc = await sendWebPush(sub.subscription_json, JSON.stringify({ title, body, tag: `t2s-uat-pin-${memberId.slice(0,8)}`, url }));
        if (sc === 410 || sc === 404) sbFetchUat(`push_subscriptions?id=eq.${sub.id}`, { method: 'DELETE', headers: { 'Prefer': 'return=minimal' } }).catch(() => {});
        else sent++;
      } catch {}
    }
    return sent;
  } catch (e) { console.error('[sendPushToMemberUat]', e.message); return 0; }
}

const VALID_EXPIRIES     = ['weekly','next weekly','monthly'];
const SPOT_TOKENS = {
  // checkpoint kotak_index_string_name 2026-10-16 — same fix as INDEX_TOKENS: indices need
  // the string name, not a numeric token.
  NIFTY:     { exchange_segment: 'nse_cm', name: 'Nifty 50' },
  BANKNIFTY: { exchange_segment: 'nse_cm', name: 'Nifty Bank' },
  SENSEX:    { exchange_segment: 'bse_cm', name: 'SENSEX' }
};

// ── IN-MEMORY STATE ───────────────────────────────────────────────────────────
let session = { token: null, sid: null, rid: null, auth: null, hsServerId: null, baseUrl: null, lastLogin: 0 };
let state   = { trades: {}, paperMode: true, dailyPnl: 0, orderCount: 0, pendingAction: null, lastResetDate: null };

// In-memory lock replaces Redis NX
const _locks = new Map();
function kvLock(key, ttlSec = 45) {
  const now = Date.now();
  if (_locks.has(key) && _locks.get(key) > now) return false;
  _locks.set(key, now + ttlSec * 1000);
  return true;
}
function kvUnlock(key) { _locks.delete(key); }

let marketScraperInterval = null;
let _latestMarketData    = null;
let _marketHoliday       = false; // manual holiday override — set via /market-holiday endpoint
let _kotakLotSizes       = {};    // lot sizes extracted from Kotak scrip master — keyed by instrument (NIFTY/BANKNIFTY/SENSEX)
let _optionChain         = {}; // key: "NIFTY-23900-PE" → LTP (Kotak primary, NSE fallback)
let _bseDownloadLog      = []; // last BSE scrip master download attempt results
let _scripMaster         = {}; // key: "NIFTY-23900-PE-19JUN2025" → numeric token string
let _scripMasterCM       = {}; // NSE cash-market EQ stocks only: SYMBOLNAME → numeric pSymbol token (checkpoint realtime_price_sourcing). Rebuilt every scrip master refresh — self-heals if Kotak ever changes a token.
let _scripMasterTs       = 0;  // last successful scrip master download (with current data)
let _scripMasterAttemptTs = 0; // last attempt — rate-limits retries to 10 min when stale
let _expiryDates         = {}; // { NIFTY:{current,next,monthly}, BANKNIFTY:{...}, ... } from scrip master
let _activeContracts     = []; // [{instrument,strike,type,expiry,postId}] parsed from Supabase
let _activeContractsTs   = 0;  // last Supabase refresh timestamp
let _contractsMutexLocked = false; // prevents parallel refreshActiveContracts() executions
let _optionHighs         = {}; // key → { high: number, postId: string } — max LTP since session start
let _optionLows          = {}; // key → { low: number, postId: string, action: string } — min LTP since session start (for SELL trades)
let _slMinPerPost        = {}; // postId → min LTP seen this session — SL breach persists even after CMP recovery
let _slLevelPerPost      = {}; // postId → SL level last seen — companion to _slMinPerPost for SL-change awareness
let _slMapsDate          = null; // IST date of the market-hours check that last reset the SL maps — persisted so restarts keep same-day values
let _trigMaxPerPost      = {}; // postId → max LTP seen this session — BUY trigger persists past a revert
let _trigMinPerPost      = {}; // postId → min LTP seen this session — SELL trigger persists past a revert
let _trigMapsDate        = null; // IST date of the market-hours check that last reset the trigger maps — persisted so restarts keep same-day values
let _highPostedToday     = false; // guard: post [HIGH:X] follow-up only once per close
let _kotakLtpInterval    = null; // 5-second Kotak LTP fetch interval
let _sbAlertDate         = null; // date string of last daily reset for SL alerts
let _sbSlAlertedToday    = new Set(); // post IDs where SL auto-follow-up already posted today
let _sbTrigAlertDate     = null;
let _sbTrigAlertedToday  = new Set(); // post IDs where trigger auto-follow-up already posted today
let _resolveAlertSentDate = null; // date string when 3:20 PM resolve alert was sent
let _scraperStopAlerted  = false; // prevents repeat Telegram alerts for scraper-stopped-during-market-hours
let _sessionExpiryWarned = false; // prevents repeat Telegram alerts for session near expiry
let _morningCheckDone    = null; // date string when morning health check was sent today
let _pendingBugFixes     = {};   // uuid → { file, find, replace, summary } awaiting Telegram approval
let _ltpZeroSince        = 0;    // timestamp when optionLTPs first went empty during market hours
let _ltpConsecFailures   = 0;    // consecutive network failures on current LTP URL — triggers failover to backup
let _optionChainTs       = {};   // key → Date.now() of last successful LTP fetch — staleness detection
let _lastPushBody        = '';   // dedup guard: body of last broadcast push sent (fallback when no postId)
let _lastPushTs          = 0;    // dedup guard: timestamp of last broadcast push sent
// postId-based push dedup — persisted to disk so VM restarts don't reset it
const PUSH_SENT_FILE = path.join(__dirname, '.push_sent.json');
const _pushSentMap   = new Map(); // postId → timestamp (ms)
function loadPushSent() {
  try {
    const raw = JSON.parse(fs.readFileSync(PUSH_SENT_FILE, 'utf8'));
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    for (const [id, ts] of Object.entries(raw)) {
      if (ts > cutoff) _pushSentMap.set(id, ts);
    }
    console.log(`[push-dedup] Loaded ${_pushSentMap.size} sent postIds from disk`);
  } catch {}
}
function savePushSent() {
  try { fs.writeFileSync(PUSH_SENT_FILE, JSON.stringify(Object.fromEntries(_pushSentMap))); } catch {}
}
let _lastRealPriceTs     = 0;    // timestamp of last cycle where ≥1 index price came from a live source (not cache fallback)
let _scraperRanTodayIST  = null; // IST date string of first scraper start today — distinguishes normal 9:15 start from mid-session crash

// checkpoint stale_index_per_index_tracking (2026-10-26) — _lastRealPriceTs above only
// proves AT LEAST ONE of Nifty/Sensex/BankNifty was live this cycle; it does not prove
// the OTHERS were. Each index needs its OWN last-live-fetch time so a single index that
// keeps failing (while the other two succeed) can be detected instead of silently riding
// along, mislabeled "fresh", under the shared timestamp. Seeded at startup the same way
// _lastRealPriceTs already is (see loadMarketSnapshotLocal() call site) — same baseline
// for all three initially, diverging independently from there as each index's own
// fetches succeed or fail. Diagnostic/alerting only — never sent to the PWA (/market
// response is untouched by this checkpoint).
let _idxLastGoodTs   = { NIFTY: 0, SENSEX: 0, BANKNIFTY: 0 };
let _idxStaleAlerted = { NIFTY: false, SENSEX: false, BANKNIFTY: false };
const IDX_STALE_ALERT_MS = 15 * 60 * 1000; // 15 min — matches the figure already shared with Tushar

function loadHolidayState() {
  try {
    const d = JSON.parse(fs.readFileSync(HOLIDAY_FILE, 'utf8'));
    const ist = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    if (d.date === ist.toDateString()) { _marketHoliday = !!d.holiday; console.log(`[holiday] Restored: ${_marketHoliday}`); }
  } catch {}
}

function saveHolidayState() {
  try {
    const ist = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    fs.writeFileSync(HOLIDAY_FILE, JSON.stringify({ date: ist.toDateString(), holiday: _marketHoliday }));
  } catch {}
}

function loadState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const data = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      if (data.session) session = { ...session, ...data.session };
      // Nifty 50 last-known-good values — restored unconditionally, NOT date-gated (unlike
      // optionHighs/trigger/SL maps below), since a pre-restart value is explicitly required
      // to keep showing until that stock succeeds again (checkpoint kotak50_persist, 2026-10-16).
      if (data.kotak50LastGood) { _kotak50LastGood = data.kotak50LastGood; console.log(`Restored ${Object.keys(_kotak50LastGood).length} kotak50 last-known values from state`); }
      // Override dead/missing baseUrl — gw-napi decommissioned Sep 2026; mnapi unreachable from VM DNS
      if (!session.baseUrl || session.baseUrl === 'https://gw-napi.kotaksecurities.com' || session.baseUrl === 'https://mnapi.kotaksecurities.com') {
        session.baseUrl = 'https://mis.kotaksecurities.com';
      }
      if (data.state)   state   = { ...state,   ...data.state };
      // Restore intraday option highs — only if from same IST trading day
      if (data.optionHighs && data.optionHighsDate) {
        const todayIST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })).toDateString();
        if (data.optionHighsDate === todayIST) {
          Object.entries(data.optionHighs).forEach(([k,v]) => {
            // RC-4 FIX: old format = plain number (no postId); new format = { high, last, postId }
            if (typeof v === 'number') {
              _optionHighs[k] = { high: v, last: 0, postId: null };
            } else {
              _optionHighs[k] = { high: v.high || 0, last: v.last || 0, postId: v.postId || null };
            }
          });
          console.log(`Restored ${Object.keys(_optionHighs).length} option highs from state`);
        }
      }
      // Restore intraday option lows — only if from same IST trading day
      if (data.optionLows && data.optionLowsDate) {
        const todayIST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })).toDateString();
        if (data.optionLowsDate === todayIST) {
          Object.entries(data.optionLows).forEach(([k,v]) => {
            _optionLows[k] = { low: v.low, postId: v.postId || null, action: v.action || 'BUY' }; // RC-4 FIX: restore postId
          });
          console.log(`Restored ${Object.keys(_optionLows).length} option lows from state`);
        }
      }
      // Restore per-post trigger extremes — only if saved after today's first market-hours check (trigger_restart_persist)
      if (data.trigDate) {
        const todayIST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })).toDateString();
        if (data.trigDate === todayIST) {
          _trigMaxPerPost = data.trigMaxPerPost || {};
          _trigMinPerPost = data.trigMinPerPost || {};
          _trigMapsDate   = data.trigDate;
          console.log(`Restored trigger extremes for ${Object.keys(_trigMaxPerPost).length} posts from state`);
        }
      }
      // Restore per-post SL memory (min LTP + SL level, together) — only if saved after today's first market-hours check (sl_restart_persist)
      if (data.slDate) {
        const todayIST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })).toDateString();
        if (data.slDate === todayIST) {
          _slMinPerPost   = data.slMinPerPost   || {};
          _slLevelPerPost = data.slLevelPerPost || {};
          _slMapsDate     = data.slDate;
          console.log(`Restored SL memory for ${Object.keys(_slLevelPerPost).length} posts from state`);
        }
      }
      console.log(`State loaded: ${Object.keys(state.trades).length} trades`);
    }
  } catch (e) { console.error('loadState error:', e.message); }
}

async function saveState() {
  try {
    const todayIST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })).toDateString();
    const highsSnap = Object.fromEntries(Object.entries(_optionHighs).map(([k,v]) => [k, { high: v.high, last: v.last || 0, postId: v.postId || null }])); // RC-4 FIX: persist postId for new-trade detection after VM restart
    const lowsSnap  = Object.fromEntries(Object.entries(_optionLows).map(([k,v]) => [k, { low: v.low, action: v.action, postId: v.postId || null }])); // RC-4 FIX: persist postId
    // Atomic write (tmp + rename) so a crash mid-write never leaves state.json unreadable. Trigger maps saved with
    // _trigMapsDate (set only by a market-hours check) so pre-open ticks are never restored — trigger_restart_persist.
    try { const _tmp = STATE_FILE + '.tmp'; fs.writeFileSync(_tmp, JSON.stringify({ session, state, optionHighs: highsSnap, optionHighsDate: todayIST, optionLows: lowsSnap, optionLowsDate: todayIST, trigMaxPerPost: _trigMaxPerPost, trigMinPerPost: _trigMinPerPost, trigDate: _trigMapsDate, slMinPerPost: _slMinPerPost, slLevelPerPost: _slLevelPerPost, slDate: _slMapsDate, kotak50LastGood: _kotak50LastGood }, null, 2)); fs.renameSync(_tmp, STATE_FILE); } catch (e) { console.error('saveState write error:', e.message); }
  } catch (e) {
    console.error('saveState error:', e.message);
    tgAlert(`⚠️ State save failed: ${e.message}`).catch(() => {});
  }
}

// ── FETCH WITH TIMEOUT ────────────────────────────────────────────────────────
async function ft(url, options = {}, ms = FETCH_TIMEOUT) {
  const ctrl  = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } catch (e) {
    if (e.name === 'AbortError') throw new Error(`Timed out after ${ms}ms`);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

// ── KOTAK FETCH (native https, forces IPv4 — Kotak rejects IPv6 from GCloud) ──
function ftKotak(url, options = {}, ms = FETCH_TIMEOUT) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const lib = u.protocol === 'https:' ? https : http;
    const body = options.body ? (Buffer.isBuffer(options.body) ? options.body : Buffer.from(String(options.body))) : null;
    const reqOpts = {
      hostname: u.hostname,
      port:     u.port || (u.protocol === 'https:' ? 443 : 80),
      path:     u.pathname + (u.search || ''),
      method:   (options.method || 'GET').toUpperCase(),
      headers:  { ...(options.headers || {}), ...(body ? { 'Content-Length': body.length } : {}) },
      family:   4  // force IPv4 — Kotak servers don't respond on IPv6
    };
    const timer = setTimeout(() => { req.destroy(); reject(new Error(`Timed out after ${ms}ms`)); }, ms);
    const req = lib.request(reqOpts, (res) => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        clearTimeout(timer);
        const text = Buffer.concat(chunks).toString('utf8');
        resolve({
          ok:     res.statusCode >= 200 && res.statusCode < 300,
          status: res.statusCode,
          text:   () => Promise.resolve(text),
          json:   () => { try { return Promise.resolve(JSON.parse(text)); } catch(e) { return Promise.reject(e); } }
        });
      });
    });
    req.on('error', e => { clearTimeout(timer); reject(e); });
    if (body) req.write(body);
    req.end();
  });
}

// ── KOTAK SHARED RATE PACER (checkpoint kotak_shared_pacer, 2026-10-17) ──────
// Kotak's documented limit is 10 req/sec shared across ALL APIs on the account.
// Every Kotak-calling feature used to fire independently with zero coordination,
// which caused real recurring HTTP 429s (confirmed in VM logs) hitting the index
// feed and the Nifty 50 list in the same window. This gate makes every one of
// them check in before sending, so the combined rate across all of them stays
// under the limit by design.
//
// Sliding 1000ms window, not a fixed ticker — counts by *send* time only, so a
// slow/delayed response never lets extra requests slip out. The check-and-reserve
// step is synchronous (no await between reading the count and pushing the new
// send), so concurrent callers (e.g. Nifty 50's 5-at-a-time batches) can never
// race past the ceiling — Node's single-threaded event loop runs that step for
// one caller fully before the next caller's turn.
// priority=true (index / option LTP / legacy SL check) is capped at 2 of the 8
// slots/sec; priority=false (Nifty 50 bulk list) can use the rest — guaranteeing
// it at least 6/sec even if priority traffic spikes, since priority never exceeds 2.
const KOTAK_PACER_WINDOW_MS    = 1000;
const KOTAK_PACER_CEILING      = 8; // 2 below Kotak's documented 10/sec, as headroom
// Bulk (Nifty 50) is guaranteed CEILING - PRIORITY_CAP = 6 slots/sec minimum at all times,
// since priority can never exceed this cap regardless of how its traffic is timed/staggered.
const KOTAK_PACER_PRIORITY_CAP = 2;
let _kotakPacerSends = []; // [{ t, priority }] — send timestamps in the trailing window
let _kotakPacerPausedUntil = 0;
let _kotakPacerBackoffMs = 2000;
let _kotakPacerLastPauseAt = 0;

function _kotakPacerPrune(now) {
  while (_kotakPacerSends.length && now - _kotakPacerSends[0].t >= KOTAK_PACER_WINDOW_MS) _kotakPacerSends.shift();
}

async function kotakPacerAcquire(priority) {
  for (;;) {
    const now = Date.now();
    if (now < _kotakPacerPausedUntil) {
      await new Promise(r => setTimeout(r, _kotakPacerPausedUntil - now));
      continue;
    }
    _kotakPacerPrune(now);
    const total = _kotakPacerSends.length;
    const canSend = priority
      ? (total < KOTAK_PACER_CEILING && _kotakPacerSends.filter(s => s.priority).length < KOTAK_PACER_PRIORITY_CAP)
      : (total < KOTAK_PACER_CEILING);
    if (canSend) { _kotakPacerSends.push({ t: now, priority }); return; }
    await new Promise(r => setTimeout(r, 15)); // short recheck, not a fixed release interval
  }
}

// Call whenever any Kotak response comes back HTTP 429 — pauses the ENTIRE shared
// queue (account-wide budget was exceeded a moment ago, not just this one request's
// fault), with exponential backoff if it keeps happening (2s → 4s → 8s, capped 10s).
function kotakPacerOn429() {
  const now = Date.now();
  _kotakPacerBackoffMs = (now - _kotakPacerLastPauseAt < 10000) ? Math.min(_kotakPacerBackoffMs * 2, 10000) : 2000;
  _kotakPacerPausedUntil = now + _kotakPacerBackoffMs;
  _kotakPacerLastPauseAt = now;
  console.log(`[KotakPacer] 429 received — pausing shared queue for ${_kotakPacerBackoffMs}ms`);
}

// ── TELEGRAM ──────────────────────────────────────────────────────────────────
async function tgSend(text, keyboard = null) {
  if (!BOT_TOKEN || !CHAT_ID) return null;
  const body = { chat_id: CHAT_ID, text, parse_mode: 'HTML' };
  if (keyboard) body.reply_markup = JSON.stringify(keyboard);
  if (body.text.length > 4000) body.text = body.text.slice(0, 4000) + '\n<i>...truncated</i>';
  try {
    const r = await ft(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    }, 5000);
    const d = await r.json();
    if (d.ok) return d.result.message_id;
    console.error('tgSend API error:', d.description);
  } catch (e) { console.error('tgSend error:', e.message); }
  return null;
}

async function tgSendPhoto(photoUrl, caption) {
  if (!BOT_TOKEN || !CHAT_ID) return;
  try {
    await ft(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: CHAT_ID, photo: photoUrl, caption: caption || '', parse_mode: 'HTML' })
    }, 8000);
  } catch(e) { console.error('tgSendPhoto error:', e.message); }
}

async function tgEdit(msgId, text, keyboard = null) {
  if (!msgId) return;
  const body = { chat_id: CHAT_ID, message_id: msgId, text, parse_mode: 'HTML' };
  if (keyboard !== null) body.reply_markup = JSON.stringify(keyboard);
  if (body.text.length > 4000) body.text = body.text.slice(0, 4000) + '\n<i>...truncated</i>';
  try {
    await ft(`https://api.telegram.org/bot${BOT_TOKEN}/editMessageText`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    }, 5000);
  } catch (e) { console.error('tgEdit error:', e.message); }
}

async function tgAnswer(cbId, text = '') {
  try {
    await ft(`https://api.telegram.org/bot${BOT_TOKEN}/answerCallbackQuery`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ callback_query_id: cbId, text })
    }, 3000);
  } catch {}
}

async function tgAlert(text) {
  if (!BOT_TOKEN || !CHAT_ID) return;
  try {
    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: CHAT_ID, text, parse_mode: 'HTML' })
    });
  } catch {}
}

// ── HELPERS ───────────────────────────────────────────────────────────────────
function istTime() {
  return new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour12: false });
}
function pnlSign(n) { return n >= 0 ? '🟢 +' : '🔴 '; }
function fmtINR(n)  { return `₹${Math.abs(n).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`; }

function resolveExpiry(expiryStr, instrument) {
  const s = (expiryStr || '').toLowerCase().trim();
  const MONTHS = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
  if (MONTHS.some(m => s.includes(m.toLowerCase()))) return expiryStr.toUpperCase();
  const instr = (instrument || '').toUpperCase();
  // Use actual expiry dates from Kotak scrip master when available
  const ed = _expiryDates && _expiryDates[instr];
  if (ed) {
    if (s === 'weekly' || s === 'current weekly') return ed.currentRaw;
    if (s === 'next weekly') return ed.nextRaw || ed.currentRaw;
    if (s === 'monthly') return ed.monthlyRaw || ed.currentRaw;
  }
  // Fallback: compute from day-of-week when scrip master not yet loaded
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  // NSE NIFTY weekly expiry: Tuesday (2). SENSEX: Thursday (4). BANKNIFTY: monthly only.
  const targetDay = instr.includes('SENSEX') ? 4 : 2;
  function fmt(d) { return String(d.getDate()).padStart(2,'0') + MONTHS[d.getMonth()] + d.getFullYear(); }
  function nextExp(from, mustBeAfter) {
    const d = new Date(from);
    let days = (targetDay - d.getDay() + 7) % 7;
    if (days === 0 && mustBeAfter) days = 7;
    d.setDate(d.getDate() + days);
    return d;
  }
  if (s === 'weekly' || s === 'current weekly') return fmt(nextExp(now, false));
  if (s === 'next weekly') { const c = nextExp(now, false); c.setDate(c.getDate() + 7); return fmt(c); }
  if (s === 'monthly') {
    const d = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    while (d.getDay() !== 4) d.setDate(d.getDate() - 1);
    return fmt(d);
  }
  return expiryStr;
}

function fmtTrade(trade, title, extra = '') {
  const mode = trade.mode === 'PAPER' ? '📝 Paper' : '🔴 Live';
  let msg =
    `${title}\n━━━━━━━━━━━━━━━━━━\n` +
    `<b>${trade.action} ${trade.instrument} ${trade.strike} ${trade.expiry} ${trade.option_type}</b>\n` +
    `━━━━━━━━━━━━━━━━━━\n` +
    `<b>Entry:</b> ₹${trade.entry}\n` +
    `<b>CMP:</b> ₹${trade.opt_cmp || '—'}\n` +
    `<b>Qty:</b> ${trade.qty} lots\n` +
    `<b>SL Spot:</b> ${trade.sl_spot} (${trade.sl_direction})\n` +
    `<b>Mode:</b> ${mode}\n━━━━━━━━━━━━━━━━━━\n`;
  if (trade.exit_history?.length > 0) {
    msg += `<b>Exit History:</b>\n`;
    for (const ex of trade.exit_history) msg += `  • ${ex.qty} lots @ ₹${ex.price} (${ex.time})\n`;
  }
  if (extra) msg += `\n${extra}`;
  return msg;
}

function tradeKeyboard(tid) {
  return { inline_keyboard: [
    [{ text: '📤 Exit',       callback_data: `exit_${tid}`    },
     { text: '🛑 SL Order',   callback_data: `slorder_${tid}` }],
    [{ text: '🎯 Set Target', callback_data: `settgt_${tid}`  },
     { text: '📊 Status',     callback_data: 'status_all'     }]
  ]};
}

// ── DAILY RESET ───────────────────────────────────────────────────────────────
function maybeDailyReset() {
  const todayIST = new Date().toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });
  if (state.lastResetDate !== todayIST) {
    state.dailyPnl = 0; state.orderCount = 0; state.lastResetDate = todayIST;
    for (const t of Object.values(state.trades)) { t.sl_cancelled = false; t.sl_breach_time = null; }
  }
}

// ── PAYLOAD VALIDATION ────────────────────────────────────────────────────────
function validatePayload(trade) {
  const required = ['source','action','instrument','strike','expiry','option_type','entry','sl_spot','sl_direction','qty'];
  for (const f of required)
    if (trade[f] === undefined || trade[f] === null || trade[f] === '') return `Missing: ${f}`;
  if (!VALID_INSTRUMENTS.includes(String(trade.instrument).toUpperCase()))
    return `Unknown instrument: ${trade.instrument}`;
  if (!['CE','PE'].includes(String(trade.option_type).toUpperCase()))
    return `option_type must be CE or PE`;
  if (!['above','below'].includes(String(trade.sl_direction).toLowerCase()))
    return `sl_direction must be above or below`;
  if (String(trade.qty).includes('.')) return `qty must be a whole number`;
  const qty = parseInt(trade.qty);
  if (isNaN(qty) || qty <= 0) return `Invalid qty`;
  if (qty > MAX_QTY)          return `qty exceeds max ${MAX_QTY}`;
  if (isNaN(parseFloat(trade.entry)) || parseFloat(trade.entry) <= 0) return `Invalid entry price`;
  if (isNaN(parseFloat(trade.sl_spot)) || parseFloat(trade.sl_spot) <= 0) return `Invalid sl_spot`;
  const expLower = String(trade.expiry).toLowerCase().trim();
  const months   = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
  if (!VALID_EXPIRIES.includes(expLower) && !months.some(m => expLower.includes(m)))
    return `Unrecognised expiry: ${trade.expiry}`;
  if (trade.message && String(trade.message).length > 500) return `message too long`;
  return null;
}

// ── KOTAK ─────────────────────────────────────────────────────────────────────
function neoHeaders(extra = {}) {
  return {
    'Content-Type': 'application/json', 'Accept': 'application/json',
    'Authorization': session.token, 'neo-fin-key': 'neotradeapi',
    'sid': session.sid, 'rid': session.rid || '', 'Auth': session.auth || '',
    ...extra
  };
}

async function findScripToken(trade) {
  if (trade.scrip_token) return trade.scrip_token;
  const sym = `${trade.instrument.toUpperCase()}${resolveExpiry(trade.expiry, trade.instrument)}${trade.option_type.toUpperCase()}${trade.strike}`;
  trade.scrip_token = sym;
  return sym;
}

async function loginKotak(totp) {
  try {
    tgSend('🔐 Step 1/2: Validating TOTP...').catch(()=>{});
    let r1;
    try {
      r1 = await ftKotak('https://mis.kotaksecurities.com/login/1.0/tradeApiLogin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'Authorization': CONSUMER_KEY, 'neo-fin-key': 'neotradeapi' },
        body: JSON.stringify({ mobileNumber: MOBILE, ucc: UCC, totp })
      });
    } catch (e) { tgSend(`❌ TOTP network error: ${e.message}`).catch(()=>{}); return false; }

    const text1 = await r1.text();
    console.log('TOTP status:', r1.status);
    if (!r1.ok) { tgSend(`❌ TOTP HTTP ${r1.status}\n<code>${text1.slice(0,200)}</code>`).catch(()=>{}); return false; }

    let d1;
    try { d1 = JSON.parse(text1); } catch { tgSend(`❌ TOTP non-JSON response`).catch(()=>{}); return false; }
    if (!d1.data?.token) { tgSend(`❌ TOTP failed: ${d1.message || d1.error || 'Unknown'}`).catch(()=>{}); return false; }

    tgSend('🔐 Step 2/2: Validating MPIN...').catch(()=>{});
    let r2;
    try {
      r2 = await ftKotak('https://mis.kotaksecurities.com/login/1.0/tradeApiValidate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'Authorization': CONSUMER_KEY, 'neo-fin-key': 'neotradeapi', 'sid': d1.data.sid, 'Auth': d1.data.token },
        body: JSON.stringify({ mpin: MPIN })
      });
    } catch (e) { tgSend(`❌ MPIN network error: ${e.message}`).catch(()=>{}); return false; }

    const text2 = await r2.text();
    console.log('MPIN status:', r2.status);
    if (!r2.ok) { tgSend(`❌ MPIN HTTP ${r2.status}\n<code>${text2.slice(0,200)}</code>`).catch(()=>{}); return false; }

    let d2;
    try { d2 = JSON.parse(text2); } catch { tgSend(`❌ MPIN non-JSON response`).catch(()=>{}); return false; }
    if (!d2.data?.token) { tgSend(`❌ MPIN failed: ${d2.message || d2.error || 'Unknown'}`).catch(()=>{}); return false; }

    // Capture previous login date BEFORE overwriting session.lastLogin
    const _prevLoginIST = session.lastLogin
      ? new Date(new Date(session.lastLogin).toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })).toDateString()
      : null;

    session.token      = d2.data.token;
    session.sid        = d2.data.sid        || d1.data.sid   || '';  // step2 rarely returns sid; fall back to step1 sid
    session.rid        = d2.data.rid        || '';
    session.auth       = d2.data.auth       || d1.data.token || '';  // step1 token is used as Auth header for step2 — valid for FO LTP too
    session.hsServerId = d2.data.hsServerId || d2.data.serverId || d2.data.rid || '';
    // Use Kotak-assigned baseUrl from MPIN response; fallback to mis (gw-napi dead, mnapi unreachable from VM DNS)
    session.baseUrl    = d2.data.baseUrl || 'https://mis.kotaksecurities.com';
    session.lastLogin  = Date.now();
    _sessionExpiryWarned = false;
    state.paperMode    = false;

    tgSend(
      `✅ <b>Logged into Kotak Neo!</b>\n` +
      `Mode: 🔴 Live (auto-switched)\n` +
      `Base URL: <code>${session.baseUrl}</code>\n\n` +
      `Ready. Send trades from PWA or use /status.\n` +
      `<i>Market scraper runs automatically 9:15–3:55 IST (no TOTP needed)</i>`
    ).catch(()=>{});
    await saveState();
    // Only reset tracked highs/lows on a NEW trading day — same-day re-logins preserve accumulated peaks
    const _todayIST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })).toDateString();
    if (_prevLoginIST !== _todayIST) {
      _optionHighs     = {};
      _optionLows      = {};
      _highPostedToday = false;
    }
    // Download scrip master, then immediately load contracts + start LTP interval (don't wait for market open)
    downloadScripMaster()
      .then(() => {
        refreshActiveContracts();  // populate _activeContracts right away
        startKotakLtpInterval();   // start 5s LTP fetch — safe, has internal guard if already running
      })
      .catch(e => console.error('[scrip] post-login download error:', e.message));
    // Outside market hours: fetch Kotak Nifty50 LTPs to correct yesterday's closing breadth
    // (NSE API gave wrong numbers; Kotak LTP at this time = yesterday's close vs prev close)
    if (!isMarketHours()) {
      setTimeout(async () => {
        try {
          const movers = await fetchKotakNifty50LTPs();
          if (movers?.breadth && _latestMarketData) {
            _latestMarketData.breadth = { nifty50: movers.breadth };
            _latestMarketData.gainers = movers.gainers?.length ? movers.gainers : _latestMarketData.gainers;
            _latestMarketData.losers  = movers.losers?.length  ? movers.losers  : _latestMarketData.losers;
            const snapshot = { ..._latestMarketData };
            delete snapshot.optionLTPs; delete snapshot.expiry;
            saveMarketSnapshotLocal(snapshot);
            await pushMarketToGitHub(snapshot);
            tgSend(`📊 Closing breadth corrected: ${movers.breadth.advancing}↑ ${movers.breadth.declining}↓ (${movers.count} stocks)`).catch(()=>{});
            console.log(`[login] breadth corrected: ${movers.breadth.advancing}↑ ${movers.breadth.declining}↓`);
          }
        } catch(e) { console.error('[login] post-login breadth update failed:', e.message); }
      }, 4000);
    }
    return true;
  } catch (e) {
    tgSend(`❌ Login error: ${e.message}`).catch(()=>{});
    return false;
  }
}

function isSessionValid() {
  if (!session.token) return false;
  const age = Date.now() - (session.lastLogin || 0);
  return age <= SESSION_MAX_AGE_MS;
}

// ── SPOT PRICE ────────────────────────────────────────────────────────────────
async function fetchSpot(instrument = 'NIFTY') {
  if (!session.token || !session.baseUrl) return null;
  const tok = SPOT_TOKENS[instrument.toUpperCase()] || SPOT_TOKENS.NIFTY;
  try {
    const url = `${session.baseUrl || DATA_URL}/script-details/1.0/quotes/neosymbol/${tok.exchange_segment}|${encodeURIComponent(tok.name)}/ltp`;
    await kotakPacerAcquire(true); // checkpoint kotak_shared_pacer
    const r = await ftKotak(url, {
      method: 'GET',
      headers: { 'Authorization': CONSUMER_KEY, 'Content-Type': 'application/json', 'neo-fin-key': 'neotradeapi' }
    });
    if (r.status === 429) kotakPacerOn429();
    const d   = await r.json();
    const ltp = parseFloat(d?.data?.[0]?.ltp || (Array.isArray(d) ? d[0]?.ltp : null) || d?.ltp);
    return ltp > 0 ? ltp : null;
  } catch (e) { console.error('fetchSpot error:', e.message); return null; }
}

// NSE India session cookie — refreshed every 10 min, no login needed
const NSE_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/plain, */*',
  'Accept-Language': 'en-US,en;q=0.9',
  'Referer': 'https://www.nseindia.com/',
  'Origin': 'https://www.nseindia.com'
};
let _nseCookies = '';
let _nseCookieTs = 0;

async function refreshNSECookies() {
  try {
    const r = await ft('https://www.nseindia.com', {
      headers: { ...NSE_HEADERS, 'Accept': 'text/html,application/xhtml+xml' }
    }, 10000);
    const raw = r.headers.raw?.()?.['set-cookie'] || [];
    const cookies = Array.isArray(raw) ? raw.map(c => c.split(';')[0]).join('; ') : (r.headers.get('set-cookie') || '').split(',').map(c => c.split(';')[0]).join('; ');
    if (cookies) { _nseCookies = cookies; _nseCookieTs = Date.now(); }
    return !!cookies;
  } catch (e) { console.error('refreshNSECookies error:', e.message); return false; }
}

async function fetchNSEAllIndices() {
  // Refresh cookies if older than 10 minutes
  if (!_nseCookies || Date.now() - _nseCookieTs > 10 * 60 * 1000) await refreshNSECookies();
  try {
    const r = await ft('https://www.nseindia.com/api/allIndices', {
      headers: { ...NSE_HEADERS, 'Cookie': _nseCookies }
    }, 8000);
    if (!r.ok) { _nseCookieTs = 0; return null; } // force cookie refresh next time
    return await r.json();
  } catch (e) { console.error('fetchNSEAllIndices error:', e.message); _nseCookieTs = 0; return null; }
}

const NSE_INDEX_NAMES = { NIFTY: 'NIFTY 50', BANKNIFTY: 'NIFTY BANK', SENSEX: 'S&P BSE SENSEX' };

async function fetchIndexQuote(instrument) {
  const d = await fetchNSEAllIndices();
  if (!d) return null;
  const name = NSE_INDEX_NAMES[instrument.toUpperCase()];
  const idx  = d.data?.find(x => x.indexSymbol === name || x.index === name);
  if (!idx) return null;
  const price     = parseFloat(idx.last || idx.indexValue || 0);
  const change    = parseFloat(idx.variation || idx.change || 0);
  const changePct = parseFloat(idx.percentChange || idx.pChange || 0);
  return { price: parseFloat(price.toFixed(2)), change: parseFloat(change.toFixed(2)), changePct: parseFloat(changePct.toFixed(2)) };
}

async function fetchNSEBreadth() {
  const d = await fetchNSEAllIndices();
  if (!d) return null;
  const n50 = d.data?.find(x => x.indexSymbol === 'NIFTY 50' || x.index === 'NIFTY 50');
  if (!n50) return null;
  return {
    advancing: parseInt(n50.advances) || 0,
    declining: parseInt(n50.declines) || 0,
    unchanged: parseInt(n50.unchanged) || 0
  };
}

// checkpoint nifty50_kotak_only (2026-11-14) — fetchNSEMovers() removed entirely. It was NSE's
// own gainers/losers call, hit every scraper cycle in parallel with (and competing against) the
// Kotak-based movers below; whichever had more stocks won. Root cause of the Wipro/BSE bug: the
// "fallback" branch here pulled from a different, not-necessarily-current NSE dataset with no
// check against the real Nifty 50 roster. Tushar's decision: NSE is now used ONLY to learn the
// list of 50 names (see getNifty50Symbols() below, on its own weekly/month-start schedule) — never
// for live prices or for gainers/losers. Kotak supplies 100% of the live movers data now.
// Rollback: restore server.js.bak_20261112_pre_stage3 (pre-dates this change) for the old function
// and the old call site / merge logic in runMarketScraper.

// ── KOTAK OPTION LTP SYSTEM ──────────────────────────────────────────────────

// Download NFO scrip master CSV from Kotak → build token lookup map
// Called once after TOTP login (and refreshed daily)
// Column name variants Kotak uses across API versions
function _findCol(hdrs, ...candidates) {
  for (const c of candidates) {
    const i = hdrs.indexOf(c);
    if (i >= 0) return i;
  }
  return -1;
}

// Builds SYMBOLNAME → numeric token map from Kotak's cash-market scrip master CSV.
// EQ-only filter avoids mis-mapping to an ETF/bond sharing the same base name
// (checkpoint realtime_price_sourcing, 2026-10-15 — confirmed zero duplicate pSymbolName
// values among EQ rows across the full downloaded universe before shipping this).
function _buildCmTokenMap(csv) {
  const lines = csv.split('\n');
  const hdrs  = lines[0].split(',').map(h => h.trim().replace(/[";]/g,''));
  const iTok  = _findCol(hdrs, 'pSymbol', 'token', 'pToken');
  const iGrp  = _findCol(hdrs, 'pGroup');
  const iName = _findCol(hdrs, 'pSymbolName', 'symbolName');
  if ([iTok, iGrp, iName].some(i => i < 0)) return {};
  const map = {};
  for (let i = 1; i < lines.length; i++) {
    const c = lines[i].split(',');
    if (c.length <= Math.max(iTok, iGrp, iName)) continue;
    if (c[iGrp]?.replace(/"/g,'').trim().toUpperCase() !== 'EQ') continue;
    const name  = c[iName]?.replace(/"/g,'').trim().toUpperCase();
    const token = c[iTok]?.replace(/"/g,'').trim();
    if (!name || !token) continue;
    map[name] = token;
  }
  return map;
}

async function downloadScripMaster() {
  if (!session.token || !session.baseUrl) return;
  // 22h cache if we have current data; 10-min retry rate-limit if stale/failed
  if (Date.now() - _scripMasterTs < 22 * 60 * 60 * 1000) return;
  if (Date.now() - _scripMasterAttemptTs < 10 * 60 * 1000) return;
  _scripMasterAttemptTs = Date.now();

  const MONTHS = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];

  // Parse expiry from unix timestamp (seconds) OR multiple date string formats → DDMMMYYYY
  function parseExp(raw) {
    const s = (raw||'').replace(/"/g,'').trim().toUpperCase();
    if (/^\d{9,11}$/.test(s)) {
      let ts = parseInt(s);
      // Kotak's CDN nse_fo.csv Unix timestamps are ~10 years stale.
      // Kotak Neo SDK (scrip_search.py line 47) applies exactly +315511200s to compensate.
      // pSymbol values in the CSV are already correct for current contracts.
      const rawYear = new Date(ts * 1000).getUTCFullYear();
      if (rawYear < new Date().getFullYear()) ts += 315511200;
      const d = new Date(ts * 1000);
      return String(d.getUTCDate()).padStart(2,'0') + MONTHS[d.getUTCMonth()] + d.getUTCFullYear();
    }
    const m1 = s.match(/^(\d{1,2})([A-Z]{3})(\d{4})$/);       // DDMMMYYYY / DMMMYYYY
    if (m1) return m1[1].padStart(2,'0') + m1[2] + m1[3];
    const m2 = s.match(/^(\d{1,2})-([A-Z]{3})-(\d{4})$/);      // DD-MMM-YYYY
    if (m2) return m2[1].padStart(2,'0') + m2[2] + m2[3];
    const m3 = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);           // YYYY-MM-DD
    if (m3) { const d=new Date(s); if(!isNaN(d.getTime())) return String(d.getUTCDate()).padStart(2,'0')+MONTHS[d.getUTCMonth()]+d.getUTCFullYear(); }
    return s;
  }

  // Parse CSV → token map. Handles:
  //   old format: lExpiryDate (unix seconds), dStrikePrice (×100), headers may have semicolons
  //   new format: pExpDt (DDMMMYYYY string), pStrikePrc (actual value), clean headers
  function parseCsv(csv) {
    const lines = csv.split('\n');
    const hdrs  = lines[0].split(',').map(h => h.trim().replace(/[";]/g,''));
    const iName = _findCol(hdrs,'pSymbolName','symbolName','pScrip');
    const iType = _findCol(hdrs,'pOptionType','optionType','pOptType','pInstrumentType');
    const iExp  = _findCol(hdrs,'lExpiryDate','pExpiryDate','pExpDt','expiryDate','pExpiry','expiry');
    const iStr  = _findCol(hdrs,'dStrikePrice','pStrikePrice','strikePrice','pStrikePrc','pStrike','strike');
    const iTok  = _findCol(hdrs,'pSymbol','token','pToken','instrumentToken');
    const iLot  = _findCol(hdrs,'dBodLotQuantity','lotSize','pLotSize','lLotSize','bodLotQuantity','lotQty'); // lot size per contract
    if ([iName,iType,iExp,iStr,iTok].some(i=>i<0)) {
      return { map:{}, lotMap:{}, err:`Col missing — iName:${iName} iType:${iType} iExp:${iExp} iStr:${iStr} iTok:${iTok} | Hdrs: ${hdrs.join(',')}` };
    }
    // Auto-detect if strike is stored ×100 (old: 2400000) or actual value (new: 24000)
    const firstStrike = parseFloat(lines[1]?.split(',')?.[iStr]?.replace(/[";]/g,'').trim()||'0');
    const strikeDiv   = firstStrike > 100000 ? 100 : 1;
    const map = {}, lotMap = {};
    for (let i = 1; i < lines.length; i++) {
      const c = lines[i].split(',');
      if (c.length <= Math.max(iName,iType,iExp,iStr,iTok)) continue;
      const name   = c[iName]?.replace(/"/g,'').trim().toUpperCase();
      const type   = c[iType]?.replace(/"/g,'').trim().toUpperCase();
      const exp    = parseExp(c[iExp]);
      const strRaw = parseFloat(c[iStr]?.replace(/[";]/g,'').trim()||'0');
      const strike = String(Math.round(strRaw/strikeDiv));
      const token  = c[iTok]?.replace(/"/g,'').trim();
      if (!name||!type||!exp||strRaw===0||!token||!['CE','PE'].includes(type)) continue;
      map[`${name}-${strike}-${type}-${exp}`] = token;
      // Extract lot size once per instrument (same across all contracts of that instrument)
      if (iLot >= 0 && !lotMap[name] && c[iLot]) {
        const lot = parseInt(c[iLot].replace(/[";]/g,'').trim() || '0');
        if (lot > 0) lotMap[name] = lot;
      }
    }
    return { map, lotMap, err:null };
  }

  const d2s = d => `${d.getUTCFullYear()}${String(d.getUTCMonth()+1).padStart(2,'0')}${String(d.getUTCDate()).padStart(2,'0')}`;
  const cdnBase = 'https://lapi.kotaksecurities.com/wso2-scripmaster/1.0/prod/prod/v1';
  const dates = [new Date(), new Date(Date.now()-86400000), new Date(Date.now()-172800000)].map(d2s);

  let csvText = null, sourceLabel = '';

  // Approach 1: mis.kotaksecurities.com Dist/master — Bearer session token
  const gwNapiUrls = [
    `${DATA_URL}/Dist/master/nse_fo.csv`,
    'https://gw-napi.kotaksecurities.com/Dist/master/nse_fo.csv'
  ];
  for (const url of gwNapiUrls) {
    for (const authHdr of [`Bearer ${session.token}`, session.token]) {
      try {
        const r = await ftKotak(url, {
          headers: { 'Authorization': authHdr, 'Sid': session.sid, 'Auth': session.auth, 'neo-fin-key': 'neotradeapi', 'Content-Type': 'application/json' }
        }, 60000);
        if (r.ok) {
          const t = await r.text();
          if (t && t.length > 5000 && t.includes(',')) { csvText = t; sourceLabel = `gw-napi(${authHdr.slice(0,12)})`; break; }
          else console.log(`[scrip] gw-napi ${url.slice(-20)} → too short or not CSV (${t?.length}b)`);
        } else { console.log(`[scrip] gw-napi ${url.slice(-20)} HTTP ${r.status}`); }
      } catch(e) { console.log(`[scrip] gw-napi ${url.slice(-20)}: ${e.message}`); }
      if (csvText) break;
    }
    if (csvText) break;
  }

  // Approach 2-4: Kotak public CDN — date-stamped URL, no auth needed
  if (!csvText) {
    for (const dateStr of dates) {
      try {
        const r = await ftKotak(`${cdnBase}/${dateStr}/nfo/transformed/scrip_master.csv`, {}, 30000);
        if (r.ok) {
          const t = await r.text();
          if (t && t.length > 5000) { csvText = t; sourceLabel = `CDN-${dateStr}`; break; }
          else console.log(`[scrip] CDN ${dateStr} → too short (${t?.length} bytes)`);
        } else { console.log(`[scrip] CDN ${dateStr} → HTTP ${r.status}`); }
      } catch(e) { console.log(`[scrip] CDN ${dateStr}: ${e.message}`); }
    }
  }

  // Approach 5: file-paths API with session bearer token (may return different/current file)
  if (!csvText) {
    try {
      const r1 = await ftKotak(`${DATA_URL}/script-details/1.0/masterscrip/file-paths`, {
        headers: { 'Authorization': session.token, 'Content-Type':'application/json','neo-fin-key':'neotradeapi','sid':session.sid,'Auth':session.token }
      }, 10000);
      if (r1.ok) {
        const d1 = await r1.json();
        const allPaths = d1?.data?.filesPaths || [];
        console.log('[scrip] file-paths(session) filenames:', JSON.stringify(allPaths.map(p=>{try{return new URL(p).pathname.split('/').pop();}catch{return String(p).slice(0,60);}})));
        const nfoPaths = allPaths.filter(p=>typeof p==='string'&&p.toLowerCase().includes('nse_fo'));
        for (const url of [...nfoPaths].reverse()) { // try last URL first (most likely most recent)
          try {
            const r2 = await ftKotak(url, {}, 60000);
            if (r2.ok) { const t = await r2.text(); if (t&&t.length>5000) { csvText=t; sourceLabel='file-paths-session'; break; } }
          } catch {}
        }
      }
    } catch(e) { console.log('[scrip] file-paths session error:', e.message); }
  }

  // Approach 5: file-paths API with consumer key (original — known to return stale archive)
  if (!csvText) {
    try {
      const r1 = await ftKotak(`${DATA_URL}/script-details/1.0/masterscrip/file-paths`, {
        headers: { 'Authorization': CONSUMER_KEY,'Content-Type':'application/json','neo-fin-key':'neotradeapi' }
      }, 10000);
      if (r1.ok) {
        const d1 = await r1.json();
        const paths = d1?.data?.filesPaths || [];
        const nfoCsvUrl = paths.find(p=>typeof p==='string'&&p.toLowerCase().includes('nse_fo'));
        if (nfoCsvUrl) {
          const r2 = await ftKotak(nfoCsvUrl, {}, 60000);
          if (r2.ok) { const t = await r2.text(); if (t&&t.length>5000) { csvText=t; sourceLabel='file-paths-consumer-key'; } }
        }
      }
    } catch(e) { console.log('[scrip] file-paths consumer error:', e.message); }
  }

  if (!csvText) {
    console.error('[scrip] All download approaches failed');
    tgAlert('⚠️ Scrip master: all download approaches failed. CMP from NSE option chain only.').catch(() => {});
    return;
  }

  const { map: newMap, lotMap, err } = parseCsv(csvText);
  const count = Object.keys(newMap).length;

  if (err) {
    console.error('[scrip] Parse error:', err.slice(0, 200));
    return;
  }
  if (count === 0) {
    console.error('[scrip] 0 contracts parsed from', sourceLabel);
    return;
  }

  // Verify data is current — at least some contracts must expire this calendar year or later
  const currentYear = new Date().getFullYear();
  const hasCurrentData = Object.keys(newMap).some(k => parseInt(k.slice(-4)) >= currentYear);
  if (!hasCurrentData) {
    const latestKey = Object.keys(newMap).sort().pop();
    console.error(`[scrip] Stale data from ${sourceLabel}: ${count} contracts, no ${currentYear}+ expiries. Latest: ${latestKey}`);
    return; // _scripMasterTs not updated → 10-min retry via _scripMasterAttemptTs
  }

  _scripMaster   = newMap;
  _scripMasterTs = Date.now();
  if (lotMap && Object.keys(lotMap).length > 0) {
    _kotakLotSizes = lotMap;
    console.log('[scrip] Lot sizes from Kotak:', JSON.stringify(_kotakLotSizes));
  }

  // Also download BSE F&O scrip master — SENSEX & BANKEX options are BSE-listed (bse_fo exchange)
  let bseCsvText = null;
  _bseDownloadLog = [];
  const bseLog = (msg) => { console.log('[bse]', msg); _bseDownloadLog.push(msg); };
  // Approach A: file-paths API (same one used for NSE — may also return BSE paths)
  for (const authHdr of [session.token, CONSUMER_KEY]) {
    try {
      const r1 = await ftKotak(`${DATA_URL}/script-details/1.0/masterscrip/file-paths`, {
        headers: { 'Authorization': authHdr, 'Content-Type': 'application/json', 'neo-fin-key': 'neotradeapi', 'sid': session.sid, 'Auth': session.token }
      }, 10000);
      const status1 = r1.status;
      if (r1.ok) {
        const d1 = await r1.json();
        const allPaths = d1?.data?.filesPaths || [];
        const bseCandidates = allPaths.filter(p => typeof p === 'string' && p.toLowerCase().includes('bse'));
        bseLog(`file-paths(${authHdr.slice(0,10)}) HTTP ${status1}: ${allPaths.length} paths, bse candidates: ${JSON.stringify(bseCandidates)}`);
        // Cash-market scrip master (NSE stocks) — resolves real numeric tokens for the Nifty 50
        // movers lookup instead of guessing ticker strings (checkpoint realtime_price_sourcing,
        // 2026-10-15). Reuses this same already-made file-paths call; self-heals on every
        // refresh if Kotak ever reassigns a token — no hardcoded values.
        const cmUrl = allPaths.find(p => typeof p === 'string' && p.toLowerCase().endsWith('nse_cm-v1.csv'));
        if (cmUrl) {
          try {
            const rcm = await ftKotak(cmUrl, {}, 60000);
            if (rcm.ok) {
              const cmText = await rcm.text();
              const built = _buildCmTokenMap(cmText);
              const builtCount = Object.keys(built).length;
              if (builtCount > 100) {
                _scripMasterCM = built;
                bseLog(`nse_cm token map built: ${builtCount} EQ symbols`);
              } else {
                bseLog(`nse_cm token map rejected: only ${builtCount} symbols parsed (kept previous map) — ${cmText.slice(0,120)}`);
              }
            } else {
              bseLog(`nse_cm download HTTP ${rcm.status} (kept previous map)`);
            }
          } catch (e) { bseLog(`nse_cm download error: ${e.message} (kept previous map)`); }
        } else {
          bseLog('nse_cm file not found in file-paths list (kept previous map)');
        }
        const bfoPaths = bseCandidates.filter(p => p.toLowerCase().includes('bse_fo'));
        for (const url of [...bfoPaths].reverse()) {
          try {
            const r2 = await ftKotak(url, {}, 60000);
            if (r2.ok) { const t = await r2.text(); if (t && t.length > 1000 && t.includes(',')) { bseCsvText = t; bseLog(`file-paths BSE URL OK: ${t.length} bytes`); break; } else { bseLog(`file-paths BSE URL ok but bad body: ${t?.length}b`); } }
            else { bseLog(`file-paths BSE URL HTTP ${r2.status}`); }
          } catch(e) { bseLog(`file-paths BSE URL error: ${e.message}`); }
        }
      } else { bseLog(`file-paths(${authHdr.slice(0,10)}) HTTP ${status1}`); }
    } catch(e) { bseLog(`file-paths(${authHdr.slice(0,10)}) error: ${e.message}`); }
    if (bseCsvText) break;
  }
  // Approach B: direct gw-napi bse_fo.csv
  if (!bseCsvText) {
    for (const authHdr of [`Bearer ${session.token}`, session.token]) {
      try {
        const r = await ftKotak('https://gw-napi.kotaksecurities.com/Dist/master/bse_fo.csv', { headers: { 'Authorization': authHdr, 'Sid': session.sid, 'Auth': session.auth, 'neo-fin-key': 'neotradeapi', 'Content-Type': 'application/json' } }, 60000);
        if (r.ok) { const t = await r.text(); if (t && t.length > 1000 && t.includes(',')) { bseCsvText = t; bseLog(`gw-napi direct OK: ${t.length} bytes`); break; } else { bseLog(`gw-napi direct ok but bad body: ${t?.length}b`); } }
        else { bseLog(`gw-napi direct HTTP ${r.status}`); }
      } catch(e) { bseLog(`gw-napi direct error: ${e.message}`); }
      if (bseCsvText) break;
    }
  }
  // Approach C: CDN dated URL
  if (!bseCsvText) {
    for (const dateStr of dates) {
      try {
        const r = await ftKotak(`${cdnBase}/${dateStr}/bfo/transformed/scrip_master.csv`, {}, 30000);
        if (r.ok) { const t = await r.text(); if (t && t.length > 1000) { bseCsvText = t; bseLog(`CDN ${dateStr} OK: ${t.length} bytes`); break; } }
        else { bseLog(`CDN ${dateStr} HTTP ${r.status}`); }
      } catch(e) { bseLog(`CDN ${dateStr} error: ${e.message}`); }
    }
  }
  if (bseCsvText) {
    const { map: bseMap } = parseCsv(bseCsvText);
    const bseCount = Object.keys(bseMap).length;
    if (bseCount > 0) { Object.assign(_scripMaster, bseMap); console.log(`[scrip] BSE F&O: +${bseCount} contracts (SENSEX/BANKEX) merged`); }
  } else {
    console.log('[scrip] BSE F&O: all download approaches failed — SENSEX will use trading symbol fallback');
  }

  buildExpiryDates();
  const sample = Object.keys(newMap).filter(k=>k.startsWith('NIFTY-')&&k.includes(String(currentYear))).slice(0,3);
  console.log(`[scrip] ✅ ${count} contracts from ${sourceLabel}. Sample: ${sample.join(', ')}`);
}

// Look up Kotak numeric token for a specific option contract
function getOptionToken(instrument, strike, type, expiry) {
  const instr = instrument.toUpperCase(), t = type.toUpperCase(), e = expiry.toUpperCase();
  // Try rupee scale first, then paise scale (×100) — scrip master format varies by CSV source
  return _scripMaster[`${instr}-${strike}-${t}-${e}`]
      || _scripMaster[`${instr}-${strike * 100}-${t}-${e}`]
      || null;
}

// Build expiry date map from scrip master — actual dates from Kotak, no guessing
function buildExpiryDates() {
  const MONS = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
  const nowIST = new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Kolkata'}));
  nowIST.setHours(0,0,0,0);
  const result = {};
  for (const instr of ['NIFTY','BANKNIFTY','SENSEX','FINNIFTY','BANKEX']) {
    const prefix = instr + '-';
    const expSet = new Set();
    for (const key of Object.keys(_scripMaster)) {
      if (!key.startsWith(prefix)) continue;
      const parts = key.split('-');
      expSet.add(parts[parts.length - 1]); // DDMMMYYYY
    }
    const sorted = [...expSet].map(s => ({
      str: s,
      ts: Date.UTC(parseInt(s.slice(5)), MONS.indexOf(s.slice(2,5)), parseInt(s.slice(0,2)))
    })).filter(x => x.ts >= nowIST.getTime()).sort((a,b) => a.ts - b.ts);
    if (!sorted.length) continue;
    // "24 Jun 2025" display format
    const fmt = s => `${parseInt(s.slice(0,2))} ${s.slice(2,5).charAt(0)+s.slice(3,5).toLowerCase()} ${s.slice(5)}`;
    const curMon = nowIST.getMonth(), curYr = nowIST.getFullYear();
    const thisMonExps = sorted.filter(x => { const d=new Date(x.ts); return d.getUTCMonth()===curMon&&d.getUTCFullYear()===curYr; });
    const nextMonExps = sorted.filter(x => { const d=new Date(x.ts); return d.getUTCMonth()===(curMon+1)%12; });
    const monthly = (thisMonExps.length ? thisMonExps[thisMonExps.length-1] : nextMonExps.length ? nextMonExps[nextMonExps.length-1] : null);
    result[instr] = { current: fmt(sorted[0].str), next: sorted[1]?fmt(sorted[1].str):null, monthly: monthly?fmt(monthly.str):null, currentRaw: sorted[0].str, nextRaw: sorted[1]?sorted[1].str:null, monthlyRaw: monthly?monthly.str:null };
  }
  _expiryDates = result;
  if (_latestMarketData) _latestMarketData.expiry = _expiryDates;
  console.log('[expiry]', JSON.stringify(result));
}

// Decides whether a trade contract should still be tracked for LTP / [HIGH:X] posting.
// Mirrors isTradeFullyClosed() from member PWA — same three-tier logic:
//   1. sbTradeFullyExited(): SL hit, 100% exits, "not holding overnight" + market closed → inactive
//   2. Explicit overnight/positional/swing hold in replies → active (keep tracking)
//   3. No holding signal → intraday default (Option A): inactive after 3:30 PM IST or if last
//      real activity was on a previous calendar day
function sbContractStillActive(post, replies) {
  if (sbTradeFullyExited(replies)) return false;
  const _negHoldRe = /\b(?:not|won'?t|will\s+not|wont|don'?t|dont|never)\b.{0,25}\bhold(?:ing)?\b.{0,20}\b(?:overnight|next\s+day|tomorrow)\b/i;
  const _holdRe    = /hold(?:ing)?\s+(?:for\s+)?(?:next\s+day|tomorrow|overnight|long(?:\s+term)?|positional|swing|marathon|long\s+hold)|(?:positional|swing)\s+trade|overnight\s+position/i;
  let hasHolding = false;
  const sorted = [...replies].sort((a, b) => new Date(a.sent_at || a.created_at) - new Date(b.sent_at || b.created_at));
  for (const r of sorted) {
    const t = r.content || '';
    if (!_negHoldRe.test(t) && _holdRe.test(t)) hasHolding = true;
    const pm = t.match(/exit(?:ed|ing)?\s+(?:(?:another|remaining)\s+)?(\d+)\s*%/i); if (pm) hasHolding = false;
  }
  if (hasHolding) return true; // positional/swing — keep tracking until explicitly exited
  const tz = { timeZone: 'Asia/Kolkata' };
  const ist = new Date(new Date().toLocaleString('en-US', tz));
  if (ist.getHours() * 60 + ist.getMinutes() >= 15 * 60 + 30) return false; // after market close
  const realReplies = sorted.filter(r => !/^\[(HIGH|LOW|CLOSEPRICE):[\d.]+\]$/.test((r.content || '').trim()));
  if (realReplies.length > 0) {
    const lastIST = new Date(new Date(realReplies[realReplies.length - 1].sent_at || realReplies[realReplies.length - 1].created_at).toLocaleString('en-US', tz));
    if (lastIST.toDateString() !== ist.toDateString()) return false; // last real activity was prev day
  } else {
    const postIST = new Date(new Date(post.sent_at || post.created_at).toLocaleString('en-US', tz));
    if (postIST.toDateString() !== ist.toDateString()) return false; // posted on a previous day
  }
  return true;
}

// Trades posted BEFORE today that are still open (same rule refreshActiveContracts uses for live-price
// tracking) — so overnight/positional trades get the automatic SL check on day 2+ (overnight_sl).
// Never throws: any error → [] so today's SL checks always run.
async function sbOvernightOpenPosts(todayStartIso) {
  try {
    const from = new Date(Date.parse(todayStartIso) - 7 * 24 * 60 * 60 * 1000).toISOString();
    const old = await sbFetch(
      `posts?post_type=eq.trade_alert&is_deleted=eq.false&parent_id=is.null&sent_at=gte.${encodeURIComponent(from)}&sent_at=lt.${encodeURIComponent(todayStartIso)}&select=id,content,sent_at`,
      { method: 'GET' }
    );
    if (!Array.isArray(old) || !old.length) return [];
    const reps = await sbFetch(
      `posts?is_deleted=eq.false&parent_id=in.(${old.map(p => `"${p.id}"`).join(',')})&order=sent_at.desc&select=id,parent_id,content,sent_at`,
      { method: 'GET' }
    );
    if (!Array.isArray(reps)) return [];
    const map = {};
    reps.forEach(r => { (map[r.parent_id] = map[r.parent_id] || []).push(r); });
    return old.filter(p => sbContractStillActive(p, map[p.id] || [])).map(p => ({ id: p.id, content: p.content }));
  } catch (e) { console.error('[sb-sl] overnight lookup failed:', e.message); return []; }
}

// Parse active option contracts from recent Supabase trade_alert posts
async function refreshActiveContracts() {
  if (Date.now() - _activeContractsTs < 60 * 1000) return; // fast throttle — no lock needed
  if (_contractsMutexLocked) return; // a refresh is already in flight — skip
  _contractsMutexLocked = true;
  const _release = () => { _contractsMutexLocked = false; };
  _activeContractsTs = Date.now();
  try {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const r = await ft(
      `${SB_URL}/rest/v1/posts?post_type=eq.trade_alert&is_deleted=eq.false&sent_at=gte.${since}&select=id,content,sent_at&order=sent_at.desc`,
      { headers: { 'apikey': SB_KEY, 'Authorization': `Bearer ${SB_KEY}` } }, 8000
    );
    if (!r.ok) return;
    const posts = await r.json();
    // Batch-fetch replies so sbContractStillActive can decide if each trade is still live
    const replyMap = {}, postDateMap = {};
    posts.forEach(p => { if (p.id) postDateMap[p.id] = p.sent_at || p.created_at; });
    if (posts.length > 0) {
      try {
        const pIds = posts.map(p => p.id).filter(Boolean).join(',');
        const rr = await ft(
          `${SB_URL}/rest/v1/posts?parent_id=in.(${pIds})&select=id,content,parent_id,sent_at&order=sent_at.desc&limit=500`,
          { headers: { 'apikey': SB_KEY, 'Authorization': `Bearer ${SB_KEY}` } }, 10000
        );
        if (rr.ok) { const all = await rr.json(); all.forEach(r => { if (!replyMap[r.parent_id]) replyMap[r.parent_id] = []; replyMap[r.parent_id].push(r); }); }
      } catch(e) { console.warn('[contracts] reply fetch failed, proceeding without:', e.message); }
    }
    const contracts = [];
    posts.forEach(p => {
      const t = (p.content || '').toUpperCase();
      // Instrument
      let instrM = t.match(/\b(NIFTY|BANKNIFTY|SENSEX|MIDCAP)\b/);
      if (!instrM) {
        const sm = t.match(/\b([A-Z]{2,12})\s+(\d{3,7})\s+(?:(?:NEXT\s+)?(?:WEEKLY|MONTHLY)\s+)?(CE|PE)\b/);
        if (!sm) return;
        instrM = sm;
      }
      const instr = instrM[1];
      // Strike: first 4-6 digit number after the instrument name
      // (handles "Nifty 23850 Next Weekly CE at 120" — CE is not adjacent to the number)
      const afterInstr = t.slice(t.indexOf(instr) + instr.length);
      const strikeMatch = afterInstr.match(/\b(\d{4,6})\b/);
      if (!strikeMatch) return;
      const strike = parseInt(strikeMatch[1]);
      // Type: CE or PE anywhere in the content
      const typeMatch = t.match(/\b(CE|PE)\b/);
      if (!typeMatch) return;
      const type = typeMatch[1];
      // Action: BUY or SELL from post content (used to track session LOW for SELL trades)
      const actionMatch = (p.content || '').match(/\b(SELL(?:ING)?|BUY(?:ING)?)\b/i);
      const action = actionMatch ? (actionMatch[1].toUpperCase().startsWith('SELL') ? 'SELL' : 'BUY') : 'BUY';
      const expM   = t.match(/\b(NEXT\s+WEEKLY|WEEKLY|MONTHLY)\b/i);
      let expiry = resolveExpiry(expM ? expM[1] : 'Weekly', instr);
      // For instruments with no real expiry data (individual stocks — anything outside the 5
      // tracked indices), skip the day-of-week guess entirely and look up the real, currently-
      // listed contract directly from the already-downloaded scrip master (same source Kotak's
      // own search_scrip examples use — no separate fetch, no date assumption). Stocks have
      // exactly one live monthly contract per strike (no weekly product on NSE), so an
      // instrument+strike+type match is unambiguous. Falls through unchanged (same guessed
      // value as before) if no match is found. Explicit whitelist check (not just "does
      // _expiryDates[instr] exist") — guarantees this can never run for a tracked index even in
      // the brief window right after a restart before buildExpiryDates() has populated that map.
      // Keep this list identical to buildExpiryDates()'s own list if that one is ever changed.
      const _SM_TRACKED_INDICES = ['NIFTY', 'BANKNIFTY', 'SENSEX', 'FINNIFTY', 'BANKEX'];
      if (!_SM_TRACKED_INDICES.includes(instr)) {
        const _smPrefix = `${instr}-${strike}-${type}-`;
        const _smPrefixAlt = `${instr}-${strike * 100}-${type}-`; // paise-scale strike — mirrors getOptionToken's dual lookup
        const _smMatches = Object.keys(_scripMaster).filter(k => k.startsWith(_smPrefix) || k.startsWith(_smPrefixAlt));
        if (_smMatches.length > 0) {
          const _MONS_SM = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
          const _todaySM = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
          _todaySM.setHours(0, 0, 0, 0);
          const _smParsed = _smMatches.map(k => {
            const raw = k.slice(k.lastIndexOf('-') + 1); // DDMMMYYYY suffix
            const m = raw.match(/^(\d{2})([A-Z]{3})(\d{4})$/);
            return { raw, ts: m ? Date.UTC(parseInt(m[3]), _MONS_SM.indexOf(m[2]), parseInt(m[1])) : NaN };
          }).filter(x => !isNaN(x.ts) && x.ts >= _todaySM.getTime()).sort((a, b) => a.ts - b.ts);
          if (_smParsed.length > 0) {
            console.log(`[contracts] ${instr}-${strike}-${type}: real scrip-master expiry ${_smParsed[0].raw} found, overriding guessed ${expiry}`);
            expiry = _smParsed[0].raw;
          }
        }
      }
      // Guard: skip if resolved expiry is already in the past (expired contract — price is near-zero)
      // Format DDMMMYYYY e.g. "28JUL2026" → parse as UTC date for comparison
      // Edge case: day after expiry, Kotak scrip master currentRaw is stale → fall back to nextRaw
      const MONS_CHK = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
      const expM2 = (expiry || '').match(/^(\d{2})([A-Z]{3})(\d{4})$/);
      if (expM2) {
        const expDate = new Date(Date.UTC(parseInt(expM2[3]), MONS_CHK.indexOf(expM2[2]), parseInt(expM2[1])));
        const todayIST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
        todayIST.setHours(0, 0, 0, 0);
        if (expDate < todayIST) {
          const nextRaw = _expiryDates[instr] && _expiryDates[instr].nextRaw;
          const expM3 = nextRaw && nextRaw.match(/^(\d{2})([A-Z]{3})(\d{4})$/);
          const nextDate = expM3 && new Date(Date.UTC(parseInt(expM3[3]), MONS_CHK.indexOf(expM3[2]), parseInt(expM3[1])));
          if (nextDate && nextDate >= todayIST) {
            console.log(`[contracts] ${instr}-${strike}-${type}: currentRaw ${expiry} is past, falling back to nextRaw ${nextRaw}`);
            expiry = nextRaw;
          } else {
            console.warn(`[contracts] SKIP ${instr}-${strike}-${type}: resolved expiry ${expiry} is in the past and no valid nextRaw available`);
            return; // skip this post
          }
        }
      }
      // Skip trades that are no longer active (SL hit, intraday closed, not holding overnight)
      if (!sbContractStillActive(p, replyMap[p.id] || [])) {
        console.log(`[contracts] SKIP ${instr}-${strike}-${type}: trade closed (intraday/SL/not-holding)`);
        return;
      }
      // Deduplicate by instrument-strike-type only (not expiry) — two posts with the same
      // strike but different expiry labels both resolve to the same _optionChain key, so
      // allowing both would cause the loop to overwrite the correct LTP with the wrong one.
      // Query is ordered sent_at.desc so the first match is the MOST RECENT post.
      if (!contracts.find(c => c.instrument===instr && c.strike===strike && c.type===type))
        contracts.push({ instrument: instr, strike, type, expiry, postId: p.id, action });
    });
    // RC-1 FIX: Detect postId change for same liveCmpKey → reset session high/low for new trade
    // Guard: only reset when BOTH postIds are non-null (null = just restored from state.json, not a real change)
    for (const newC of contracts) {
      const key = `${newC.instrument}-${newC.strike}-${newC.type}`;
      const existingHigh = _optionHighs[key];
      if (existingHigh && existingHigh.postId && existingHigh.postId !== newC.postId) {
        console.log(`[contracts] New trade for ${key}: postId changed ${existingHigh.postId.slice(0,8)}→${newC.postId.slice(0,8)} — resetting session high/low`);
        _optionHighs[key] = { high: 0, last: 0, postId: newC.postId };
        if (_optionLows[key]) _optionLows[key] = { low: undefined, postId: newC.postId, action: newC.action };
        saveState().catch(() => {});
      }
    }
    // Prune _optionHighs/_optionLows for contracts no longer active AND not from today.
    // Today's entries are preserved so saveOptionHighsToSupabase can post [HIGH/CLOSEPRICE:X] at 3:35 PM.
    const _activeKeys = new Set(contracts.map(c => `${c.instrument}-${c.strike}-${c.type}`));
    const _pruneIST   = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })).toDateString();
    for (const key of Object.keys(_optionHighs)) {
      if (_activeKeys.has(key)) continue;
      const _entry = _optionHighs[key];
      if (_entry.postId && postDateMap[_entry.postId]) {
        if (new Date(new Date(postDateMap[_entry.postId]).toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })).toDateString() === _pruneIST) continue;
      }
      console.log(`[contracts] Pruned stale ${key} from _optionHighs (closed trade, previous day)`);
      delete _optionHighs[key];
      if (_optionLows[key]) delete _optionLows[key];
    }
    _activeContracts = contracts;
    console.log(`[contracts] Active: ${contracts.map(c=>`${c.instrument}${c.strike}${c.type}`).join(', ')}`);
  } catch(e) {
    console.error('[contracts] refresh error:', e.message);
  } finally {
    _release();
  }
}

// Build Kotak trading symbol from contract fields
// Format: NIFTY25JUN2623850CE (DDMMMYY + STRIKE + TYPE — 2-digit year, no-year rejected by API)
function buildTradingSymbol(instrument, strike, type, expiry) {
  // expiry is DDMMMYYYY e.g. "25JUN2026" → NIFTY25JUN2623850CE
  const m = (expiry||'').match(/^(\d{2})([A-Z]{3})(\d{4})$/);
  if (!m) return null;
  const yy = m[3].slice(2); // "2026" → "26"
  return `${instrument.toUpperCase()}${m[1]}${m[2]}${yy}${strike}${type.toUpperCase()}`;
}

// Fetch option LTPs from Kotak Neo for all active contracts (runs every 5s)
// Uses numeric token from scrip master if available; falls back to trading symbol string
async function fetchKotakOptionLTPs() {
  if (!session.token || !session.baseUrl || !_activeContracts.length) return;
  let _trigChanged = false; // persist trigger extremes once per cycle when any changed
  let _slChanged = false;   // persist SL minimum once per cycle when any changed (sl_restart_persist)
  for (const c of _activeContracts) {
    const numToken = getOptionToken(c.instrument, c.strike, c.type, c.expiry);
    // Numeric token (from scrip master) works on both mis and gw-napi; trading symbol is fallback
    const tradeSym = buildTradingSymbol(c.instrument, c.strike, c.type, c.expiry);
    const identifier = numToken || tradeSym;
    if (!identifier) {
      console.log(`[ltp] Cannot build identifier for ${c.instrument}-${c.strike}-${c.type}-${c.expiry}`);
      continue;
    }
    try {
      const _exchSeg = c.instrument === 'SENSEX' ? 'bse_fo' : 'nse_fo';
      const url = `${session.baseUrl || DATA_URL}/script-details/1.0/quotes/neosymbol/${_exchSeg}|${identifier}/ltp`;
      await kotakPacerAcquire(true); // checkpoint kotak_shared_pacer
      const r = await ftKotak(url, {
        headers: { 'Authorization': CONSUMER_KEY, 'Content-Type': 'application/json', 'neo-fin-key': 'neotradeapi' }
      }, 3000);
      if (r.status === 429) kotakPacerOn429();
      if (!r.ok) {
        const errBody = await r.text().catch(() => '');
        console.error(`[ltp] HTTP ${r.status} for ${identifier} (${_exchSeg}): ${errBody.slice(0,200)}`);
        // Count 5xx errors (gateway issues) as failures for failover — same as network errors
        if (r.status >= 500) {
          _ltpConsecFailures++;
          if (_ltpConsecFailures >= 2) {
            const alt = DATA_URL; // always failover to mis — confirmed reachable from VM (mnapi unreachable)
            session.baseUrl = alt; _ltpConsecFailures = 0;
            console.log(`[ltp] ${r.status} x2 — switched to: ${alt}`);
          }
        }
        continue;
      }
      const d = await r.json();
      const ltp = parseFloat(d?.data?.[0]?.ltp || (Array.isArray(d) ? d[0]?.ltp : null) || d?.ltp) || 0;
      if (ltp > 0) {
        const key = `${c.instrument}-${c.strike}-${c.type}`;
        _optionChain[key] = ltp;
        _optionChainTs[key] = Date.now(); // freshness timestamp — used for stale-but-non-empty detection
        const _prevHigh = _optionHighs[key]?.high || 0;
        _optionHighs[key] = { high: Math.max(_prevHigh, ltp), last: ltp, postId: c.postId || _optionHighs[key]?.postId };
        if (_optionHighs[key].high > _prevHigh) saveState().catch(() => {}); // persist new high so VM restart doesn't lose it
        // RC-10 INE-2: Propagate new session high immediately — optionHighs is monotonically
        // increasing, so per-contract update carries no poisoning risk (unlike optionLTPs).
        if (_latestMarketData && _optionHighs[key].high > _prevHigh) {
          if (_latestMarketData.optionHighs) _latestMarketData.optionHighs[key] = _optionHighs[key].high;
          if (_latestMarketData.optionHighsPostIds) _latestMarketData.optionHighsPostIds[key] = _optionHighs[key].postId;
        }
        // Track session low for all contracts — only USED for SELL trades in the follow-up post
        const _prevLow = _optionLows[key]?.low;
        if (_prevLow === undefined || ltp < _prevLow) {
          _optionLows[key] = { low: ltp, postId: c.postId || _optionLows[key]?.postId, action: c.action || 'BUY' };
          // checkpoint session_low_server_wiring (2026-10-22) — propagate new session low
          // immediately, mirroring the highs propagation above exactly (optionLows is
          // monotonically decreasing per contract, same no-poisoning-risk reasoning as RC-10 INE-2).
          if (_latestMarketData && _latestMarketData.optionLows) _latestMarketData.optionLows[key] = _optionLows[key].low;
          if (_latestMarketData && _latestMarketData.optionLowsPostIds) _latestMarketData.optionLowsPostIds[key] = _optionLows[key].postId;
        }
        // Track session minimum per postId for SL breach persistence — keyed by postId not instrument
        // so posting a new trade for the same strike does NOT reset the old trade's minimum
        if (c.postId) {
          const _pSlMin = _slMinPerPost[c.postId];
          _slMinPerPost[c.postId] = (_slMinPerPost[c.postId] !== undefined)
            ? Math.min(_slMinPerPost[c.postId], ltp)
            : ltp;
          if (_slMinPerPost[c.postId] !== _pSlMin) _slChanged = true;
        }
        // Track session max/min per postId for trigger-detection persistence — keyed by
        // postId (not instrument-strike), so posting a new trade for the same strike
        // starts a fresh postId with no history, immune to the key-level reset timing
        // of refreshActiveContracts(). Mirrors _slMinPerPost exactly (T2S-PROD-20260917-001).
        if (c.postId) {
          const _pMax = _trigMaxPerPost[c.postId], _pMin = _trigMinPerPost[c.postId];
          _trigMaxPerPost[c.postId] = (_trigMaxPerPost[c.postId] !== undefined)
            ? Math.max(_trigMaxPerPost[c.postId], ltp) : ltp;
          _trigMinPerPost[c.postId] = (_trigMinPerPost[c.postId] !== undefined)
            ? Math.min(_trigMinPerPost[c.postId], ltp) : ltp;
          if (_trigMaxPerPost[c.postId] !== _pMax || _trigMinPerPost[c.postId] !== _pMin) _trigChanged = true;
        }
        _ltpConsecFailures = 0; // successful fetch — current URL is working, reset failure counter
        if (tradeSym) console.log(`[ltp] ${key}=${ltp} via trading symbol ${tradeSym}`);
        // Cache returned numeric token to avoid repeated symbol-based lookups
        const respToken = String(d?.data?.[0]?.token || d?.data?.[0]?.scripToken || '').trim();
        if (respToken && !numToken) {
          _scripMaster[`${c.instrument}-${c.strike}-${c.type}-${c.expiry}`] = respToken;
        }
      }
    } catch(e) {
      console.error(`[ltp] ${c.instrument}-${c.strike}-${c.type} fetch error: ${e.message}`);
      // Primary/secondary failover — switch URL after 2 consecutive network failures
      _ltpConsecFailures++;
      if (_ltpConsecFailures >= 2) {
        const alt = DATA_URL; // always failover to mis — confirmed reachable from VM (mnapi unreachable)
        session.baseUrl = alt;
        _ltpConsecFailures = 0;
        console.log(`[ltp] 2 consecutive failures — switched to backup: ${alt}`);
      }
    }
  }
  if (_trigChanged || _slChanged) saveState().catch(() => {}); // persist trigger extremes + SL minimum so a restart keeps them (trigger_restart_persist, sl_restart_persist)
  // Snapshot after all contracts processed — never mid-loop (prevents partial poisoned state
  // from being served to member PWA during the fetch cycle).
  if (_latestMarketData) {
    _latestMarketData.optionLTPs  = { ..._optionChain };
    _latestMarketData.optionHighs        = Object.fromEntries(Object.entries(_optionHighs).map(([k,v]) => [k, v.high]));
    _latestMarketData.optionHighsPostIds = Object.fromEntries(Object.entries(_optionHighs).map(([k,v]) => [k, v.postId]));
    // checkpoint session_low_server_wiring (2026-10-22) — mirrors the two lines above exactly.
    _latestMarketData.optionLows         = Object.fromEntries(Object.entries(_optionLows).map(([k,v]) => [k, v.low]));
    _latestMarketData.optionLowsPostIds  = Object.fromEntries(Object.entries(_optionLows).map(([k,v]) => [k, v.postId]));
  }

  // Staleness detection — if any active contract's LTP hasn't updated in >2 min, the token has
  // probably expired or the contract rolled over. Reset the active-contracts cache so the next
  // tick triggers a fresh Supabase lookup via refreshActiveContracts().
  const STALE_MS = 2 * 60 * 1000; // 2 minutes
  const now_ms = Date.now();
  let _staleDetected = false;
  for (const c of _activeContracts) {
    const key = `${c.instrument}-${c.strike}-${c.type}`;
    const ts = _optionChainTs[key];
    if (!ts || (now_ms - ts) > STALE_MS) {
      console.warn(`[ltp] STALE: ${key} — last good fetch ${ts ? Math.floor((now_ms - ts) / 1000) + 's ago' : 'never'}. Triggering contract refresh.`);
      _staleDetected = true;
      break;
    }
  }
  if (_staleDetected) {
    _activeContractsTs = 0; // bypass 60s throttle on next call
    // Also force scrip master re-download — stale LTPs often mean a new expiry rolled in
    // and the token map has yesterday's expired contract tokens. Without fresh tokens,
    // refreshActiveContracts() will just re-look up the same wrong/expired contract.
    _scripMasterTs = 0;
    downloadScripMaster()
      .then(() => refreshActiveContracts())
      .catch(() => refreshActiveContracts()); // contracts refresh regardless of scrip master outcome
  }

  // Alert when CMP has been empty for >2 min during market hours (logged to PM2 every 2 min)
  const _hasLtps = Object.keys(_optionChain).length > 0;
  // Also treat the stale-but-non-empty case as "effectively dry" for alerting purposes
  const _effectivelyDry = !_hasLtps || (_activeContracts.length > 0 && _staleDetected);
  if (_effectivelyDry && _activeContracts.length > 0 && isMarketHours()) {
    if (!_ltpZeroSince) _ltpZeroSince = Date.now();
    const _dryMins = Math.floor((Date.now() - _ltpZeroSince) / 60000);
    if (_dryMins >= 2 && _dryMins % 2 === 0) {
      const _reason = !_hasLtps ? 'No option LTPs' : 'Stale option LTPs (non-empty but >2min old)';
      console.error(`[ltp] ALERT: ${_reason} for ${_dryMins} min — sid:${!!session.sid} auth:${!!session.auth} token:${!!session.token}`);
    }
  } else {
    _ltpZeroSince = 0; // reset once LTPs are fresh and flowing
  }
}

// NSE option chain fallback — used when Kotak is not logged in
async function fetchNSEOptionChainFallback(symbol) {
  try {
    if (!_nseCookies || Date.now() - _nseCookieTs > 10 * 60 * 1000) await refreshNSECookies();
    const r = await ft(`https://www.nseindia.com/api/option-chain-indices?symbol=${encodeURIComponent(symbol)}`,
      { headers: { ...NSE_HEADERS, 'Cookie': _nseCookies } }, 10000);
    if (!r.ok) return;
    const data = await r.json();
    const today = new Date(); today.setHours(0,0,0,0);
    const sorted = [...(data?.records?.data || [])].sort((a,b) => new Date(a.expiryDate)-new Date(b.expiryDate));
    const seen = {};
    sorted.forEach(row => {
      const exp = new Date(row.expiryDate); exp.setHours(0,0,0,0);
      if (exp < today) return;
      ['CE','PE'].forEach(type => {
        const key = `${symbol}-${row.strikePrice}-${type}`;
        if (seen[key]) return;
        const ltp = row[type]?.lastPrice;
        if (ltp > 0) { _optionChain[key] = ltp; seen[key] = true; }
      });
    });
  } catch(e) { console.error(`[options-nse] ${symbol}:`, e.message); }
}

let _kotakEquityLoopRunning = false;
// checkpoint kotak_shared_pacer, 2026-10-17 — replaces the old fixed 2-min setInterval. Loops
// continuously: refetches immediately after each full lap completes (short cool-down between
// laps). Safe to run fast because every individual Kotak send inside fetchKotakNifty50LTPs()
// already goes through the shared pacer (kotakPacerAcquire) — this loop needs no own throttling.
// Uses a generation counter (not just the boolean) so a stop immediately followed by a restart
// can never leave two loop instances running: each loop only keeps going while its own captured
// generation still matches the current one — stop (or a second start) bumps the generation, which
// the old instance notices on its very next check, even if that start happened while the old
// instance's fetch was still in flight (checkpoint kotak50_continuous_loop, Codex round 1 fix).
let _kotakEquityLoopGen = 0;
async function runKotakEquityLoop(gen) {
  while (_kotakEquityLoopRunning && _kotakEquityLoopGen === gen) {
    await fetchKotakNifty50LTPs().catch(() => {});
    if (!_kotakEquityLoopRunning || _kotakEquityLoopGen !== gen) break;
    await new Promise(r => setTimeout(r, 1500)); // brief cool-down between laps, not a fixed wait
  }
}

function startKotakLtpInterval() {
  if (_kotakLtpInterval) return;
  _kotakLtpInterval = setInterval(fetchKotakOptionLTPs, 5000);
  fetchKotakOptionLTPs(); // immediate first run
  // Equity LTP for Nifty50 gainers/losers — continuous loop (checkpoint kotak_shared_pacer)
  if (!_kotakEquityLoopRunning) {
    _kotakEquityLoopRunning = true;
    _kotakEquityLoopGen++;
    runKotakEquityLoop(_kotakEquityLoopGen);
  }
  console.log('[ltp] Kotak option LTP interval started (5s), equity movers (continuous loop)');
}

function stopKotakLtpInterval() {
  if (_kotakLtpInterval) { clearInterval(_kotakLtpInterval); _kotakLtpInterval = null; }
  _kotakEquityLoopRunning = false;
  _kotakEquityLoopGen++; // invalidates any loop instance currently mid-fetch, even if restarted immediately after
}

// SENSEX via BSE India public API — no login needed, works independently of TOTP
async function fetchSensexBSE() {
  try {
    const r = await ft(
      'https://api.bseindia.com/BseIndiaAPI/api/getScripHeaderData/w?Debtflag=&scripcode=1&seriesid=',
      { headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Referer': 'https://www.bseindia.com/',
          'Accept': 'application/json, */*'
      }},
      8000
    );
    if (!r.ok) return null;
    const d     = await r.json();
    const price = parseFloat(d?.CurrRate?.LTP  || d?.Header?.LTP       || 0);
    const prev  = parseFloat(d?.Header?.PrevClose || 0);
    if (!price) return null;
    const change    = parseFloat((price - prev).toFixed(2));
    const changePct = prev ? parseFloat(((change / prev) * 100).toFixed(2)) : 0;
    return { price, change, changePct };
  } catch(e) { console.log(`[BSE] error: ${e.message}`); return null; }
}

// Kotak Neo index LTP — primary source for NIFTY/BANKNIFTY/SENSEX spot prices
const INDEX_TOKENS = {
  // checkpoint kotak_index_string_name 2026-10-16 — numeric tokens rejected by Kotak for
  // indices ("Invalid neosymbol values"); indices require the case-sensitive string name,
  // confirmed via Kotak docs + live WS capture of Kotak's own app. Reviewed with Codex
  // (2 rounds, no blockers) before this change.
  NIFTY:     { exchange: 'nse_cm', name: 'Nifty 50' },
  BANKNIFTY: { exchange: 'nse_cm', name: 'Nifty Bank' },
  SENSEX:    { exchange: 'bse_cm', name: 'SENSEX' }
};
async function fetchKotakIndicesCombined() {
  // checkpoint kotak_index_combined_fetch 2026-10-17 — replaces the old one-call-per-index
  // fetchKotakIndexLTP(). Confirmed live via /debug idxComboProbe: Kotak's REST getQuote
  // rejects a lone single index symbol but accepts all three combined in one comma-separated
  // call. Reviewed with Codex (no findings) before this change.
  if (!session.token) return null;
  try {
    const parts = Object.entries(INDEX_TOKENS)
      .map(([, cfg]) => `${cfg.exchange}|${encodeURIComponent(cfg.name)}`)
      .join(',');
    const url = `${session.baseUrl || DATA_URL}/script-details/1.0/quotes/neosymbol/${parts}/all`;
    await kotakPacerAcquire(true); // checkpoint kotak_shared_pacer
    const r = await ftKotak(url, {
      headers: { 'Authorization': CONSUMER_KEY, 'Content-Type': 'application/json', 'neo-fin-key': 'neotradeapi' }
    }, 5000);
    if (r.status === 429) kotakPacerOn429();
    if (!r.ok) {
      const errBody = await r.text().catch(() => '');
      console.log(`[KotakIdx] combined HTTP ${r.status}: ${errBody.slice(0, 300)}`);
      return null;
    }
    const d = await r.json();
    const items = Array.isArray(d?.data) ? d.data : Array.isArray(d) ? d : [];
    const out = {};
    for (const [instrument, cfg] of Object.entries(INDEX_TOKENS)) {
      const item = items.find(it => it?.exchange_token === cfg.name);
      if (!item) { out[instrument] = null; continue; }
      const price = parseFloat(item?.ltp || 0);
      if (!price) { out[instrument] = null; continue; }
      const prevClose = parseFloat(item?.ohlc?.close || item?.close || item?.prevClose || item?.prev_close || 0);
      const change    = prevClose ? parseFloat((price - prevClose).toFixed(2)) : parseFloat((item?.change || item?.netChng || 0));
      const changePct = prevClose ? parseFloat(((change / prevClose) * 100).toFixed(2)) : parseFloat((item?.per_change || item?.pChange || 0));
      console.log(`[KotakIdx] ${instrument}: ₹${price} (${changePct}%)`);
      out[instrument] = { price, change, changePct };
    }
    return out;
  } catch (e) { console.error(`[KotakIdx] combined: ${e.message}`); return null; }
}

// ── NIFTY 50 SYMBOL REGISTRY (dynamic — refreshed from NSE, no hardcoded list) ──
// checkpoint nifty50_kotak_only (2026-11-14) — NSE is called ONLY to learn which 50 names
// currently make up the index, and only on a fixed schedule: every Monday, and the first
// trading day of each month (never on a rolling timer, never for prices/movers). Kotak prices
// whichever 50 names this returns. Root cause this replaces: the old 7-day-rolling-timer
// refresh silently stopped succeeding for 6+ weeks (NSE calls were being blocked) and kept
// serving a stale cache that still had Wipro after NSE's real Sep-30 Wipro->BSE swap — nobody
// was told. This version retries once a day for as long as it's failing and alerts Tushar once
// per day until it resolves (or he supplies the corrected list himself), so it can never again
// go stale for weeks unnoticed.
const N50_CACHE_FILE = path.join(__dirname, 'nifty50_cache.json');
// checkpoint nifty50_cache_staleness (2026-11-15) — a count-valid (exactly 50) cache can still
// be dangerously old: the schedule only forces a refetch on Monday/month-start, so a cache that
// slips through those triggers (confirmed live: one sitting since 21 July, 4+ months, silently
// treated as "fine" because the count check alone passed) would otherwise never get re-checked.
// Slightly over a week of headroom past the weekly schedule, not a new cadence of its own.
const N50_MAX_STALE_MS = 8 * 24 * 60 * 60 * 1000; // 8 days

let _nifty50Symbols        = null;  // ['ADANIENT', 'RELIANCE', ...] — NSE trading symbols, always exactly 50
let _nifty50SymbolsTs      = 0;     // timestamp of last confirmed-fresh list
let _nifty50LastAttemptDate = '';   // IST YYYY-MM-DD of the last refresh attempt (success or failure) — at most 1 NSE call/day
let _nifty50NeedsRetry     = true;  // true until a refresh succeeds; forces a daily retry while stale. Starts true so a fresh boot with no valid cache fetches immediately regardless of day.
let _nifty50LastAlertDate  = '';    // IST YYYY-MM-DD of the last "list is stale" Telegram alert — caps alerts at 1/day
let _nifty50FetchInFlight  = false; // overlap guard — set before any await (checkpoint nifty50_kotak_only: this function is called both at startup and from the continuous Kotak loop, so two near-simultaneous calls are a real possibility, not theoretical)
let _nifty50HolidayCache   = null;  // { year, set:Set<'YYYY-MM-DD'> } — NSE trading-holiday dates, fetched once per year, kept in memory only (no DB writes, independent of the UAT activity feature)

function loadNifty50Cache() {
  try {
    if (fs.existsSync(N50_CACHE_FILE)) {
      const { symbols, ts } = JSON.parse(fs.readFileSync(N50_CACHE_FILE, 'utf8'));
      // Exactly 50 required — Nifty 50 is always exactly 50 names; anything else is a bad
      // snapshot. This rejection is what self-heals the old stuck 51-name (Wipro+BSE) cache
      // the next time this process restarts.
      if (Array.isArray(symbols) && symbols.length === 50) {
        _nifty50Symbols    = symbols;
        _nifty50SymbolsTs  = ts || 0;
        const ageMs  = Date.now() - (ts || 0);
        const ageDays = Math.round(ageMs / 86400000);
        // checkpoint nifty50_cache_staleness — count being valid doesn't mean the content is
        // current; force an immediate retry on the very next check if this is well past due,
        // regardless of whether today happens to be a scheduled day.
        _nifty50NeedsRetry = ageMs > N50_MAX_STALE_MS;
        console.log(`[nifty50] loaded ${symbols.length} symbols from cache (${ageDays}d old)${_nifty50NeedsRetry ? ' — STALE, will refetch on next check regardless of schedule' : ''}`);
      } else if (Array.isArray(symbols)) {
        console.log(`[nifty50] cache rejected — had ${symbols.length} symbols, need exactly 50; will refetch`);
      }
    }
  } catch(e) { console.error('[nifty50] cache load error:', e.message); }
}

function _saveNifty50Cache() {
  try {
    fs.writeFileSync(N50_CACHE_FILE, JSON.stringify({ symbols: _nifty50Symbols, ts: _nifty50SymbolsTs }, null, 2));
  } catch(e) { console.error('[nifty50] cache save error:', e.message); }
}

const _N50_MON = { Jan:'01',Feb:'02',Mar:'03',Apr:'04',May:'05',Jun:'06',Jul:'07',Aug:'08',Sep:'09',Oct:'10',Nov:'11',Dec:'12' };
// Read-only NSE trading-holiday lookup, cached per year in memory. Reuses the same
// _fetchNseHolidays() the UAT activity feature uses, but independently — nothing is read from
// or written to any database here, and this has no dependency on that feature being deployed.
async function _nifty50HolidaySetForYear(year) {
  if (_nifty50HolidayCache?.year === year) return _nifty50HolidayCache.set;
  try {
    const j = await _fetchNseHolidays();
    const rows = j && Array.isArray(j.CM) ? j.CM : [];
    const set = new Set();
    for (const r of rows) {
      const m = /^(\d{2})-([A-Z][a-z]{2})-(\d{4})$/.exec(String(r && r.tradingDate || ''));
      if (!m || !_N50_MON[m[2]]) continue;
      set.add(`${m[3]}-${_N50_MON[m[2]]}-${m[1]}`);
    }
    _nifty50HolidayCache = { year, set };
    return set;
  } catch(e) {
    console.error('[nifty50] holiday fetch failed:', e.message);
    return _nifty50HolidayCache?.set || new Set(); // best-effort — falls back to a weekend-only check below
  }
}

// True only on: every Monday, or the first trading day (Mon-Fri, not an NSE holiday) of the month.
async function _isNifty50RefreshDay(ist) {
  if (ist.getUTCDay() === 1) return true; // Monday (IST weekday, same date-shift trick as holidayTick)
  const dateNum = ist.getUTCDate();
  if (dateNum > 4) return false; // cheap exit — the first trading day always falls within the 1st-4th
  const year = ist.getUTCFullYear(), month = ist.getUTCMonth();
  const holidays = await _nifty50HolidaySetForYear(year);
  const pad = n => String(n).padStart(2, '0');
  for (let d = 1; d <= dateNum; d++) {
    const dow = new Date(Date.UTC(year, month, d)).getUTCDay();
    const dayStr = `${year}-${pad(month + 1)}-${pad(d)}`;
    const isTradingDay = dow !== 0 && dow !== 6 && !holidays.has(dayStr);
    if (isTradingDay) return d === dateNum; // first trading day of the month found — is it today?
  }
  return false;
}

// Returns the current Nifty 50 NSE symbol list. Hits NSE only on a scheduled day (see
// _isNifty50RefreshDay) or while a previous scheduled attempt is still unresolved (daily
// retry) — at most once per IST calendar day either way. Every other call costs nothing.
async function getNifty50Symbols() {
  // Overlap guard set BEFORE any await — this function is called both at startup and from the
  // continuous Kotak loop, so two near-simultaneous calls are a real possibility. Without this,
  // both could pass the date check below (set only after an await) and each independently hit
  // NSE and send its own alert (Codex-flagged, checkpoint nifty50_kotak_only).
  if (_nifty50FetchInFlight) return _nifty50Symbols || [];

  const ist = new Date(Date.now() + 5.5 * 3600000);
  const todayIst = `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${String(ist.getUTCDate()).padStart(2, '0')}`;
  if (_nifty50LastAttemptDate === todayIst) return _nifty50Symbols || [];

  _nifty50FetchInFlight = true;
  try {
    const scheduled = await _isNifty50RefreshDay(ist);
    if (!scheduled && !_nifty50NeedsRetry) return _nifty50Symbols || [];

    _nifty50LastAttemptDate = todayIst;
    try {
      if (!_nseCookies || Date.now() - _nseCookieTs > 10 * 60 * 1000) await refreshNSECookies();
      const r = await ft('https://www.nseindia.com/api/equity-stockIndices?index=NIFTY%2050',
        { headers: { ...NSE_HEADERS, 'Cookie': _nseCookies } }, 10000);
      if (r.ok) {
        const d = await r.json();
        const syms = [...new Set((d?.data || []).filter(s => s.symbol && s.symbol !== 'NIFTY 50').map(s => s.symbol))];
        if (syms.length === 50) {
          const changed = _nifty50Symbols && JSON.stringify([...syms].sort()) !== JSON.stringify([..._nifty50Symbols].sort());
          _nifty50Symbols    = syms;
          _nifty50SymbolsTs  = Date.now();
          _nifty50NeedsRetry = false;
          _saveNifty50Cache();
          console.log(`[nifty50] refreshed: ${syms.length} symbols${changed ? ' (composition changed)' : ''}`);
          return _nifty50Symbols;
        }
        console.log(`[nifty50] refresh rejected — NSE returned ${syms.length} symbols, need exactly 50`);
      } else {
        console.log(`[nifty50] refresh failed — NSE HTTP ${r.status}`);
      }
    } catch(e) { console.error('[nifty50] refresh failed:', e.message); }

    // Failed (or rejected) — keep the existing list, retry again tomorrow, alert at most once/day.
    _nifty50NeedsRetry = true;
    if (_nifty50LastAlertDate !== todayIst) {
      _nifty50LastAlertDate = todayIst;
      const staleDays = _nifty50SymbolsTs ? Math.round((Date.now() - _nifty50SymbolsTs) / 86400000) : null;
      tgAlert(`⚠️ <b>Nifty 50 stock list refresh failed</b>\nStill using the list from ${staleDays != null ? staleDays + ' day(s) ago' : 'an unknown date'}. Retrying daily until it succeeds.`).catch(() => {});
    }
    return _nifty50Symbols || [];
  } finally {
    _nifty50FetchInFlight = false;
  }
}

// checkpoint nifty50_manual_seed_20261115 — ONE-TIME manual correction. NSE's equity-stockIndices
// endpoint returned HTTP 404 today (a non-trading Sunday) and the on-disk cache was found stuck
// since 21 July (117 days). Tushar supplied this list directly; independently cross-checked
// against it (exactly 50, no duplicates, BSE present, WIPRO absent, RELIANCE present) before use.
// This only fires if the currently loaded cache predates today — it cannot re-apply after today,
// and the normal Monday/month-start NSE schedule takes over immediately afterward, able to
// confirm or update this list on its own on the very next scheduled check. Not a permanent
// hardcoded list — getNifty50Symbols() still drives every refresh from this point on.
const N50_MANUAL_SEED_DATE = new Date('2026-11-15T00:00:00Z').getTime();
const N50_MANUAL_SEED = [
  'EICHERMOT','HINDUNILVR','BSE','ASIANPAINT','BHARTIARTL','ITC','ONGC','BAJFINANCE','NESTLEIND',
  'APOLLOHOSP','MAXHEALTH','RELIANCE','ETERNAL','HCLTECH','COALINDIA','SUNPHARMA','JSWSTEEL','LT',
  'KOTAKBANK','ICICIBANK','TRENT','DRREDDY','TECHM','TATACONSUM','SBIN','TATASTEEL','POWERGRID',
  'INFY','BAJAJ-AUTO','AXISBANK','HDFCLIFE','BEL','HDFCBANK','CIPLA','BAJAJFINSV','NTPC','INDIGO',
  'MARUTI','ADANIPORTS','TCS','TITAN','JIOFIN','SBILIFE','ULTRACEMCO','M&M','ADANIENT','HINDALCO',
  'GRASIM','TMPV','SHRIRAMFIN'
];
function applyNifty50ManualSeedIfNeeded() {
  if (_nifty50SymbolsTs >= N50_MANUAL_SEED_DATE) return; // already current, or seed already applied — never re-fires
  _nifty50Symbols    = N50_MANUAL_SEED;
  _nifty50SymbolsTs  = Date.now();
  _nifty50NeedsRetry = false;
  _saveNifty50Cache();
  console.log('[nifty50] manual seed applied (2026-11-15) — replaced stuck cache with Tushar-verified list');
}

// checkpoint market_data_manual_restore_20261115 — ONE-TIME restore. The weekend's forced
// out-of-hours test fetches (/market-force) published a corrupted snapshot before the
// gainers/losers-pairing fix existed: the same stock appeared in both arrays with two different
// change values. This restores the last genuinely clean snapshot — Friday 13 Nov's real close,
// pinned to the exact GitHub commit it was pushed in (never "latest", so this can't accidentally
// pull a different file later) — rather than inventing any numbers. Only fires if the currently
// loaded snapshot falls inside the corrupted weekend window; never re-fires once Monday's real
// trading produces a fresh, properly-paired snapshot on its own.
const MARKET_RESTORE_WINDOW_START = new Date('2026-11-14T00:00:00Z').getTime();
// Upper bound is deliberate, not just the lower one — without it, this would also "restore"
// (i.e. wrongly revert) a genuine, clean Monday snapshot once real trading resumes, since that
// timestamp is also >= WINDOW_START. Set well before Monday's 9:15 AM IST market open.
const MARKET_RESTORE_WINDOW_END = new Date('2026-11-16T00:00:00Z').getTime();
const MARKET_RESTORE_PINNED_URL = 'https://raw.githubusercontent.com/Trade2spend/Trade2Spend-Tracker/d2a0392e13b136d4e9c7b36c6abf995dc271de4e/market.json';
async function applyMarketDataManualRestoreIfNeeded() {
  const ts = Date.parse(_latestMarketData?.lastUpdated || '') || 0;
  if (ts < MARKET_RESTORE_WINDOW_START || ts >= MARKET_RESTORE_WINDOW_END) return; // outside the corrupted window entirely
  try {
    const r = await ft(MARKET_RESTORE_PINNED_URL, {}, 8000);
    if (!r.ok) { console.error(`[market] manual restore failed: HTTP ${r.status}`); return; }
    const clean = await r.json();
    _latestMarketData = {
      ..._latestMarketData,
      gainers: clean.gainers, losers: clean.losers, breadth: clean.breadth,
      indices: clean.indices, indexSources: clean.indexSources,
      lastUpdated: clean.lastUpdated, dataSource: clean.dataSource
    };
    saveMarketSnapshotLocal(_latestMarketData);
    console.log('[market] manual restore applied — reverted to the clean pre-weekend (13 Nov close) snapshot');
  } catch(e) { console.error('[market] manual restore failed:', e.message); }
}

// checkpoint market_data_wipro_strip_20261115 — ONE-TIME fix, bounded by BOTH content and date.
// The restored Friday snapshot above was itself produced by the OLD code using the stuck
// pre-correction Nifty 50 list, so it still carries WIPRO (now confirmed removed from the real
// index, replaced by BSE). This strips WIPRO specifically if present — it does NOT invent a BSE
// entry, since no real BSE price was ever fetched for that day; the alternative (fabricating a
// number) is worse than a stock being temporarily absent.
// Codex-flagged correction: a content-only guard ("stop once WIPRO is absent") is NOT actually
// permanent — if WIPRO ever legitimately rejoins the index in some future rebalance, this would
// wrongly strip that real entry on every restart forever, since nothing would ever make the
// content check see it as 'done'. The date cutoff below is what actually makes this temporary:
// once today has passed, this function is a hard no-op regardless of what's in the data.
const WIPRO_STRIP_EXPIRES = new Date('2026-11-20T00:00:00Z').getTime(); // a few days past Monday's real reopen — generous buffer, nowhere near the next real rebalance window (Mar/Sep)
function stripStaleWiproIfPresent() {
  if (Date.now() >= WIPRO_STRIP_EXPIRES) return; // expired — hard stop, independent of content
  if (!_latestMarketData) return;
  const inGainers = (_latestMarketData.gainers || []).some(s => s.symbol === 'WIPRO');
  const inLosers  = (_latestMarketData.losers  || []).some(s => s.symbol === 'WIPRO');
  if (!inGainers && !inLosers) return; // nothing to strip — permanent no-op from here on
  if (inGainers) {
    _latestMarketData.gainers = _latestMarketData.gainers.filter(s => s.symbol !== 'WIPRO');
    if (_latestMarketData.breadth?.nifty50) {
      _latestMarketData.breadth.nifty50.advancing = Math.max(0, (_latestMarketData.breadth.nifty50.advancing || 0) - 1);
    }
  }
  if (inLosers) {
    _latestMarketData.losers = _latestMarketData.losers.filter(s => s.symbol !== 'WIPRO');
    if (_latestMarketData.breadth?.nifty50) {
      _latestMarketData.breadth.nifty50.declining = Math.max(0, (_latestMarketData.breadth.nifty50.declining || 0) - 1);
    }
  }
  saveMarketSnapshotLocal(_latestMarketData);
  console.log('[market] stripped stale WIPRO entry from the restored snapshot (one-time, 2026-11-15)');
}

// checkpoint market_data_add_missing_bse_20261115 — ONE-TIME, narrowly-scoped. After the Wipro
// strip above, the restored display would only have 49 real stocks (no fabricated BSE entry to
// replace it). Tushar wants exactly 50, matching his supplied list. Rather than inventing a
// number for BSE's Friday close (never fetched, since BSE wasn't tracked that day), this fetches
// BSE's REAL current quote from Kotak — one targeted single-stock lookup, not a full movers
// recompute — and adds it with its own genuinely fetched price/change. Never fabricates a
// fallback number: if Kotak has no live session, or the scrip master hasn't resolved BSE yet, or
// the quote call fails, this just logs and does nothing (stays at 49, not a fake 50).
const BSE_ADD_EXPIRES = new Date('2026-11-20T00:00:00Z').getTime();
async function addMissingBSEIfNeeded() {
  if (Date.now() >= BSE_ADD_EXPIRES) return;
  // Codex-flagged: this is a delayed, one-off write to _latestMarketData.gainers/losers — if the
  // live scraper is actively running (real market hours) it publishes its own fresh pairs on its
  // own schedule and could race with this write. Skip entirely whenever that's possible — by the
  // time real trading hours are live, the corrected Nifty50 list (already seeded) means the
  // normal Kotak computation already includes BSE with real-time data on its own, making this
  // manual add both unnecessary and a needless risk in that case.
  if (isMarketHours()) { console.log('[market] BSE add skipped — market is live, the normal scraper already covers this'); return; }
  if (!_latestMarketData) return;
  const already = (_latestMarketData.gainers || []).some(s => s.symbol === 'BSE') ||
                   (_latestMarketData.losers  || []).some(s => s.symbol === 'BSE');
  if (already) return;
  if (!session.token) { console.log('[market] BSE add skipped — no live Kotak session'); return; }
  // Codex-flagged: downloadScripMaster() is fire-and-forget at startup and can legitimately take
  // up to ~60s; a single-shot check could miss it and silently skip, needing yet another restart
  // to try again. Retry internally instead — up to 8 tries, 5s apart (~40s), covering that window.
  let resolved = _scripMasterCM['BSE'];
  for (let attempt = 0; !resolved && attempt < 8; attempt++) {
    await new Promise(r => setTimeout(r, 5000));
    resolved = _scripMasterCM['BSE'];
  }
  if (!resolved) { console.log('[market] BSE add skipped — BSE still not resolved in scrip master after retrying'); return; }
  try {
    const url = `${session.baseUrl || DATA_URL}/script-details/1.0/quotes/neosymbol/nse_cm|${resolved}/all`;
    await kotakPacerAcquire(false);
    const r = await ftKotak(url, {
      headers: { 'Authorization': CONSUMER_KEY, 'Content-Type': 'application/json', 'neo-fin-key': 'neotradeapi' }
    }, 5000);
    if (r.status === 429) kotakPacerOn429();
    if (!r.ok) { console.log(`[market] BSE add failed — Kotak HTTP ${r.status}`); return; }
    const d = await r.json();
    const item = Array.isArray(d?.data) ? d.data[0] : (Array.isArray(d) ? d[0] : d?.data || d);
    const price = parseFloat(item?.ltp || 0);
    const prev  = parseFloat(item?.close || item?.prevClose || item?.prev_close || item?.ohlc?.close || 0);
    if (!price || !prev) { console.log('[market] BSE add failed — incomplete quote from Kotak'); return; }
    const change = parseFloat(((price - prev) / prev * 100).toFixed(2));
    const entry = { symbol: 'BSE', price, change };
    if (change >= 0) {
      _latestMarketData.gainers = [...(_latestMarketData.gainers || []), entry];
      if (_latestMarketData.breadth?.nifty50) _latestMarketData.breadth.nifty50.advancing = (_latestMarketData.breadth.nifty50.advancing || 0) + 1;
    } else {
      _latestMarketData.losers = [...(_latestMarketData.losers || []), entry];
      if (_latestMarketData.breadth?.nifty50) _latestMarketData.breadth.nifty50.declining = (_latestMarketData.breadth.nifty50.declining || 0) + 1;
    }
    saveMarketSnapshotLocal(_latestMarketData);
    console.log(`[market] added real BSE quote — price ${price}, change ${change}%`);
  } catch(e) { console.error('[market] BSE add error:', e.message); }
}

// Kotak Nifty50 equity LTPs — the sole source of gainers/losers now (checkpoint
// nifty50_kotak_only, 2026-11-14). Symbol list is fetched from NSE only on a schedule
// (see getNifty50Symbols above); live prices here are always Kotak, never NSE.
let _kotakMoversCache = null, _kotakMoversCacheTs = 0;
let _kotak50LastGood  = {};   // SYMBOL → { data:{symbol,price,change}, ts } — persisted across restarts (checkpoint kotak50_persist, 2026-10-16)
let _kotak50InFlight  = false; // overlap guard — prevents two concurrent runs if retries ever run long
async function fetchKotakNifty50LTPs() {
  if (!session.token) return null;
  // checkpoint kotak_shared_pacer, 2026-10-17 — the old "return cached result if <2min old" gate
  // is removed: the caller is now a continuous loop (runKotakEquityLoop) that wants a fresh fetch
  // every lap, not a stale-cache short-circuit. The overlap guard below still fully applies.
  if (_kotak50InFlight) return _kotakMoversCache; // overlap guard (checkpoint kotak50_persist, 2026-10-16) — never run two cycles at once
  // Flag set synchronously here, BEFORE the first await below — closes a pre-existing race where
  // two near-simultaneous calls could both pass the check above before either set this flag (the
  // old code set it only after `await getNifty50Symbols()`, leaving a real gap). Not reachable
  // in practice under the old fixed 2-min interval, but became a real path once the continuous
  // loop + restart could call this close together (checkpoint kotak50_continuous_loop, Codex r2).
  _kotak50InFlight = true;
  try {
    const symbols = await getNifty50Symbols();
    if (!symbols.length) return null;
    // Resolve each symbol's real Kotak numeric token (checkpoint realtime_price_sourcing,
    // 2026-10-15) — ticker-string lookups were silently failing. Log any that don't resolve so a
    // stale/incomplete map is visible, not silent.
    const unresolved = symbols.filter(s => !_scripMasterCM[s.toUpperCase()]);
    if (unresolved.length) console.log(`[kotak50] ${unresolved.length} symbols unresolved in CM map: ${unresolved.join(',')}`);
    let _loggedFailures = 0; // diagnostic cap — avoid log spam, not a behavioural limit
    const _fetchOne = sym => {
      const resolved = _scripMasterCM[sym.toUpperCase()] || sym.replace('&', '%26'); // fall back to raw ticker (prior behaviour) if not in map
      // quote_type=all — confirmed live (2026-10-15): /ltp returns price only (no close);
      // /ohlc returns open/high/low/close only (no current price). Neither alone has both
      // fields this calculation needs. Kotak's own documented example uses quote_type="all"
      // specifically to get the complete combined data — using that here.
      const url = `${session.baseUrl || DATA_URL}/script-details/1.0/quotes/neosymbol/nse_cm|${resolved}/all`;
      return kotakPacerAcquire(false) // checkpoint kotak_shared_pacer — Nifty 50 is the bulk/non-priority class
        .then(() => ftKotak(url, {
          headers: { 'Authorization': CONSUMER_KEY, 'Content-Type': 'application/json', 'neo-fin-key': 'neotradeapi' }
        }, 4000))
        .then(async r => {
          if (r.status === 429) kotakPacerOn429();
          if (!r.ok) {
            if (_loggedFailures < 3) { _loggedFailures++; const b = await r.text().catch(()=>''); console.log(`[kotak50-TRY] ${sym} (token ${resolved}) HTTP ${r.status}: ${b.slice(0,200)}`); }
            return null;
          }
          return r.json();
        })
        .then(d => {
          if (!d) return null;
          const item = Array.isArray(d?.data) ? d.data[0] : (Array.isArray(d) ? d[0] : d?.data || d);
          const price = parseFloat(item?.ltp || 0);
          if (!price) { if (_loggedFailures < 3) { _loggedFailures++; console.log(`[kotak50-TRY] ${sym} (token ${resolved}) no price: ${JSON.stringify(d).slice(0,200)}`); } return null; }
          const prev = parseFloat(item?.close || item?.prevClose || item?.prev_close || item?.ohlc?.close || 0);
          if (!prev) { if (_loggedFailures < 3) { _loggedFailures++; console.log(`[kotak50-TRY] ${sym} (token ${resolved}) no prevClose: ${JSON.stringify(item).slice(0,200)}`); } return null; }
          const change = parseFloat(((price - prev) / prev * 100).toFixed(2));
          return { symbol: sym, price, change };
        })
        .catch(e => { if (_loggedFailures < 3) { _loggedFailures++; console.log(`[kotak50-TRY] ${sym} (token ${resolved}) error: ${e.message}`); } return null; });
    };
    // Up to 3 total passes (1 initial + 2 retries) — only retrying symbols still missing after
    // each pass. Batches of 5 with a 300ms gap throughout — confirmed live, 2026-10-15: firing
    // all ~50 at once triggers Kotak's "too many requests" error (checkpoint realtime_price_sourcing_phase2).
    const KOTAK50_BATCH = 5;
    const bySymbol = {};
    let pending = symbols.slice();
    for (let attempt = 0; attempt < 3 && pending.length; attempt++) {
      if (attempt > 0) await new Promise(r => setTimeout(r, attempt === 1 ? 500 : 1000));
      const next = [];
      for (let i = 0; i < pending.length; i += KOTAK50_BATCH) {
        const slice = pending.slice(i, i + KOTAK50_BATCH);
        const results = await Promise.all(slice.map(_fetchOne));
        slice.forEach((sym, idx) => {
          const r = results[idx];
          if (r) { bySymbol[sym] = r; _kotak50LastGood[sym] = { data: r, ts: Date.now() }; }
          else next.push(sym);
        });
        if (i + KOTAK50_BATCH < pending.length) await new Promise(r => setTimeout(r, 300));
      }
      pending = next;
    }
    // Residual failures after all retries: carry forward last-known value (Option A, approved
    // by Tushar 2026-10-15/16) — persisted across restarts via saveState()/loadState(), so even
    // a stock that fails on its very first post-restart attempt still shows its pre-restart value.
    let staleCount = 0;
    for (const sym of pending) {
      const prevGood = _kotak50LastGood[sym];
      if (prevGood) { bySymbol[sym] = prevGood.data; staleCount++; }
    }
    if (pending.length) {
      const stillMissing = pending.filter(s => !_kotak50LastGood[s]);
      console.log(`[kotak50] ${pending.length} symbols failed after retries; ${staleCount} covered by last-known value, ${stillMissing.length} missing entirely: ${stillMissing.join(',')}`);
    }
    const stocks = symbols.map(s => bySymbol[s]).filter(Boolean);
    if (stocks.length < 5) {
      console.log(`[kotak50] only ${stocks.length} stocks returned — symbol-based nse_cm lookup may not work`);
      return null;
    }
    // change >= 0 counts as advancing (flat = advance per product rule)
    const advancing = stocks.filter(s => s.change >= 0).length;
    const declining = stocks.filter(s => s.change < 0).length;
    _kotakMoversCache = {
      gainers: stocks.filter(s => s.change >= 0).sort((a,b) => b.change - a.change),
      losers:  stocks.filter(s => s.change < 0).sort((a,b) => a.change - b.change),
      breadth: { advancing, declining, unchanged: stocks.filter(s => s.change === 0).length },
      count: stocks.length
    };
    _kotakMoversCacheTs = Date.now();
    saveState().catch(() => {}); // persist _kotak50LastGood so a restart doesn't lose it
    console.log(`[kotak50] ${stocks.length} stocks — ${advancing}↑ ${declining}↓ — top gainer: ${_kotakMoversCache.gainers[0]?.symbol} ${_kotakMoversCache.gainers[0]?.change}%`);
    return _kotakMoversCache;
  } finally {
    _kotak50InFlight = false;
  }
}

// ── LOCAL MARKET SNAPSHOT (market_json_stale) ────────────────────────────────
// The VM's own copy of the latest real market snapshot. Restarts load it first, so /market never
// depends on the GitHub copy being current. Never overwritten with an older lastUpdated.
const MARKET_SNAPSHOT_FILE = path.join(__dirname, 'market_snapshot.json');
let _marketSnapshotSavedAt = null; // ISO time of last successful local save (for /debug)
let _marketSnapshotSavedTs = 0;    // lastUpdated (ms) of the snapshot on disk
function saveMarketSnapshotLocal(snapshot) {
  try {
    const ts = Date.parse(snapshot?.lastUpdated || '') || 0;
    if (!ts || ts < _marketSnapshotSavedTs) return false;
    const tmp = MARKET_SNAPSHOT_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(snapshot));
    fs.renameSync(tmp, MARKET_SNAPSHOT_FILE); // atomic replace — crash mid-write keeps the previous file
    _marketSnapshotSavedTs = ts;
    _marketSnapshotSavedAt = new Date().toISOString();
    return true;
  } catch (e) { console.error('saveMarketSnapshotLocal error:', e.message); return false; }
}
function loadMarketSnapshotLocal() {
  try {
    if (!fs.existsSync(MARKET_SNAPSHOT_FILE)) return null;
    const d = JSON.parse(fs.readFileSync(MARKET_SNAPSHOT_FILE, 'utf8'));
    const ts = Date.parse(d?.lastUpdated || '') || 0;
    if (!ts || !d.indices) return null;
    _marketSnapshotSavedTs = ts;
    return d;
  } catch (e) { console.error('loadMarketSnapshotLocal error:', e.message); return null; }
}

let _lastGhMarketPush = 0;
// Non-secret push status for /debug — timestamps and HTTP status text only, never the token
let _ghMarketPushStatus = { lastOkAt: null, lastFailAt: null, lastError: null, failStreak: 0 };
let _ghPushAlertDate = null; // IST date of last push-failure Telegram alert (max one per day)
// checkpoint private_post_backup (2026-10-27) — same pattern as _ghPushFailed below, for the
// posts backup specifically. Root cause of the original silent failure: /backup-post never
// checked whether its GET or PUT to GitHub actually succeeded — it always told the caller
// "ok: true" regardless. This mirrors _ghPushFailed/_ghPushAlertDate exactly so a future
// failure (wrong repo, token issue, etc.) is now visible — both to the admin app (via its
// EXISTING error-toast handling, which was always correct, just never actually triggered)
// and via a throttled Telegram alert.
let _backupPushAlertDate = null;
function _backupPushFailed(msg) {
  console.error('[backup-post] failed:', msg);
  const today = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })).toDateString();
  if (_backupPushAlertDate !== today) {
    _backupPushAlertDate = today;
    tgAlert(`⚠️ <b>Post backup failing</b>\n${msg}\nCheck GH_BACKUP_REPO/GH_TOKEN in VM .env.`).catch(() => {});
  }
  return false;
}
function _ghPushFailed(msg) {
  _ghMarketPushStatus.lastFailAt = new Date().toISOString();
  _ghMarketPushStatus.lastError  = msg;
  _ghMarketPushStatus.failStreak++;
  console.error('pushMarketToGitHub failed:', msg);
  const today = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })).toDateString();
  if (_ghPushAlertDate !== today) {
    _ghPushAlertDate = today;
    tgAlert(`⚠️ <b>market.json GitHub push failing</b>\n${msg}\nCheck GH_TOKEN in VM .env. Local snapshot keeps restarts current.`).catch(() => {});
  }
  return false;
}
async function _ghErrText(res) {
  try { const t = await res.text(); try { return String(JSON.parse(t).message || '').slice(0, 120); } catch { return t.slice(0, 120); } }
  catch { return ''; }
}
async function pushMarketToGitHub(marketData, force = false) {
  // Rate-limit to once per 15 min — frequent pushes flood GitHub Pages build queue.
  // force=true bypasses this for the once-daily closing commit only (checkpoint sensex_close_stale).
  const now = Date.now();
  if (!force && now - _lastGhMarketPush < 15 * 60 * 1000) return false;
  _lastGhMarketPush = now;
  if (!GH_TOKEN) return _ghPushFailed('GH_TOKEN not set');
  const api = `https://api.github.com/repos/${GH_REPO}/contents/market.json`;
  const headers = { 'Authorization': `token ${GH_TOKEN}`, 'Accept': 'application/vnd.github.v3+json', 'Content-Type': 'application/json' };
  try {
    const r = await ft(api, { headers }, 8000);
    // 404 = file absent → create it with sha '' (unchanged behaviour); any other non-2xx is a failure
    if (!r.ok && r.status !== 404) return _ghPushFailed(`GET HTTP ${r.status} ${await _ghErrText(r)}`.trim());
    const cur = r.ok ? await r.json() : {};
    const sha = cur.sha || '';
    const p = await ft(api, {
      method: 'PUT', headers,
      body: JSON.stringify({ message: 'market data update', content: Buffer.from(JSON.stringify(marketData, null, 2)).toString('base64'), sha, branch: 'main' })
    }, 12000);
    if (!p.ok) return _ghPushFailed(`PUT HTTP ${p.status} ${await _ghErrText(p)}`.trim());
    _ghMarketPushStatus.lastOkAt   = new Date().toISOString();
    _ghMarketPushStatus.failStreak = 0;
    return true;
  } catch (e) { return _ghPushFailed(`network: ${e.message}`); }
}

// Save the intraday high (BUY) or low (SELL) for each active contract to Supabase.
// Called once at 3:35 PM so the member PWA can display "Max possible" on closed trade cards.
// BUY trades → [HIGH:X] follow-up; SELL trades → [LOW:X] follow-up.
async function saveOptionHighsToSupabase() {
  if (_highPostedToday) return;
  _highPostedToday = true;
  // Post [HIGH:X] for all contracts that recorded a high
  for (const [key, data] of Object.entries(_optionHighs)) {
    if (!data.high || !data.postId) continue;
    try {
      const r = await ft(`${SB_URL}/rest/v1/posts`, {
        method: 'POST',
        headers: { 'apikey': SB_KEY, 'Authorization': `Bearer ${SB_KEY}`, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
        body: JSON.stringify({
          content: `[HIGH:${data.high.toFixed(2)}]`,
          post_type: 'follow_up', audience: 'all',
          allow_sharing: false, is_deleted: false,
          parent_id: data.postId, sent_at: new Date().toISOString()
        })
      }, 8000);
      console.log(`[high] ${r.ok ? 'Saved' : 'Failed'} ₹${data.high} for ${key}`);
    } catch(e) { console.error('[high] save error:', e.message); }
  }
  // Post [LOW:X] for SELL contracts only
  for (const [key, data] of Object.entries(_optionLows)) {
    if (!data.low || !data.postId || data.action !== 'SELL') continue;
    try {
      const r = await ft(`${SB_URL}/rest/v1/posts`, {
        method: 'POST',
        headers: { 'apikey': SB_KEY, 'Authorization': `Bearer ${SB_KEY}`, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
        body: JSON.stringify({
          content: `[LOW:${data.low.toFixed(2)}]`,
          post_type: 'follow_up', audience: 'all',
          allow_sharing: false, is_deleted: false,
          parent_id: data.postId, sent_at: new Date().toISOString()
        })
      }, 8000);
      console.log(`[low] ${r.ok ? 'Saved' : 'Failed'} ₹${data.low} for ${key} (SELL)`);
    } catch(e) { console.error('[low] save error:', e.message); }
  }
  // Post [CLOSEPRICE:X] for ALL contracts — option LTP at market close.
  // Used by member PWA to show the correct exit price when no explicit exit follow-up was posted.
  // Safe to post even when trade was fully exited — PWA only uses it for the un-exited remaining qty.
  for (const [key, data] of Object.entries(_optionHighs)) {
    if (!data.last || !data.postId) continue;
    try {
      const r = await ft(`${SB_URL}/rest/v1/posts`, {
        method: 'POST',
        headers: { 'apikey': SB_KEY, 'Authorization': `Bearer ${SB_KEY}`, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
        body: JSON.stringify({
          content: `[CLOSEPRICE:${data.last.toFixed(2)}]`,
          post_type: 'follow_up', audience: 'all',
          allow_sharing: false, is_deleted: false,
          parent_id: data.postId, sent_at: new Date().toISOString()
        })
      }, 8000);
      console.log(`[close] ${r.ok ? 'Saved' : 'Failed'} CLOSEPRICE ₹${data.last} for ${key}`);
    } catch(e) { console.error('[close] save error:', e.message); }
  }
}

function parseNSEIndex(nseData, inst) {
  if (!nseData) return null;
  const name = NSE_INDEX_NAMES[inst];
  const idx  = nseData.data?.find(x => x.indexSymbol === name || x.index === name);
  if (!idx) return null;
  return {
    price:     parseFloat((parseFloat(idx.last || idx.indexValue || 0)).toFixed(2)),
    change:    parseFloat((parseFloat(idx.variation || idx.change || 0)).toFixed(2)),
    changePct: parseFloat((parseFloat(idx.percentChange || idx.pChange || 0)).toFixed(2))
  };
}

async function runMarketScraper(force = false) {
  const now  = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const mins = now.getHours() * 60 + now.getMinutes();
  if (!force && !isMarketDataFetchHours()) {
    stopMarketScraper();
    // Save intraday highs to Supabase so member PWA can show "Max possible" on closed cards
    saveOptionHighsToSupabase().catch(e => console.error('[high]', e.message));
    // Push final closing snapshot — sourced from the server's own in-memory last-live
    // price (never a GitHub re-read), which can lag behind due to the 15-min push
    // rate limit and would otherwise bake a stale index price in as "final" (checkpoint
    // sensex_close_stale, 2026-10-14). checkpoint no_yahoo_source (2026-10-28) — Yahoo removed
    // as a closing-gainers/losers source per Tushar's decision; Kotak is the only live source
    // here now, existing.gainers/losers (last-known) is the fallback if it fails.
    try {
      const todayIST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })).toDateString();
      const memIST    = _latestMarketData?.lastUpdated
        ? new Date(new Date(_latestMarketData.lastUpdated).toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })).toDateString()
        : null;
      let existing;
      if (_latestMarketData && _latestMarketData.indices && memIST === todayIST) {
        existing = { ..._latestMarketData };
        delete existing.optionLTPs; delete existing.expiry;
      } else {
        const r = await ft(`https://raw.githubusercontent.com/${GH_REPO}/main/market.json?t=${Date.now()}`, {}, 5000);
        existing = await r.json();
      }
      existing.marketOpen = false;
      existing.lastUpdated = new Date().toISOString();
      // Closing snapshot — Kotak session is still alive at 3:35 PM; LTP at this moment = close price.
      // change ≥ 0 → advancing, change < 0 → declining (flat counts as advance per product rule).
      _kotakMoversCacheTs = 0; // force fresh fetch, not cached intraday snapshot
      const closingMovers = await fetchKotakNifty50LTPs().catch(() => null);
      if (closingMovers?.gainers?.length > 0 || closingMovers?.breadth) {
        existing.gainers = closingMovers.gainers || [];
        existing.losers  = closingMovers.losers  || [];
        if (closingMovers.breadth) {
          existing.breadth = { nifty50: closingMovers.breadth };
          console.log(`[close] Kotak breadth: ${closingMovers.breadth.advancing}↑ ${closingMovers.breadth.declining}↓ (${closingMovers.count} stocks)`);
        }
      }
      await pushMarketToGitHub(existing, true); // force=true — once-daily closing commit must not be silently rate-limited away
    } catch {}
    await tgAlert('🔴 <b>Market scraper auto-stopped</b> (3:55 PM IST). market.json marked closed.').catch(()=>{});
    return;
  }
  // Warn 30 min before Kotak session expires so TOTP can be re-done without a CMP gap
  const _sessAge = Date.now() - (session.lastLogin || 0);
  if (session.token && !_sessionExpiryWarned && _sessAge > SESSION_MAX_AGE_MS - 30 * 60 * 1000 && _sessAge < SESSION_MAX_AGE_MS) {
    _sessionExpiryWarned = true;
    tgAlert('⚠️ <b>Kotak session expires in ~30 min.</b> Re-enter TOTP now to avoid a CMP gap.').catch(()=>{});
  }

  try {
    // NSE for NIFTY + BANKNIFTY; BSE India public API for SENSEX. Movers no longer come from
    // NSE at all (checkpoint nifty50_kotak_only, 2026-11-14) — Kotak supplies gainers/losers.
    const [nseData, sensex] = await Promise.all([fetchNSEAllIndices(), fetchSensexBSE()]);
    // Refresh active contracts from Supabase every 5 min (feeds the 5s Kotak LTP interval)
    refreshActiveContracts().catch(e => console.error('[contracts] bg refresh error:', e.message));
    // NSE option chain — always fetch as baseline; Kotak 5s interval overrides per-contract if scrip master works
    await Promise.all([
      fetchNSEOptionChainFallback('NIFTY').catch(()=>{}),
      fetchNSEOptionChainFallback('BANKNIFTY').catch(()=>{})
    ]);
    // Kotak session active → Kotak primary for index prices, NSE/BSE fallback
    // Kotak session not active → NSE public website / BSE India public API only
    // checkpoint no_yahoo_source (2026-10-28) — Yahoo removed as a fallback entirely, per
    // Tushar's decision: it returned a correct live SENSEX price but a wrong previous-close
    // reference, producing a badly wrong "change" value (BUG, 2026-10-28). If Kotak and
    // NSE/BSE both fail, the index simply stays null here — the existing `|| existing.indices?.X`
    // fallback a few lines below then serves the last-known-good value, never a 3rd-party guess.
    let nifty, banknifty, sensexFinal;
    // Tracks which source actually resolved each index this cycle — internal/backend only,
    // never surfaced on the PWA (checkpoint realtime_price_sourcing, 2026-10-15). Stays null
    // only if every attempted source failed this cycle.
    const _idxSrc = { NIFTY: null, BANKNIFTY: null, SENSEX: null };
    if (isSessionValid()) {
      const kotakIdx = await fetchKotakIndicesCombined();
      nifty = kotakIdx?.NIFTY || null; if (nifty) _idxSrc.NIFTY = 'kotak';
      if (!nifty) { nifty = parseNSEIndex(nseData, 'NIFTY'); if (nifty) _idxSrc.NIFTY = 'nse'; }

      banknifty = kotakIdx?.BANKNIFTY || null; if (banknifty) _idxSrc.BANKNIFTY = 'kotak';
      if (!banknifty) { banknifty = parseNSEIndex(nseData, 'BANKNIFTY'); if (banknifty) _idxSrc.BANKNIFTY = 'nse'; }

      sensexFinal = kotakIdx?.SENSEX || null; if (sensexFinal) _idxSrc.SENSEX = 'kotak';
      if (!sensexFinal) { sensexFinal = sensex; if (sensexFinal) _idxSrc.SENSEX = 'bse'; }
    } else {
      nifty = parseNSEIndex(nseData, 'NIFTY'); if (nifty) _idxSrc.NIFTY = 'nse';

      banknifty = parseNSEIndex(nseData, 'BANKNIFTY'); if (banknifty) _idxSrc.BANKNIFTY = 'nse';

      sensexFinal = sensex; if (sensexFinal) _idxSrc.SENSEX = 'bse';
    }
    const n50 = nseData?.data?.find(x => x.indexSymbol === 'NIFTY 50' || x.index === 'NIFTY 50');
    // Kotak-derived breadth (change ≥ 0 = advancing) takes priority over NSE API counts
    const nseBreadth = n50 ? { advancing: parseInt(n50.advances)||0, declining: parseInt(n50.declines)||0, unchanged: parseInt(n50.unchanged)||0 } : null;
    const breadth = _kotakMoversCache?.breadth || nseBreadth;
    const existing = _latestMarketData || { gainers: [], losers: [], breadth: { nifty50: { advancing: 0, declining: 0, unchanged: 0 } } };
    const day = now.getDay(); // 0=Sun, 6=Sat
    const isWeekday = day >= 1 && day <= 5;
    const isMarketOpen = isWeekday && mins >= 9 * 60 + 15 && mins < MARKET_FETCH_PUBLISH_MINS;
    // Only advance _lastRealPriceTs when ≥1 live price was received — so lastUpdated in the
    // served JSON reflects actual data freshness, not just scraper cycle time. This makes the
    // PWA's 5-min ⚠ staleness warning accurate when all three sources are failing.
    const _gotRealPrice = !!(nifty || sensexFinal || banknifty);
    if (_gotRealPrice) _lastRealPriceTs = Date.now();
    const _effectiveLastUpdated = _lastRealPriceTs
      ? new Date(_lastRealPriceTs).toISOString()
      : new Date().toISOString();
    // checkpoint stale_index_per_index_tracking (2026-10-26) — per-index freshness,
    // checked against the LIVE fetch result variables (nifty/sensexFinal/banknifty)
    // BEFORE the `|| existing.indices?.X` fallback a few lines below — Codex-flagged
    // caution: indexSources (line ~2973) is NOT usable for this, since it also carries
    // the previous source label forward on a fallback (`_idxSrc.X || existing.indexSources?.X`)
    // and would never reveal that this cycle's own fetch actually failed.
    // Diagnostic/alerting only — does not change marketData, indices, or anything sent
    // to the PWA; purely informs the Telegram alert below and the /debug field added
    // separately for this checkpoint.
    const _nowTsIdx = Date.now();
    const _idxLive = { NIFTY: !!nifty, SENSEX: !!sensexFinal, BANKNIFTY: !!banknifty };
    for (const _k of ['NIFTY', 'SENSEX', 'BANKNIFTY']) {
      if (_idxLive[_k]) {
        _idxLastGoodTs[_k] = _nowTsIdx;
        _idxStaleAlerted[_k] = false; // recovered — allow a fresh alert if it goes stale again later
      } else if (isMarketOpen && _idxLastGoodTs[_k] && (_nowTsIdx - _idxLastGoodTs[_k] > IDX_STALE_ALERT_MS) && !_idxStaleAlerted[_k]) {
        _idxStaleAlerted[_k] = true; // fire once per stale episode, not every cycle
        const _staleMin = Math.round((_nowTsIdx - _idxLastGoodTs[_k]) / 60000);
        tgAlert(`⚠️ <b>${_k} price stuck</b>\nNo live fetch success for ${_staleMin} min during market hours — still showing a ${_staleMin}-min-old value while other indices may look fresh.`).catch(() => {});
      }
    }
    const marketData = {
      marketOpen:  isMarketOpen,
      lastUpdated: _effectiveLastUpdated,
      dataSource:  isSessionValid() ? 'broker' : 'nse',
      indices: {
        NIFTY:     nifty     || existing.indices?.NIFTY     || { price: 0, change: 0, changePct: 0 },
        SENSEX:    sensexFinal || existing.indices?.SENSEX    || { price: 0, change: 0, changePct: 0 },
        BANKNIFTY: banknifty || existing.indices?.BANKNIFTY || { price: 0, change: 0, changePct: 0 }
      },
      // Internal/backend-only diagnostic — never displayed on the PWA. Not a replacement for
      // `dataSource`, which stays as-is; this is per-index detail for ops visibility only.
      indexSources: { NIFTY: _idxSrc.NIFTY || existing.indexSources?.NIFTY || null, BANKNIFTY: _idxSrc.BANKNIFTY || existing.indexSources?.BANKNIFTY || null, SENSEX: _idxSrc.SENSEX || existing.indexSources?.SENSEX || null },
      breadth: { nifty50: breadth || existing.breadth?.nifty50 || { advancing: 0, declining: 0, unchanged: 0 } },
      // checkpoint gainers_losers_atomic (2026-11-15) — gainers and losers must always come from
      // the SAME computation, never mixed. Picking them independently (old code) let a genuinely
      // empty losers array (e.g. every stock flat, nothing declined) fall through to a stale
      // existing.losers while gainers used the fresh Kotak result — the same stock could then
      // appear in both arrays with two different change values. _kotakMoversCache is non-null
      // only once Kotak has ever succeeded; that presence is the pairing signal, not each
      // array's own length.
      gainers: _kotakMoversCache ? (_kotakMoversCache.gainers || []) : (existing.gainers || []),
      losers:  _kotakMoversCache ? (_kotakMoversCache.losers  || []) : (existing.losers  || [])
    };
    // checkpoint show_last_close_until_open (2026-11-15) — a forced fetch outside real market
    // hours (/market-force, or /market_on's "one-time test fetch" path) must never overwrite
    // what members see with a degenerate snapshot (every price flat, since there's no new
    // session to compare against — exactly what caused today's Wipro/mixed-data confusion).
    // Tushar's decision: the live display keeps showing the last real session's data until the
    // market genuinely opens again. A normal scheduled call can only reach this point when
    // isMarketDataFetchHours() is already true (checked at the top of this function), so isMarketOpen
    // being false here only happens via an explicit forced call — safe to key off it alone.
    if (!isMarketOpen) {
      console.log('[market-force] outside market hours — fetched for verification only, NOT published to /market (last real session data is unchanged)');
      return marketData;
    }
    // optionLTPs is served live from memory but NOT pushed to GitHub (too dynamic, too large)
    const _highsSnap = Object.fromEntries(Object.entries(_optionHighs).map(([k,v]) => [k, v.high]));
    // checkpoint session_low_server_wiring (2026-10-22) — mirrors _highsSnap exactly, including
    // the same (pre-existing, already-true-for-highs) omission of a postId map at this specific
    // rebuild site; the next real LTP tick re-populates it, same as it already does for highs.
    const _lowsSnap = Object.fromEntries(Object.entries(_optionLows).map(([k,v]) => [k, v.low]));
    _latestMarketData = { ...marketData, optionLTPs: { ..._optionChain }, optionHighs: _highsSnap, optionLows: _lowsSnap, expiry: _expiryDates };
    if (_gotRealPrice) saveMarketSnapshotLocal(marketData); // only real prices reach the local copy (market_json_stale)
    await pushMarketToGitHub(marketData);
    console.log(`Market pushed — NIFTY:${nifty?.price} SENSEX:${sensexFinal?.price} BANKNIFTY:${banknifty?.price}${_gotRealPrice ? '' : ' [STALE — all sources failed, using cached values]'}`);
    return marketData;
  } catch (e) { console.error('runMarketScraper error:', e.message); }
}

function startMarketScraper() {
  if (marketScraperInterval) return false;
  marketScraperInterval = setInterval(runMarketScraper, 15_000);
  runMarketScraper();
  startKotakLtpInterval(); // start 5s Kotak option LTP fetch (uses _activeContracts)
  // Stamp first-start date — used to distinguish normal 9:15 open from mid-session crash
  const todayIST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })).toDateString();
  if (_scraperRanTodayIST !== todayIST) _scraperRanTodayIST = todayIST;
  return true;
}

function stopMarketScraper() {
  if (marketScraperInterval) { clearInterval(marketScraperInterval); marketScraperInterval = null; }
  stopKotakLtpInterval();
}

// ── SL MONITOR ────────────────────────────────────────────────────────────────
async function checkSLs() {
  const active = Object.entries(state.trades).filter(([, t]) => !t.pending);
  if (!active.length || !session.token) return;
  if (!kvLock('sl_lock', 50)) return;
  try {
    const instruments = [...new Set(active.map(([, t]) => t.instrument))];
    const spots = {};
    for (const inst of instruments) spots[inst] = await fetchSpot(inst);
    let changed = false;
    const now = Date.now();
    for (const [tid, trade] of active) {
      const spot = spots[trade.instrument];
      if (!spot) continue;
      const slSpot  = parseFloat(trade.sl_spot);
      const sustain = Math.max(1, parseInt(trade.sl_sustain_minutes) || 5) * 60_000;
      const breached = (trade.sl_direction === 'above' && spot >= slSpot) ||
                       (trade.sl_direction === 'below' && spot <= slSpot);
      if (breached && !trade.sl_cancelled) {
        if (!trade.sl_breach_time) {
          trade.sl_breach_time = now; changed = true;
          const cmp = parseFloat(trade.opt_cmp) || parseFloat(trade.entry);
          await tgAlert(`🚨 <b>SL BREACHED!</b>\n<b>${trade.instrument} ${trade.strike} ${trade.option_type}</b>\nSpot: <b>${spot}</b> | SL: <b>${slSpot}</b> (${trade.sl_direction})\nPremium CMP: ₹${cmp}\n⏳ Auto-exit in ${trade.sl_sustain_minutes || 5} min`);
          await tgSend(`🚨 <b>SL ALERT — tap to act:</b>`, { inline_keyboard: [[
            { text: `✅ Exit Now (₹${cmp})`, callback_data: `slconfirm_${tid}_${trade.qty}_${cmp}` },
            { text: '❌ Cancel SL',          callback_data: `slcancel_${tid}` }
          ]]});
        } else if (now - trade.sl_breach_time >= sustain) {
          const cmp = parseFloat(trade.opt_cmp) || parseFloat(trade.entry);
          await tgAlert(`🛑 <b>AUTO-EXIT</b>\n${trade.instrument} ${trade.strike} ${trade.option_type} | Spot: ${spot}`);
          await exitPosition(tid, parseInt(trade.qty), cmp); changed = true;
        }
      } else if (!breached && trade.sl_breach_time) {
        trade.sl_breach_time = null; trade.sl_cancelled = false; changed = true;
        await tgAlert(`✅ <b>SL Recovered</b> — ${trade.instrument} spot: ${spot}\nAuto-SL re-armed.`);
      }
    }
    if (changed) await saveState();
  } finally { kvUnlock('sl_lock'); }
}

// ── PLACE ORDER ───────────────────────────────────────────────────────────────
async function placeOrder(trade) {
  const qty = parseInt(trade.qty);
  if (qty <= 0)                         { await tgSend('❌ Invalid qty.');                                   return null; }
  if (qty > MAX_QTY)                    { await tgSend(`❌ Qty ${qty} exceeds max ${MAX_QTY}`);              return null; }
  if (state.orderCount >= MAX_ORDERS)   { await tgSend(`❌ Daily order limit ${MAX_ORDERS} reached`);        return null; }
  if (state.dailyPnl < -MAX_DAILY_LOSS) { await tgSend(`🚫 Daily loss limit ${fmtINR(MAX_DAILY_LOSS)} hit`); return null; }
  if (trade._placing) { await tgSend('⚠️ Order already in progress.'); return null; }
  trade._placing = true;

  if (trade.mode === 'PAPER' || !session.token) {
    delete trade._placing;
    const oid = `PAPER_${Date.now()}`;
    state.orderCount++;
    await tgSend(fmtTrade(trade, '📝 <b>ORDER SIMULATED</b>', `<b>Order ID:</b> ${oid}\n<i>Paper mode — no real order placed</i>`));
    return oid;
  }

  try {
    if (!isSessionValid()) { delete trade._placing; return null; }
    const lotSize    = LOT_SIZES[trade.instrument] || 25;
    const totalQty   = qty * lotSize;
    const trans      = trade.action.toUpperCase().includes('BUY') ? 'B' : 'S';
    const scripToken = await findScripToken(trade);
    const jData = JSON.stringify({
      am:'NO', dq:'0', es:'nse_fo', ig:'Trade2Spend', mp:'0',
      os:'NEOTRADEAPI', pc:'NRML', pf:'N', pr:String(trade.entry),
      pt:'L', qt:totalQty.toString(), rt:'DAY', tp:'0', ts:scripToken, tt:trans
    });
    const sId = session.hsServerId || session.rid || '';
    const or  = await ftKotak(`${session.baseUrl}/quick/order/rule/ms/place?sId=${sId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Sid': session.sid, 'Auth': session.token, 'neo-fin-key': 'neotradeapi' },
      body: `jData=${encodeURIComponent(jData)}`
    });
    delete trade._placing;
    state.orderCount++;

    if (or.ok) {
      const od = await or.json();
      const liveOid = od.data?.nOrdNo || od.data?.orderId || `LIVE_${Date.now()}`;
      trade.scrip_token = scripToken;
      await tgSend(fmtTrade(trade, '✅ <b>LIVE ORDER PLACED</b>', `<b>Order ID:</b> ${liveOid}\n<b>Exchange qty:</b> ${totalQty} units`));
      setTimeout(async () => {
        try {
          const sr  = await ftKotak(`${session.baseUrl}/quick/order/history`, { headers: neoHeaders(), method: 'GET' }, 5000);
          const sd  = await sr.json();
          const ord = (sd.data || []).find(o => o.nOrdNo === liveOid || o.orderId === liveOid);
          if (ord?.status && !['complete','open','trigger pending'].includes(String(ord.status).toLowerCase()))
            await tgAlert(`⚠️ Order ${liveOid} status: <b>${ord.status}</b> — verify on Kotak app!`);
        } catch {}
      }, 2000);
      return liveOid;
    } else {
      const err = await or.json().catch(() => ({}));
      state.orderCount--;
      if (err.stCode === 100008 || err.errMsg === 'unauthorized') {
        const ipR  = await fetch('https://api.ipify.org?format=json', { signal: AbortSignal.timeout(4000) }).catch(() => null);
        const newIp = ipR ? (await ipR.json()).ip : 'check with: curl ifconfig.me';
        await tgAlert(`🚨 <b>Order Blocked — IP Not Whitelisted</b>\nServer IP: <code>${newIp}</code>\nAdd this to Kotak Neo API IP whitelist.`);
      } else {
        await tgSend(`❌ <b>Broker rejected order</b>\n${err.message || err.errMsg || JSON.stringify(err).slice(0,200)}`);
      }
      return null;
    }
  } catch (e) {
    delete trade._placing;
    await tgSend(`❌ <b>Order error:</b> ${e.message}\n<i>Verify no order was placed on Kotak app!</i>`);
    return null;
  }
}

// ── EXIT POSITION ─────────────────────────────────────────────────────────────
async function exitPosition(tid, qtyExit, priceExit) {
  const trade = state.trades[tid];
  if (!trade) { await tgSend('❌ Trade not found.'); return; }
  if (qtyExit <= 0) { await tgSend('❌ Invalid qty.'); return; }
  const remaining = parseInt(trade.qty);
  if (qtyExit > remaining) { await tgSend(`❌ Cannot exit ${qtyExit} — only ${remaining} remaining.`); return; }

  const lotSize  = LOT_SIZES[trade.instrument] || 65;
  const isBuy    = trade.action.toUpperCase().includes('BUY');
  const pnlPaise = (isBuy
    ? Math.round(priceExit * 100) - Math.round(parseFloat(trade.entry) * 100)
    : Math.round(parseFloat(trade.entry) * 100) - Math.round(priceExit * 100)
  ) * qtyExit * lotSize;
  const pnl     = pnlPaise / 100;
  state.dailyPnl = Math.round((state.dailyPnl + pnl) * 100) / 100;

  if (!trade.exit_history) trade.exit_history = [];
  trade.exit_history.push({ qty: qtyExit, price: priceExit, time: istTime() });

  if (qtyExit >= remaining) {
    const icon = trade.sl_breach_time ? '🛑' : '✅';
    const msg  = fmtTrade(trade, `${icon} <b>POSITION EXITED</b>`,
      `<b>Exit:</b> ${qtyExit} lots @ ₹${priceExit}\n` +
      `<b>P&amp;L:</b> ${pnlSign(pnl)}${fmtINR(pnl)}\n` +
      `<b>Daily P&amp;L:</b> ${pnlSign(state.dailyPnl)}${fmtINR(state.dailyPnl)}\n` +
      `<i>${istTime()}</i>`);
    if (trade.active_msg_id) await tgEdit(trade.active_msg_id, msg, { inline_keyboard: [] });
    else await tgSend(msg);
    delete state.trades[tid];
  } else {
    state.trades[tid].qty = remaining - qtyExit;
    await tgSend(fmtTrade(state.trades[tid], '📤 <b>PARTIAL EXIT</b>',
      `Exited: ${qtyExit} lots @ ₹${priceExit}\nP&amp;L: ${pnlSign(pnl)}${fmtINR(pnl)}\nRemaining: ${state.trades[tid].qty} lots`),
      tradeKeyboard(tid));
  }
  await saveState();
}

// ── KILL SWITCH ───────────────────────────────────────────────────────────────
async function killSwitch() {
  await tgSend('🔴 <b>KILL SWITCH ACTIVATED</b>\nClosing all bot-tracked positions...');
  let count = 0; const log = [];
  for (const [tid, trade] of Object.entries(state.trades)) {
    if (trade.pending) { delete state.trades[tid]; continue; }
    const cmp = parseFloat(trade.opt_cmp) || parseFloat(trade.entry);
    await exitPosition(tid, parseInt(trade.qty), cmp);
    log.push(`${trade.instrument} ${trade.strike} ${trade.option_type} — ₹${cmp}`);
    count++;
  }
  state.trades = {}; state.pendingAction = null;
  await saveState();
  await tgSend(
    `🔴 <b>KILL SWITCH COMPLETE</b>\nExited: ${count} position(s)\n` +
    (log.length ? `\n${log.map(l=>`• ${l}`).join('\n')}\n` : '\nNo active bot trades.\n') +
    `\n⚠️ Long-term holdings untouched. Verify on Kotak app.`
  );
}

// ── STATUS ────────────────────────────────────────────────────────────────────
async function sendStatus() {
  const active = Object.entries(state.trades).filter(([, t]) => !t.pending);
  const mode   = state.paperMode ? '📝 Paper' : '🔴 Live';
  const age    = session.lastLogin ? `${Math.round((Date.now()-session.lastLogin)/60000)}m ago` : 'N/A';
  const login  = session.token ? `✅ ${age}` : '❌ Not logged in';
  if (!active.length) {
    await tgSend(`📊 <b>No open positions</b>\n<b>Daily P&amp;L:</b> ${pnlSign(state.dailyPnl)}${fmtINR(state.dailyPnl)}\n<b>Orders today:</b> ${state.orderCount}\n<b>Mode:</b> ${mode} | <b>Login:</b> ${login}`);
    return;
  }
  let msg = `📊 <b>OPEN POSITIONS</b>\n━━━━━━━━━━━━━━━━━━\n`;
  const rows = []; let i = 1;
  for (const [tid, t] of active) {
    msg += `\n${i}️⃣ <b>${t.action} ${t.instrument} ${t.strike} ${t.option_type}</b>${t.sl_breach_time?' 🚨':''}\n` +
           `Entry ₹${t.entry} | Qty ${t.qty} lots | SL: ${t.sl_spot} (${t.sl_direction})\n`;
    rows.push([{ text: `${i}️⃣ Manage`, callback_data: `manage_${tid}` }]); i++;
  }
  msg += `\n<b>Daily P&amp;L:</b> ${pnlSign(state.dailyPnl)}${fmtINR(state.dailyPnl)}\n<b>Mode:</b> ${mode} | <b>Login:</b> ${login}`;
  rows.push([{ text: '🔄 Refresh', callback_data: 'status_all' }, { text: '🚨 EXIT ALL', callback_data: 'exit_all' }]);
  await tgSend(msg, { inline_keyboard: rows });
}

// ── PROCESS TRADE PAYLOAD ─────────────────────────────────────────────────────
async function processTrade(text) {
  try {
    const idx = text.indexOf('PAYLOAD:');
    if (idx === -1) return;
    let trade;
    try { trade = JSON.parse(text.slice(idx + 8)); }
    catch { await tgSend('❌ <b>Malformed PAYLOAD</b> — invalid JSON.'); return; }
    if (trade.source !== 'Trade2SpendPWA') return;
    const err = validatePayload(trade);
    if (err) { await tgSend(`❌ <b>Invalid payload:</b> ${err}`); return; }
    trade.option_type  = trade.option_type.toUpperCase();
    trade.sl_direction = trade.sl_direction.toLowerCase();
    for (const [, t] of Object.entries(state.trades)) {
      if (t.instrument === trade.instrument && t.strike === trade.strike && t.option_type === trade.option_type) {
        await tgSend(`⚠️ ${trade.instrument} ${trade.strike} ${trade.option_type} already ${t.pending?'pending':'active'}. Exit first.`);
        return;
      }
    }
    const tid = String(Date.now());
    trade.mode = state.paperMode ? 'PAPER' : 'LIVE'; trade.pending = true;
    state.trades[tid] = trade;
    const mid = await tgSend(
      fmtTrade(trade, `⚡ <b>CONFIRM ORDER ${trade.mode === 'PAPER'?'📝 PAPER':'🔴 LIVE'}</b>`,
        `<b>Expiry resolved:</b> ${resolveExpiry(trade.expiry, trade.instrument)}\n` +
        `<b>Sustain:</b> ${trade.sl_sustain_minutes || 5} min\n<i>Tap Confirm to place</i>`),
      { inline_keyboard: [[
        { text: '✅ Confirm & Place', callback_data: `confirm_${tid}` },
        { text: '❌ Cancel',          callback_data: `reject_${tid}`  }
      ]]}
    );
    state.trades[tid].confirm_msg_id = mid;
    await saveState();
  } catch (e) { await tgSend(`❌ Trade error: ${e.message}`); }
}

// ── CALLBACKS ─────────────────────────────────────────────────────────────────
async function applyBugFix(uuid, cbMsgId) {
  const fix = _pendingBugFixes[uuid];
  if (!fix) { await tgSend('⚠️ Fix expired — re-report the issue.'); return; }
  const ghFileMap = { 'admin.html': 'admin.html', 'index.html': 'index.html', 'server.js': 'server_deploy.js', 'admin_uat.html': 'admin_uat.html', 'uat.html': 'uat.html' };
  const ghFile = ghFileMap[fix.file] || fix.file;
  try {
    const rawUrl = `https://raw.githubusercontent.com/${GH_REPO}/main/${ghFile}?t=${Date.now()}`;
    const r = await ft(rawUrl, {}, 15000);
    const current = await r.text();
    if (!current.includes(fix.find)) {
      await tgSend(`❌ Fix failed — the exact code pattern was not found in <b>${fix.file}</b>.\nMay already be fixed, or Claude's patch was imprecise.`);
      return;
    }
    const updated = current.replace(fix.find, fix.replace);
    const api = `https://api.github.com/repos/${GH_REPO}/contents/${ghFile}`;
    const hdrs = { 'Authorization': `token ${GH_TOKEN}`, 'Accept': 'application/vnd.github.v3+json', 'Content-Type': 'application/json' };
    const shaR = await ft(api, { headers: hdrs }, 8000);
    const sha = (await shaR.json()).sha || '';
    const encoded = Buffer.from(updated).toString('base64');
    const pushR = await ft(api, { method: 'PUT', headers: hdrs, body: JSON.stringify({ message: `auto-fix: ${(fix.summary || 'bug report').slice(0, 60)}`, content: encoded, sha, branch: 'main' }) }, 15000);
    if (!pushR.ok) throw new Error(`GitHub push HTTP ${pushR.status}`);
    delete _pendingBugFixes[uuid];
    if (fix.file === 'server.js') {
      await tgSend(`✅ <b>Fix applied to server.js</b>\n\n${fix.summary || ''}\n\nVM restarting in 5s...`);
      setTimeout(() => ft(`https://api.trade2spend.com/http-update`, { method: 'GET', headers: { 'x-t2s-secret': process.env.EXECUTE_SECRET || '' } }, 10000).catch(() => {}), 5000);
    } else {
      await tgSend(`✅ <b>Fix applied to ${fix.file}</b>\n\n${fix.summary || ''}\n\n<i>Live at app.trade2spend.com in ~60s (GitHub Pages)</i>`);
    }
  } catch(e) {
    await tgSend(`❌ Auto-fix error: ${e.message}`);
  }
}

async function handleCallback(cb) {
  const cbId = cb.id, action = cb.data, msgId = cb.message.message_id;

  if (_TELEGRAM_INBOUND_LOCKED && !(
    action.startsWith('admin_pin_reset_ask_') ||
    action.startsWith('admin_pin_reset_confirm_') ||
    action === 'admin_pin_reset_cancel' ||
    action === 'admin_pin_ignore' ||
    action === 'confirm_kill'
  )) { await tgAnswer(cbId, ''); return; }

  if (action.startsWith('confirm_') && !action.startsWith('confirm_exit') && action !== 'confirm_live' && action !== 'confirm_kill') {
    const tid = action.slice(8), trade = state.trades[tid];
    if (!trade?.pending) { await tgAnswer(cbId, 'Expired'); return; }
    await tgAnswer(cbId, 'Placing...');
    if (trade.confirm_msg_id) await tgEdit(trade.confirm_msg_id, fmtTrade(trade, '⏳ <b>PLACING ORDER...</b>'), { inline_keyboard: [] });
    delete trade.pending; delete trade.confirm_msg_id; trade.exit_history = [];
    const oid = await placeOrder(trade);
    if (oid) {
      trade.order_id = oid; trade.placed_at = istTime();
      const mid = await tgSend(fmtTrade(trade, '✅ <b>TRADE ACTIVE</b>', `<b>Order ID:</b> ${oid}\n<b>Time:</b> ${trade.placed_at}`), tradeKeyboard(tid));
      if (mid) trade.active_msg_id = mid;
    } else { delete state.trades[tid]; }
    await saveState(); return;
  }
  if (action.startsWith('reject_')) {
    delete state.trades[action.slice(7)];
    await tgAnswer(cbId, 'Cancelled'); await tgEdit(msgId, '❌ Order cancelled.', { inline_keyboard: [] });
    await saveState(); return;
  }
  if (action.startsWith('exit_') && action !== 'exit_all') {
    const tid = action.slice(5), trade = state.trades[tid];
    if (!trade) { await tgAnswer(cbId, 'Trade not found'); return; }
    const qty = parseInt(trade.qty), half = Math.max(1, Math.floor(qty/2));
    await tgAnswer(cbId, '');
    const rows = qty > 1
      ? [[{ text: `All ${qty} lots`, callback_data: `exitqty_${tid}_${qty}` }, { text: `Half ${half} lots`, callback_data: `exitqty_${tid}_${half}` }]]
      : [[{ text: `Exit ${qty} lot`, callback_data: `exitqty_${tid}_${qty}` }]];
    rows.push([{ text: '✏️ Custom qty', callback_data: `exitqty_${tid}_custom` }, { text: '⬅️ Back', callback_data: `manage_${tid}` }]);
    await tgSend(`📤 <b>Exit ${trade.instrument} ${trade.strike} ${trade.option_type}</b>\nRemaining: ${qty} lots\n\nSelect qty:`, { inline_keyboard: rows }); return;
  }
  if (action.startsWith('exitqty_')) {
    const [, tid, qtyStr] = action.split('_'), trade = state.trades[tid];
    if (!trade) { await tgAnswer(cbId, 'Trade not found'); return; }
    await tgAnswer(cbId, '');
    if (qtyStr === 'custom') {
      state.pendingAction = { action: 'exit_qty', tid };
      await tgSend(`Enter qty to exit:\n<b>Remaining:</b> ${trade.qty} lots`); await saveState();
    } else {
      const qtyExit = parseInt(qtyStr), cmp = parseFloat(trade.opt_cmp) || parseFloat(trade.entry);
      state.pendingAction = { action: 'exit_price', tid, qty: qtyExit };
      await tgSend(`📤 Exiting <b>${qtyExit} lots</b>\nCMP: ₹${cmp}\n\nSelect exit price:`, { inline_keyboard: [
        [{ text: `Market (₹${cmp})`, callback_data: `exitprice_${tid}_${qtyExit}_${Math.round(cmp)}` }, { text: '✏️ Custom', callback_data: `exitprice_${tid}_${qtyExit}_custom` }],
        [{ text: '⬅️ Back', callback_data: `exit_${tid}` }]
      ]});
      await saveState();
    }
    return;
  }
  if (action.startsWith('exitprice_')) {
    const parts = action.split('_'), tid = parts[1], qtyExit = parseInt(parts[2]), priceStr = parts[3];
    if (priceStr === 'custom') {
      state.pendingAction = { action: 'exit_price', tid, qty: qtyExit };
      await tgAnswer(cbId, ''); await tgSend(`Enter exit price for <b>${qtyExit} lots</b>:`); await saveState();
    } else { await tgAnswer(cbId, 'Placing exit...'); await exitPosition(tid, qtyExit, parseFloat(priceStr)); }
    return;
  }
  if (action === 'exit_all') {
    await tgAnswer(cbId, '');
    const count = Object.values(state.trades).filter(t=>!t.pending).length;
    await tgSend(`⚠️ <b>EXIT ALL ${count} positions?</b>`, { inline_keyboard: [[
      { text: '✅ Yes Exit All', callback_data: 'confirm_exit_all' }, { text: '❌ Cancel', callback_data: 'status_all' }
    ]]}); return;
  }
  if (action === 'confirm_exit_all') {
    await tgAnswer(cbId, 'Exiting all...');
    for (const [tid, t] of Object.entries(state.trades))
      if (!t.pending) await exitPosition(tid, parseInt(t.qty), parseFloat(t.opt_cmp)||parseFloat(t.entry));
    return;
  }
  if (action.startsWith('slconfirm_')) {
    const parts = action.split('_');
    await tgAnswer(cbId, 'Exiting...'); await tgEdit(msgId, '🛑 <b>SL EXIT PLACED</b>', { inline_keyboard: [] });
    await exitPosition(parts[1], parseInt(parts[2]), parseFloat(parts[3])); return;
  }
  if (action.startsWith('slcancel_')) {
    const tid = action.slice(9), trade = state.trades[tid];
    if (!trade) { await tgAnswer(cbId, 'Not found'); return; }
    trade.sl_cancelled = true; trade.sl_breach_time = null;
    await tgAnswer(cbId, 'Auto-SL paused');
    await tgEdit(msgId, '⏸️ <b>Auto-SL paused</b> — re-arms if spot recovers', { inline_keyboard: [] });
    await saveState(); return;
  }
  if (action.startsWith('slorder_')) {
    const tid = action.slice(8), trade = state.trades[tid];
    if (!trade) { await tgAnswer(cbId, 'Not found'); return; }
    await tgAnswer(cbId, '');
    if (trade.sl_orders?.length > 0) {
      const used = trade.sl_orders.reduce((s,o)=>s+o.qty,0);
      let msg = `🛑 <b>Active SL Orders</b>\n━━━━━━━━━━━━━━━━━━\n`;
      trade.sl_orders.forEach((o,i) => { msg += `${i+1}. Qty: ${o.qty} | Trigger: ₹${o.trigger} | Limit: ₹${o.limit}\n`; });
      msg += `SL allocated: ${used} / ${trade.qty} lots`;
      const rows = trade.sl_orders.map((o,i) => [
        { text: `✏️ Edit ${i+1}`, callback_data: `editsl_${tid}_${i}` },
        { text: `❌ Cancel ${i+1}`, callback_data: `cancelsl_${tid}_${i}` }
      ]);
      if (parseInt(trade.qty) - used > 0) rows.push([{ text: '➕ Add SL', callback_data: `addsl_${tid}` }]);
      rows.push([{ text: '⬅️ Back', callback_data: `manage_${tid}` }]);
      await tgSend(msg, { inline_keyboard: rows });
    } else {
      state.pendingAction = { action: 'sl_qty', tid };
      await tgSend(`🛑 <b>New SL Order</b>\n${trade.instrument} ${trade.strike} ${trade.option_type}\nQty: ${trade.qty} lots\n\nEnter qty:`);
      await saveState();
    }
    return;
  }
  if (action.startsWith('addsl_')) {
    const tid = action.slice(6); state.pendingAction = { action: 'sl_qty', tid };
    await tgAnswer(cbId, ''); await tgSend(`Enter qty for new SL order (/cancel to abort):`); await saveState(); return;
  }
  if (action.startsWith('editsl_')) {
    const [, tid, idx] = action.split('_'), trade = state.trades[tid];
    if (!trade?.sl_orders?.[idx]) { await tgAnswer(cbId, 'Not found'); return; }
    state.pendingAction = { action: 'sl_qty', tid, editIdx: parseInt(idx) };
    await tgAnswer(cbId, ''); await tgSend(`Edit SL ${parseInt(idx)+1}: enter new qty:`); await saveState(); return;
  }
  if (action.startsWith('cancelsl_')) {
    const [, tid, idx] = action.split('_'), trade = state.trades[tid];
    if (!trade?.sl_orders?.[parseInt(idx)]) { await tgAnswer(cbId, 'Not found'); return; }
    trade.sl_orders.splice(parseInt(idx), 1);
    await tgAnswer(cbId, 'Cancelled'); await tgEdit(msgId, `✅ SL Order ${parseInt(idx)+1} cancelled.`, { inline_keyboard: [] });
    await saveState(); return;
  }
  if (action.startsWith('settgt_')) {
    const tid = action.slice(7);
    if (!state.trades[tid]) { await tgAnswer(cbId, 'Not found'); return; }
    state.pendingAction = { action: 'set_target', tid }; await tgAnswer(cbId, '');
    await tgSend(`🎯 Enter target premium price:\n<b>Entry:</b> ₹${state.trades[tid].entry}`); await saveState(); return;
  }
  if (action.startsWith('manage_')) {
    const tid = action.slice(7);
    if (!state.trades[tid]) { await tgAnswer(cbId, 'Not found'); return; }
    await tgAnswer(cbId, ''); await tgSend(fmtTrade(state.trades[tid], '📊 <b>MANAGING POSITION</b>'), tradeKeyboard(tid)); return;
  }
  // checkpoint phase1_requests_members (2026-12-06, owner-decided) — the old
  // unlock_member_/ignore_unlock_/msg_member_ Telegram callbacks (and the /request-unlock
  // route that sent them) are retired here. Telegram is outbound-only now; member unlock
  // happens exclusively via the in-app "PIN Resets & Unlocks" queue. /unlock_admin (the
  // owner's own admin-PIN unlock command) and every other callback in this dispatcher are
  // untouched — confirmed distinct, no shared code with the 3 branches removed above.

  // ── ADMIN PIN RESET FLOW ─────────────────────────────────────────────────────
  // checkpoint admin_pin_multi_identity (2026-10-21) — both callbacks now carry
  // the specific adminId they apply to (3 independent identities, not 1), same
  // prefix-parse convention as unlock_member_<id> above.
  if (action.startsWith('admin_pin_reset_ask_')) {
    const askAdminId = action.slice('admin_pin_reset_ask_'.length);
    await tgAnswer(cbId, '');
    await tgEdit(msgId,
      `🔐 <b>Confirm PIN Reset</b>\n━━━━━━━━━━━━━━━━━━\n` +
      `This will clear the existing PIN for this admin only.\n` +
      `After confirming, open admin.html on that device — it will land on Setup to create a new PIN.\n\n` +
      `⚠️ <b>Only confirm if this was you.</b>`,
      { inline_keyboard: [[
        { text: '✅ Yes, Reset PIN', callback_data: `admin_pin_reset_confirm_${askAdminId}` },
        { text: '❌ Cancel',         callback_data: 'admin_pin_reset_cancel'  }
      ]]}
    );
    return;
  }
  if (action.startsWith('admin_pin_reset_confirm_')) {
    const confirmAdminId = action.slice('admin_pin_reset_confirm_'.length);
    await tgAnswer(cbId, 'Resetting PIN...');
    try {
      // checkpoint admin_pin_server — nulls admin_pin_hash + wipes all session
      // tokens for this one admin. Checked, not fire-and-forget: a DB failure
      // here must not be reported as "done" when the stored PIN hash is
      // actually unchanged (checkpoint admin_pin_server/post r1 finding).
      // _adminPinFullReset itself now also clears the per-admin lock row and
      // device-slot tokens (not the slot rows themselves) — see its definition.
      // checkpoint admin_pin_bugs_abc_fix (2026-10-24, Bug B) — the client-signal row
      // write moved INTO _adminPinFullReset() itself (so /unlock_admin gets it too);
      // removed the duplicate write that used to happen here.
      const resetOk = await _adminPinFullReset(confirmAdminId);
      if (!resetOk) {
        await tgEdit(msgId,
          `⚠️ <b>PIN Reset Failed</b>\n━━━━━━━━━━━━━━━━━━\n` +
          `Could not clear the stored PIN — database write failed.\n` +
          `Try the Reset PIN button again in a moment.\n\n` +
          `<i>${istTime()} IST</i>`,
          { inline_keyboard: [[{ text: '🔓 Retry Reset PIN', callback_data: `admin_pin_reset_ask_${confirmAdminId}` }]] }
        );
        return;
      }
      await tgEdit(msgId,
        `✅ <b>PIN Reset Done</b>\n━━━━━━━━━━━━━━━━━━\n` +
        `Open <b>app.trade2spend.com/admin.html</b>\n` +
        `You will land on Setup tab — set your new PIN there.\n\n` +
        `<i>Done at ${istTime()} IST</i>`,
        { inline_keyboard: [] }
      );
    } catch(e) {
      await tgEdit(msgId, `❌ Reset failed: ${e.message}`, { inline_keyboard: [] });
    }
    return;
  }
  if (action === 'admin_pin_reset_cancel') {
    await tgAnswer(cbId, 'Cancelled');
    await tgEdit(msgId,
      `🚨 <b>Admin PWA — Alert Dismissed</b>\n` +
      `PIN reset cancelled. Lock remains active.\n<i>${istTime()} IST</i>`,
      { inline_keyboard: [] }
    );
    return;
  }
  if (action === 'admin_pin_ignore') {
    await tgAnswer(cbId, 'Dismissed');
    await tgEdit(msgId,
      `⚠️ <b>Admin alert dismissed.</b>\n` +
      `Lock remains active.\n<i>${istTime()} IST</i>`,
      { inline_keyboard: [] }
    );
    return;
  }

  if (action === 'status_all')   { await tgAnswer(cbId, 'Refreshing...'); await sendStatus(); return; }
  if (action === 'confirm_live') { state.paperMode = false; await tgAnswer(cbId, 'LIVE ON'); await tgSend('🔴 <b>LIVE mode ON</b>'); await saveState(); return; }
  if (action === 'stay_paper')   { await tgAnswer(cbId, 'Staying Paper'); return; }
  if (action === 'confirm_kill') { await tgAnswer(cbId, 'Executing...'); await killSwitch(); return; }
  if (action.startsWith('bugfix_apply:')) {
    if (_DISABLE_APPLY_FIX) {
      console.log('disabled route invoked: bugfix_apply');
      await tgAnswer(cbId, 'Apply Fix is currently disabled.');
      await tgEdit(msgId, (cb.message?.text || '') + '\n\n<i>⚠️ Apply Fix is currently disabled (DISABLE_APPLY_FIX is set).</i>', { inline_keyboard: [] });
      return;
    }
    await tgAnswer(cbId, 'Applying fix...');
    await tgEdit(msgId, '⏳ Applying fix — please wait...', { inline_keyboard: [] });
    await applyBugFix(action.slice('bugfix_apply:'.length), msgId);
    return;
  }
  if (action.startsWith('bugfix_skip:')) {
    await tgAnswer(cbId, 'Skipped');
    await tgEdit(msgId, (cb.message.text || '') + '\n\n<i>Fix skipped.</i>', { inline_keyboard: [] });
    delete _pendingBugFixes[action.slice('bugfix_skip:'.length)];
    return;
  }
  await tgAnswer(cbId, '');
}

// ── MESSAGES ──────────────────────────────────────────────────────────────────
async function handleMessage(text) {
  const cmd = text.trim().toLowerCase();

  if (_TELEGRAM_INBOUND_LOCKED && !(
    cmd === '/unlock_admin' || cmd === '/kill' || cmd === '/killswitch'
  )) { return; }

  if (cmd === '/cancel') { state.pendingAction = null; await tgSend('❌ Action cancelled.'); await saveState(); return; }

  if (state.pendingAction) {
    const pa = state.pendingAction;
    if (pa.action === 'exit_qty') {
      const qty = parseInt(text.trim()), trade = state.trades[pa.tid];
      if (!trade || isNaN(qty) || qty <= 0) { await tgSend('❌ Invalid qty.'); return; }
      if (qty > parseInt(trade.qty))         { await tgSend(`❌ Only ${trade.qty} lots remaining.`); return; }
      state.pendingAction = { action: 'exit_price', tid: pa.tid, qty };
      const cmp = parseFloat(trade.opt_cmp) || parseFloat(trade.entry);
      await tgSend(`Qty: ${qty} lots | CMP: ₹${cmp}\n\nSelect exit price:`, { inline_keyboard: [[
        { text: `Market (₹${cmp})`, callback_data: `exitprice_${pa.tid}_${qty}_${Math.round(cmp)}` },
        { text: '✏️ Custom',        callback_data: `exitprice_${pa.tid}_${qty}_custom` }
      ]]});
      await saveState(); return;
    }
    if (pa.action === 'exit_price') {
      const price = parseFloat(text.trim());
      if (isNaN(price) || price <= 0) { await tgSend('❌ Invalid price.'); return; }
      state.pendingAction = null; await exitPosition(pa.tid, pa.qty, price); return;
    }
    if (pa.action === 'sl_qty') {
      const qty = parseInt(text.trim()), trade = state.trades[pa.tid];
      if (!trade || isNaN(qty) || qty <= 0) { await tgSend('❌ Invalid qty.'); return; }
      const used    = (trade.sl_orders||[]).reduce((s,o)=>s+o.qty,0);
      const editQty = pa.editIdx !== undefined ? (trade.sl_orders?.[pa.editIdx]?.qty||0) : 0;
      if (qty > parseInt(trade.qty) - used + editQty) { await tgSend(`❌ Max: ${parseInt(trade.qty)-used+editQty} lots.`); return; }
      state.pendingAction = { ...pa, action:'sl_trigger', qty };
      await tgSend(`Qty: ${qty} lots\n\nEnter <b>Trigger Price</b>:`); await saveState(); return;
    }
    if (pa.action === 'sl_trigger') {
      const trigger = parseFloat(text.trim());
      if (isNaN(trigger) || trigger <= 0) { await tgSend('❌ Invalid price.'); return; }
      state.pendingAction = { ...pa, action:'sl_limit', trigger };
      await tgSend(`Trigger: ₹${trigger}\n\nEnter <b>Limit Price</b>:`); await saveState(); return;
    }
    if (pa.action === 'sl_limit') {
      const limit = parseFloat(text.trim());
      if (isNaN(limit) || limit <= 0) { await tgSend('❌ Invalid price.'); return; }
      const trade = state.trades[pa.tid];
      if (!trade.sl_orders) trade.sl_orders = [];
      const slOrder = { qty: pa.qty, trigger: pa.trigger, limit };
      if (pa.editIdx !== undefined) trade.sl_orders[pa.editIdx] = slOrder; else trade.sl_orders.push(slOrder);
      state.pendingAction = null;
      const total = trade.sl_orders.reduce((s,o)=>s+o.qty,0);
      await tgSend(`🛑 <b>SL Saved</b>\n${trade.instrument} ${trade.strike} ${trade.option_type}\nQty: ${pa.qty} | Trigger: ₹${pa.trigger} | Limit: ₹${limit}\nTotal SL: ${total}/${trade.qty} lots`);
      await saveState(); return;
    }
    if (pa.action === 'set_target') {
      const tgt = parseFloat(text.trim());
      if (isNaN(tgt) || tgt <= 0) { await tgSend('❌ Invalid price.'); return; }
      const trade = state.trades[pa.tid]; trade.target = tgt; state.pendingAction = null;
      const lotSz = LOT_SIZES[trade.instrument] || 25;
      const isBuy = trade.action.toUpperCase().includes('BUY');
      const pot   = (isBuy ? tgt - parseFloat(trade.entry) : parseFloat(trade.entry) - tgt) * parseInt(trade.qty) * lotSz;
      await tgSend(`🎯 Target: ₹${tgt}\nPotential P&amp;L: +${fmtINR(pot)}`);
      await saveState(); return;
    }
  }

  if (text.includes('PAYLOAD:')) { await processTrade(text); return; }

  if (cmd === '/debug_spot') {
    const base = session.baseUrl;
    const tok  = session.token;
    if (!base || !tok) {
      await tgSend(`🔬 <b>debug_spot</b>\n<b>loggedIn:</b> ${!!tok}\n<b>baseUrl:</b> ${base || 'NOT SET'}\n\n⚠️ Not logged in — connect via PWA Setup tab.`);
      return;
    }
    await tgSend(`🔬 <b>debug_spot — testing Kotak LTP endpoint</b>\n<b>baseUrl:</b> <code>${base}</code>\n<b>token set:</b> yes (${tok.slice(0,8)}...)`);
    const variants = [
      { label: 'nse_cm|26000 + consumer_key',   exch: 'nse_cm', sym: '26000', hdrs: { 'Authorization': CONSUMER_KEY, 'Content-Type': 'application/json', 'neo-fin-key': 'neotradeapi' } },
      { label: 'nse_cm|26000 + session bearer',  exch: 'nse_cm', sym: '26000', hdrs: { 'Authorization': tok,          'Content-Type': 'application/json', 'neo-fin-key': 'neotradeapi', 'Sid': session.sid, 'Auth': tok } },
      { label: 'nse_cm|Nifty 50 + consumer_key', exch: 'nse_cm', sym: 'Nifty 50', hdrs: { 'Authorization': CONSUMER_KEY, 'Content-Type': 'application/json', 'neo-fin-key': 'neotradeapi' } },
    ];
    for (const v of variants) {
      const url = `${base}/script-details/1.0/quotes/neosymbol/${v.exch}|${v.sym}/ltp`;
      try {
        const r = await ftKotak(url, { method: 'GET', headers: v.hdrs }, 5000);
        const body = await r.text();
        await tgSend(`<b>${v.label}</b>\nStatus: <b>${r.status}</b>\nBody: <code>${body.slice(0,400) || '(empty)'}</code>`);
      } catch(e) {
        await tgSend(`<b>${v.label}</b>\nException: <code>${e.message}</code>`);
      }
    }
    return;
  }

  if (cmd === '/start' || cmd === '/help') {
    await tgSend(
      '🤖 <b>Trade2Spend v5.0</b>\n━━━━━━━━━━━━━━━━━━\n' +
      '<b>Kotak login:</b> Use PWA Setup tab → Connect Kotak\n\n' +
      '<b>📊 PWA Health (use from phone during market hours):</b>\n' +
      '/pwa — Scraper status + active CMPs + session highs\n' +
      '/reset_high — Reset stale session high (e.g. /reset_high NIFTY 24250 PE)\n\n' +
      '<b>Trading:</b>\n' +
      '/status — Open positions\n' +
      '/spot — Live NIFTY/BankNIFTY spot\n' +
      '/pnl — Today\'s P&amp;L\n' +
      '/paper — Paper mode (safe testing)\n' +
      '/live — Live mode (real orders)\n' +
      '/kill — 🔴 Emergency exit ALL positions\n' +
      '/reset — Reset daily counters\n\n' +
      '<b>Market Data:</b>\n' +
      '/market_on — Start live market scraper\n' +
      '/market_off — Stop market scraper\n' +
      '/market_status — Scraper status\n\n' +
      '<b>Admin Recovery:</b>\n' +
      '/unlock_admin — Unlock admin PWA + reset PIN\n\n' +
      '<b>Debug (technical):</b>\n' +
      '/debug_spot — Raw Kotak LTP API response\n' +
      '/debug_ltp — Test option LTP fetch\n' +
      '/debug_cmp — Scrip master + option chain status\n' +
      '/reload_scrip — Force re-download scrip master\n\n' +
      '/cancel — Cancel current action'
    ); return;
  }
  if (cmd === '/status') { await sendStatus(); return; }

  if (cmd === '/debug_cmp') {
    const allKeys = Object.keys(_scripMaster);
    const scripCount = allKeys.length;
    const chainCount = Object.keys(_optionChain).length;
    let msg = `🔬 <b>CMP Debug</b>\n━━━━━━━━━━━━━━━━━━\n`;
    msg += `<b>Kotak session:</b> ${session.token ? '✅ active' : '❌ not logged in'}\n`;
    msg += `<b>Scrip master:</b> ${scripCount} contracts\n`;
    msg += `<b>optionChain entries:</b> ${chainCount}\n`;
    msg += `<b>Active contracts:</b> ${_activeContracts.length}\n`;
    if (_activeContracts.length) {
      msg += `\n<b>Contracts being tracked:</b>\n`;
      for (const c of _activeContracts) {
        const key = `${c.instrument}-${c.strike}-${c.type}-${c.expiry}`;
        const token = _scripMaster[key] || null;
        const ltp = _optionChain[`${c.instrument}-${c.strike}-${c.type}`] || null;
        msg += `• ${c.instrument} ${c.strike} ${c.type} ${c.expiry}\n  token: ${token||'❌ NOT FOUND'} | LTP: ${ltp||'—'}\n`;
      }
    }
    // Search for any 2026 NIFTY keys in scrip master
    const nifty2026 = allKeys.filter(k => k.startsWith('NIFTY-') && k.includes('2026')).slice(0,5);
    msg += `\n<b>Sample NIFTY 2026 keys in scrip:</b>\n`;
    if (nifty2026.length) {
      nifty2026.forEach(k => { msg += `<code>${k}</code>\n`; });
    } else {
      msg += `⚠️ NONE FOUND — scrip master has NO 2026 NIFTY contracts!\n`;
    }
    // Show most recent 3 NIFTY expiry dates
    const niftyExpiries = [...new Set(allKeys.filter(k=>k.startsWith('NIFTY-')).map(k=>k.split('-').slice(3).join('-')))];
    niftyExpiries.sort((a,b) => {
      const M={JAN:0,FEB:1,MAR:2,APR:3,MAY:4,JUN:5,JUL:6,AUG:7,SEP:8,OCT:9,NOV:10,DEC:11};
      const parse = s => { const m=s.match(/(\d+)([A-Z]+)(\d+)/); return m?new Date(+m[3],M[m[2]],+m[1]).getTime():0; };
      return parse(a)-parse(b);
    });
    const recentExpiries = niftyExpiries.slice(-5);
    msg += `\n<b>Most recent NIFTY expiries in scrip:</b>\n${recentExpiries.join(', ')}\n`;
    await tgSend(msg); return;
  }

  if (cmd === '/debug_ltp') {
    if (!session.token || !session.baseUrl) { await tgSend('❌ Not logged in'); return; }
    await tgSend('🔬 <b>LTP fetch debug</b> — testing trading symbol approach...');

    // Test active contracts first; fall back to a hardcoded NIFTY weekly
    const testContracts = _activeContracts.length ? _activeContracts.slice(0,3) : [];
    if (!testContracts.length) {
      // Use current NIFTY weekly as a test case
      const expiry = resolveExpiry('weekly', 'NIFTY');
      testContracts.push({ instrument: 'NIFTY', strike: 24000, type: 'CE', expiry });
      testContracts.push({ instrument: 'NIFTY', strike: 24000, type: 'PE', expiry });
    }

    for (const c of testContracts) {
      const numToken = getOptionToken(c.instrument, c.strike, c.type, c.expiry);
      const tradeSym = buildTradingSymbol(c.instrument, c.strike, c.type, c.expiry);
      await tgSend(`\n<b>${c.instrument} ${c.strike} ${c.type} ${c.expiry}</b>\nNumeric token: ${numToken||'❌ (none)'}\nTrading symbol: <code>${tradeSym||'❌'}</code>`);

      // Test 1: numeric token (if available)
      if (numToken) {
        try {
          const url = `${session.baseUrl || DATA_URL}/script-details/1.0/quotes/neosymbol/${c.instrument==='SENSEX'?'bse_fo':'nse_fo'}|${numToken}/ltp`;
          const r = await ftKotak(url, { headers: { 'Authorization': CONSUMER_KEY, 'Content-Type': 'application/json', 'neo-fin-key': 'neotradeapi' } }, 4000);
          const txt = await r.text();
          await tgSend(`Token lookup (${numToken}): HTTP ${r.status}\n<code>${txt.slice(0,300)}</code>`);
        } catch(e) { await tgSend(`Token lookup error: ${e.message}`); }
      }

      // Test 2: trading symbol (fallback path)
      if (tradeSym) {
        try {
          const url = `${session.baseUrl || DATA_URL}/script-details/1.0/quotes/neosymbol/${c.instrument==='SENSEX'?'bse_fo':'nse_fo'}|${tradeSym}/ltp`;
          const r = await ftKotak(url, { headers: { 'Authorization': CONSUMER_KEY, 'Content-Type': 'application/json', 'neo-fin-key': 'neotradeapi' } }, 4000);
          const txt = await r.text();
          await tgSend(`Symbol lookup (${tradeSym}): HTTP ${r.status}\n<code>${txt.slice(0,300)}</code>`);
        } catch(e) { await tgSend(`Symbol lookup error: ${e.message}`); }
      }
    }
    return;
  }

  if (cmd === '/reload_scrip') {
    _scripMasterTs = 0; _scripMasterAttemptTs = 0;
    await tgSend('🔄 Scrip master reset. Downloading now (Kotak file-paths API + CDN)...');
    await downloadScripMaster();
    const count = Object.keys(_scripMaster).length;
    await tgSend(`Reload done. Scrip master: <b>${count}</b> contracts.`);
    return;
  }

  if (cmd === '/debug_scrip') {
    if (!session.token || !session.baseUrl) { await tgSend('❌ Not logged in'); return; }
    await tgSend(`🔍 <b>Scrip master debug</b>\n1️⃣ gw-napi (Bearer)\n2️⃣ CDN\n3️⃣ file-paths API`);

    // Test 1: gw-napi Dist/master — the Kotak Neo SDK's own scrip master endpoint
    const gwUrl = 'https://gw-napi.kotaksecurities.com/Dist/master/nse_fo.csv';
    try {
      const r = await ftKotak(gwUrl, {
        headers: { 'Authorization': `Bearer ${session.token}`, 'Sid': session.sid, 'Auth': session.auth, 'neo-fin-key': 'neotradeapi' }
      }, 60000);
      const txt = await r.text();
      const lines = txt.split('\n');
      await tgSend(
        `<b>gw-napi status:</b> ${r.status} | ${txt.length} bytes | ${lines.length} lines\n` +
        `<b>Headers:</b> <code>${lines[0]?.slice(0,400)}</code>\n` +
        `<b>Row 1:</b> <code>${lines[1]?.slice(0,300)}</code>\n` +
        `<b>Row 2:</b> <code>${lines[2]?.slice(0,300)}</code>`
      );
    } catch(e) { await tgSend(`gw-napi error: <code>${e.message}</code>`); }

    // Test 2: date-stamped CDN URL
    const d2s = d => `${d.getUTCFullYear()}${String(d.getUTCMonth()+1).padStart(2,'0')}${String(d.getUTCDate()).padStart(2,'0')}`;
    const todayStr = d2s(new Date());
    const cdnUrl = `https://lapi.kotaksecurities.com/wso2-scripmaster/1.0/prod/prod/v1/${todayStr}/nfo/transformed/scrip_master.csv`;
    try {
      const r = await ftKotak(cdnUrl, {}, 30000);
      const txt = await r.text();
      const lines = txt.split('\n');
      await tgSend(
        `<b>CDN (${todayStr}) status:</b> ${r.status} | ${txt.length} bytes | ${lines.length} lines\n` +
        `<b>Row 1:</b> <code>${lines[1]?.slice(0,300)}</code>`
      );
    } catch(e) { await tgSend(`CDN error: <code>${e.message}</code>`); }

    // Test 3: file-paths API (original approach, confirmed stale)
    await tgSend('🔍 Fetching file-paths API from Kotak...');
    try {
      const r1 = await ftKotak(`${session.baseUrl}/script-details/1.0/masterscrip/file-paths`, {
        headers: { 'Authorization': CONSUMER_KEY, 'Content-Type': 'application/json', 'neo-fin-key': 'neotradeapi' }
      }, 10000);
      const text1 = await r1.text();
      let msg = `<b>file-paths status:</b> ${r1.status}\n<b>Raw response:</b>\n<code>${text1.slice(0,600)}</code>`;
      await tgSend(msg);
      try {
        const d1 = JSON.parse(text1);
        const paths = d1?.data?.filesPaths || [];
        await tgSend(`<b>Paths array (${paths.length} items):</b>\n${JSON.stringify(paths).slice(0,800)}`);
        const nfoCsvUrl = paths.find(p => typeof p === 'string' && p.toLowerCase().includes('nse_fo'));
        if (!nfoCsvUrl) { await tgSend('❌ No nse_fo URL found in paths'); return; }
        await tgSend(`✅ nse_fo URL: <code>${nfoCsvUrl}</code>\nDownloading first 2KB...`);
        const r2 = await ftKotak(nfoCsvUrl, {}, 15000);
        const csvSample = (await r2.text()).slice(0, 1500);
        await tgSend(`<b>CSV sample (first rows):</b>\n<code>${csvSample}</code>`);
      } catch(e) { await tgSend(`Parse error: ${e.message}`); }
    } catch(e) { await tgSend(`Error: ${e.message}`); }
    return;
  }

  // /pwa — clean PWA health snapshot: scraper status, active contracts, LTPs, session highs
  if (cmd === '/pwa') {
    const tz = { timeZone: 'Asia/Kolkata' };
    const nowIST = new Date(new Date().toLocaleString('en-US', tz));
    const timeStr = nowIST.toLocaleTimeString('en-IN', { ...tz, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const scraperOn = !!marketScraperInterval;
    const kotak = session.token ? `✅ LIVE (login ${session.lastLogin ? Math.round((Date.now()-session.lastLogin)/60000)+'m ago' : 'N/A'})` : '❌ Not logged in';
    let msg = `📊 <b>PWA Health</b> — ${timeStr} IST\n━━━━━━━━━━━━━━━━━━\n`;
    msg += `${scraperOn ? '🟢' : '🔴'} <b>Scraper:</b> ${scraperOn ? 'RUNNING' : 'STOPPED'}\n`;
    msg += `⚡ <b>Kotak:</b> ${kotak}\n`;
    if (!_activeContracts.length) {
      msg += `\n📡 <b>No active contracts tracked.</b>\nPost a trade alert to start tracking.`;
    } else {
      msg += `\n📡 <b>Tracking ${_activeContracts.length} contract${_activeContracts.length>1?'s':''}:</b>\n`;
      for (const c of _activeContracts) {
        const key = `${c.instrument}-${c.strike}-${c.type}`;
        const ltp  = _optionChain[key];
        const high = _optionHighs[key]?.high || 0;
        const low  = _optionLows[key]?.low;
        const lastTs = _optionChainTs[key];
        const ageS   = lastTs ? Math.round((Date.now()-lastTs)/1000) : null;
        const stale  = ageS != null && ageS > 30;
        msg += `• <b>${c.instrument} ${c.strike} ${c.type}</b> ${stale?'⚠️':''}`;
        msg += `\n  CMP: ${ltp != null ? `₹${ltp}` : '—'} | ${c.action==='SELL'?'Session Low':'Session High'}: ${high>0?`₹${high}`:low!=null?`₹${low}`:'—'}`;
        if (ageS != null) msg += ` | Updated: ${ageS}s ago`;
        msg += `\n`;
      }
    }
    await tgSend(msg); return;
  }

  // /reset_high NIFTY 24250 PE — reset stale session high/low for a contract (phone emergency fix)
  // Accepts both /reset_high (BotFather-registered) and /reset-high (legacy hyphen variant)
  if (cmd.startsWith('/reset_high') || cmd.startsWith('/reset-high')) {
    const parts = text.trim().split(/\s+/);
    const instr  = (parts[1]||'').toUpperCase();
    const strike = parseInt(parts[2]||'');
    const type   = (parts[3]||'').toUpperCase();
    if (!instr || !strike || !['CE','PE'].includes(type)) {
      await tgSend('Usage: /reset-high NIFTY 24250 PE\nor: /reset-high BANKNIFTY 54000 CE');
      return;
    }
    const key    = `${instr}-${strike}-${type}`;
    const postId = _optionHighs[key]?.postId || _activeContracts.find(c=>c.instrument===instr&&c.strike===strike&&c.type===type)?.postId || null;
    _optionHighs[key] = { high: 0, last: 0, postId };
    if (_optionLows[key]) _optionLows[key] = { ..._optionLows[key], low: undefined };
    await saveState();
    await tgSend(`✅ <b>Session high/low reset for ${key}</b>\nHigh: 0 — will rebuild from next CMP tick (~5s)\nUse /pwa to verify.`);
    return;
  }

  if (cmd === '/spot') {
    if (!session.token) { await tgSend('❌ Not logged in — open PWA Setup tab and enter TOTP to connect Kotak.'); return; }
    const [n, b] = await Promise.all([fetchSpot('NIFTY'), fetchSpot('BANKNIFTY')]);
    await tgSend(`📈 <b>Live Spot</b>\nNIFTY: <b>${n||'N/A'}</b>\nBANKNIFTY: <b>${b||'N/A'}</b>`); return;
  }
  // checkpoint admin_pin_multi_identity (2026-10-21) — /unlock_admin has no
  // button-click context to carry an adminId (unlike the Telegram callbacks
  // above), so it can't target "the one that asked." Design choice (flagged
  // for Codex scrutiny in the pre-implementation package, withdrawn as a
  // reasonable interpretation in round 2): find every admin currently locked
  // and reset only those, instead of unconditionally resetting all 3 — keeps
  // this as a working manual escape hatch without undoing per-admin scoping.
  if (cmd === '/unlock_admin') {
    try {
      const lockedRows = await sbFetch('keep_alive_log?source=like.admin_pwa_locked_%25&select=source');
      const lockedIds = (lockedRows || []).map(r => String(r.source).slice('admin_pwa_locked_'.length));
      if (!lockedIds.length) { await tgSend('ℹ️ Nobody is currently locked — nothing to unlock.'); return; }
      let allOk = true;
      for (const id of lockedIds) {
        // checkpoint admin_pin_server — nulls admin_pin_hash + wipes all session
        // tokens for this one admin. Checked, not fire-and-forget (checkpoint
        // admin_pin_server/post r1 finding — a DB failure here must not be
        // reported as "unlocked").
        // checkpoint admin_pin_bugs_abc_fix (2026-10-24) — the client-signal-row
        // write that used to happen here moved into _adminPinFullReset() itself,
        // which now does it for every caller; removed the duplicate.
        const resetOk = await _adminPinFullReset(id);
        if (!resetOk) allOk = false;
      }
      if (!allOk) { await tgSend(`⚠️ Unlock partially failed for ${lockedIds.length === 1 ? 'the locked admin' : 'one or more locked admins'} — could not clear the stored PIN hash. Try /unlock_admin again in a moment.`); return; }
      await tgSend(`✅ <b>${lockedIds.length} admin${lockedIds.length !== 1 ? 's' : ''} unlocked.</b>\nOpen app.trade2spend.com/admin.html on the affected device(s) — it will land on Setup tab to set a new PIN.`);
    } catch(e) { await tgSend('❌ Unlock failed: ' + e.message); }
    return;
  }
  if (cmd === '/market_on') {
    if (!GH_TOKEN) { await tgSend('❌ GH_TOKEN not set in .env — cannot push to GitHub.'); return; }
    const nowIST  = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    const minsIST = nowIST.getHours() * 60 + nowIST.getMinutes();
    const inMarket = minsIST >= 9 * 60 + 15 && minsIST < 15 * 60 + 45;
    if (inMarket) {
      if (startMarketScraper()) {
        await tgSend('📊 <b>Market scraper started</b>\nFetching NIFTY / SENSEX / BANKNIFTY every 15s\nPushing to market.json on GitHub\nAuto-stops at 3:55 PM IST');
      } else {
        await tgSend('⚠️ Market scraper already running. Use /market_off to stop.');
      }
    } else {
      await tgSend('⏰ Outside market hours — running one-time fetch for testing...');
      await runMarketScraper(true);
      await tgSend('✅ Test fetch done. Check Markets tab on PWA.');
    }
    return;
  }
  if (cmd === '/market_off') {
    stopMarketScraper();
    await tgSend('🔴 <b>Market scraper stopped.</b>');
    return;
  }
  if (cmd === '/market_status') {
    const running = marketScraperInterval !== null;
    await tgSend(`📊 <b>Market Scraper</b>\nStatus: ${running ? '🟢 Running' : '🔴 Stopped'}\nGH_TOKEN: ${GH_TOKEN ? '✅ Set' : '❌ Missing'}`);
    return;
  }
  if (cmd === '/pnl') {
    const open = Object.values(state.trades).filter(t=>!t.pending).length;
    await tgSend(`💰 <b>Today</b>\nP&amp;L: ${pnlSign(state.dailyPnl)}${fmtINR(state.dailyPnl)}\nOrders: ${state.orderCount} | Open: ${open}`); return;
  }
  if (cmd === '/paper') { state.paperMode = true; await tgSend('📝 Paper mode ON.'); await saveState(); return; }
  if (cmd === '/live') {
    if (!session.token) { await tgSend('⚠️ Login with TOTP first.'); return; }
    await tgSend('⚠️ <b>Go LIVE?</b> Real orders will be placed!', { inline_keyboard: [[
      { text: '✅ Go LIVE', callback_data: 'confirm_live' }, { text: '❌ Stay Paper', callback_data: 'stay_paper' }
    ]]}); return;
  }
  if (cmd === '/kill' || cmd === '/killswitch') {
    if (!session.token) await tgSend('⚠️ Not logged in — broker exits unavailable.');
    await tgSend('⚠️ <b>KILL SWITCH — Exit ALL positions?</b>', { inline_keyboard: [[
      { text: '🔴 YES — EXIT ALL', callback_data: 'confirm_kill' }, { text: '❌ Cancel', callback_data: 'status_all' }
    ]]}); return;
  }
  if (cmd === '/reset') {
    state.dailyPnl = 0; state.orderCount = 0;
    await tgSend('✅ Daily counters reset.'); await saveState(); return;
  }

  if (cmd === '/update') {
    await tgSend('⏳ Pulling latest server.js from GitHub…');
    try {
      const r = await ft(`https://raw.githubusercontent.com/${GH_REPO}/main/server_deploy.js?t=${Date.now()}`, {}, 15000);
      if (!r.ok) { await tgSend(`❌ GitHub fetch failed: HTTP ${r.status}`); return; }
      const code = await r.text();
      if (!code || code.length < 1000) { await tgSend('❌ Downloaded file looks empty — aborting.'); return; }
      fs.writeFileSync(path.join(__dirname, 'server.js'), code, 'utf8');
      _scripMasterTs = 0; _scripMasterAttemptTs = 0; // force scrip master re-download after restart
      await tgSend('✅ server.js updated. Restarting in 2s…');
      setTimeout(() => process.exit(0), 2000); // PM2 auto-restarts
    } catch(e) {
      await tgSend(`❌ Update failed: ${e.message}`);
    }
    return;
  }
}

// ── EXECUTE TRADE FROM PWA (no Telegram confirm step) ─────────────────────────
async function executeFromPWA(trade) {
  maybeDailyReset();
  const err = validatePayload(trade);
  if (err) return { ok: false, error: err };

  trade.option_type  = trade.option_type.toUpperCase();
  trade.sl_direction = trade.sl_direction.toLowerCase();

  for (const [, t] of Object.entries(state.trades)) {
    if (t.instrument === trade.instrument && t.strike === trade.strike && t.option_type === trade.option_type) {
      return { ok: false, error: `${trade.instrument} ${trade.strike} ${trade.option_type} already ${t.pending ? 'pending' : 'active'}. Exit first.` };
    }
  }

  const tid = String(Date.now());
  trade.mode = state.paperMode ? 'PAPER' : 'LIVE';
  trade.exit_history = [];
  state.trades[tid] = trade;

  const oid = await placeOrder(trade);
  if (!oid) {
    delete state.trades[tid];
    await saveState();
    return { ok: false, error: 'Order placement failed — check bot logs.' };
  }

  trade.order_id  = oid;
  trade.placed_at = istTime();
  await saveState();

  await tgAlert(
    `📲 <b>PWA Direct Order</b>\n` +
    `<b>${trade.action} ${trade.instrument} ${trade.strike} ${trade.option_type}</b>\n` +
    `Entry: ₹${trade.entry} | Qty: ${trade.qty} lots\n` +
    `Order ID: ${oid} | Mode: ${trade.mode}`
  );

  return { ok: true, orderId: oid, tradeId: tid, mode: trade.mode, placed_at: trade.placed_at };
}

// ── HTTP SERVER ───────────────────────────────────────────────────────────────
const server = http.createServer(async (req, res) => {
  const urlPath = req.url.split('?')[0];

  // ── KNOWLEDGE HUB — POST /knowledge-ask ─────────────────────────────────────
  if (req.method === 'OPTIONS' && urlPath === '/knowledge-ask') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' });
    res.end(); return;
  }
  if (req.method === 'POST' && urlPath === '/knowledge-ask') {
    // Rate limit: 30 requests per 10 minutes per IP
    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    if (!_khRate.has(ip)) _khRate.set(ip, { count: 0, reset: now + 10 * 60 * 1000 });
    const r = _khRate.get(ip);
    if (now > r.reset) { r.count = 0; r.reset = now + 10 * 60 * 1000; }
    r.count++;
    if (r.count > 30) {
      res.writeHead(429, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify({ error: 'Too many requests. Please wait a few minutes.' }));
      return;
    }
    if (!GROQ_KEY) {
      res.writeHead(503, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify({ error: 'Knowledge Hub not configured.' }));
      return;
    }
    let body = '';
    req.on('data', c => body += c);
    req.on('end', async () => {
      try {
        const { question, history = [], memberId = '' } = JSON.parse(body || '{}');
        if (!question?.trim()) { res.writeHead(400); res.end(JSON.stringify({ error: 'No question provided.' })); return; }
        // Scope pre-filter — reject non-finance queries before hitting Groq (no quota used)
        if (!khIsFinanceQuery(question)) {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
          res.end(JSON.stringify({ answer: KH_OUT_OF_SCOPE }));
          return;
        }
        // Per-member hourly quota
        if (memberId) {
          const HOUR_MS = 60 * 60 * 1000;
          const tier = await khGetMemberTier(memberId);
          if (tier !== 'admin') {
            const limit = tier === 'paid' ? 10 : 5;
            const ts = Date.now();
            if (!_khMemberRate.has(memberId)) _khMemberRate.set(memberId, { count: 0, windowStart: ts });
            const m = _khMemberRate.get(memberId);
            if (ts - m.windowStart >= HOUR_MS) { m.count = 0; m.windowStart = ts; }
            if (m.count >= limit) {
              const minutesUntilReset = Math.ceil((HOUR_MS - (ts - m.windowStart)) / 60000);
              res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
              res.end(JSON.stringify({ limitReached: true, minutesUntilReset, limit }));
              return;
            }
            m.count++;
          }
        }
        const messages = [
          { role: 'system', content: KNOWLEDGE_PROMPT },
          ...history.slice(-6),
          { role: 'user', content: question.trim() }
        ];
        const apiRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${GROQ_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: 'llama-3.3-70b-versatile', max_tokens: 2048, temperature: 0, messages })
        });
        const d = await apiRes.json();
        const answer = d.choices?.[0]?.message?.content || 'Sorry, could not generate an answer. Please try again.';
        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ answer }));
      } catch(e) {
        res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ error: 'Something went wrong. Please try again.' }));
      }
    });
    return;
  }

  // Chart Analysis — POST /chart-analyse
  if (req.method === 'OPTIONS' && urlPath === '/chart-analyse') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type,x-t2s-secret' });
    res.end(); return;
  }
  if (req.method === 'POST' && urlPath === '/chart-analyse') {
    if (_DISABLE_CHART_ANALYSE) { _send503('/chart-analyse', res); return; }
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,x-t2s-secret');
    const secret = req.headers['x-t2s-secret'];
    if (!_executeSecretValid(secret)) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Unauthorized' })); return;
    }
    if (!ANTHROPIC_KEY) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'ANTHROPIC_KEY not configured on server' })); return;
    }
    let body = '';
    req.on('data', c => body += c);
    req.on('end', async () => {
      try {
        const { imageBase64, mediaType = 'image/jpeg' } = JSON.parse(body || '{}');
        if (!imageBase64) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'imageBase64 required' })); return;
        }
        const apiRes = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-api-key': ANTHROPIC_KEY, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify({
            model: 'claude-sonnet-4-6',
            max_tokens: 2000,
            system: CHART_ANALYSIS_PROMPT,
            messages: [{ role: 'user', content: [
              { type: 'image', source: { type: 'base64', media_type: mediaType, data: imageBase64 } },
              { type: 'text', text: 'Analyse this chart screenshot. Respond in the exact Section 8 format from the strategy document.' }
            ]}]
          })
        });
        const data = await apiRes.json();
        if (!apiRes.ok) throw new Error(data?.error?.message || `Anthropic API error ${apiRes.status}`);
        const analysis = data?.content?.[0]?.text || '';
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, analysis }));
      } catch(e) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: e.message }));
      }
    });
    return;
  }

  // Market holiday override — POST /market-holiday
  if (req.method === 'POST' && urlPath === '/market-holiday') {
    const _mhSecret = req.headers['x-t2s-secret'];
    if (!_executeSecretValid(_mhSecret)) { res.writeHead(401); res.end('{"ok":false}'); return; }
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const { holiday } = JSON.parse(body || '{}');
        _marketHoliday = !!holiday;
        saveHolidayState();
        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ ok: true, holiday: _marketHoliday }));
        console.log(`Market holiday override set to: ${_marketHoliday}`);
      } catch(e) { res.writeHead(400); res.end('{"ok":false}'); }
    });
    return;
  }

  // Live market data — GET /market (used by PWA instead of GitHub CDN)
  if (req.method === 'GET' && urlPath === '/market') {
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-cache, no-store'
    });
    const base = _latestMarketData || { indices: {}, lastUpdated: new Date().toISOString() };
    // Re-compute marketOpen fresh at request time so cached data doesn't serve stale status
    const nowIst = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    const dayNow = nowIst.getDay(), minsNow = nowIst.getHours() * 60 + nowIst.getMinutes();
    const timeOpen = dayNow >= 1 && dayNow <= 5 && minsNow >= 9 * 60 + 15 && minsNow < MARKET_FETCH_PUBLISH_MINS;
    // Merge Kotak lot sizes with hardcoded fallback — Kotak values take priority
    const lotSizes = Object.keys(_kotakLotSizes).length > 0
      ? { ...LOT_SIZES, ..._kotakLotSizes }
      : LOT_SIZES;
    res.end(JSON.stringify({ ...base, marketOpen: !_marketHoliday && timeOpen, lotSizes }));
    return;
  }

  // Posts proxy — GET /posts?member_id=UUID&limit=50
  // Fetches from Supabase server-side, applies redactPostForFreeMember per member tier.
  if (req.method === 'GET' && urlPath === '/posts') {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-cache, no-store');
    const qs       = new URL('https://x' + req.url).searchParams;
    const memberId = qs.get('member_id') || '';
    const limit    = Math.min(parseInt(qs.get('limit') || '50', 10), 100);
    try {
      const tier = memberId ? await khGetMemberTier(memberId) : 'free';
      const r = await fetch(
        `${SB_URL}/rest/v1/posts?is_deleted=eq.false&order=sent_at.desc&limit=${limit}` +
        `&select=id,content,post_type,audience,allow_sharing,is_deleted,parent_id,sent_at,created_at`,
        { headers: { 'apikey': SB_KEY, 'Authorization': `Bearer ${SB_KEY}` } }
      );
      const rows = r.ok ? await r.json() : [];
      const posts = Array.isArray(rows)
        ? rows.map(p => redactPostForFreeMember(p, tier))
        : [];
      res.writeHead(200);
      res.end(JSON.stringify({ ok: true, posts, tier }));
    } catch (e) {
      res.writeHead(500);
      res.end(JSON.stringify({ ok: false, error: e.message }));
    }
    return;
  }

  // HTTP debug endpoint — GET /debug-scrip (header x-t2s-secret: EXECUTE_SECRET)
  // Runs scrip master debug without needing Telegram webhook
  if (req.method === 'GET' && urlPath === '/debug-scrip') {
    if (_DISABLE_DEBUG_SCRIP) { _send503('/debug-scrip', res); return; }
    const _dsKey = req.headers['x-t2s-secret'];
    if (!_executeSecretValid(_dsKey)) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    const out = { ok: true, loggedIn: !!session.token, baseUrl: session.baseUrl || null };
    if (!session.token || !session.baseUrl) {
      out.error = 'Not logged in — send TOTP via PWA Setup tab first';
      res.end(JSON.stringify(out, null, 2));
      return;
    }
    try {
      const r1 = await ftKotak(`${session.baseUrl}/script-details/1.0/masterscrip/file-paths`, {
        headers: { 'Authorization': CONSUMER_KEY, 'Content-Type': 'application/json', 'neo-fin-key': 'neotradeapi' }
      }, 10000);
      const text1 = await r1.text();
      out.filePathsStatus = r1.status;
      let paths = [];
      try {
        const d1 = JSON.parse(text1);
        paths = d1?.data?.filesPaths || [];
        out.pathsCount = paths.length;
        // Show path filenames only (strip auth query params for security)
        out.pathFilenames = paths.map(p => { try { return new URL(p).pathname; } catch { return String(p).slice(0,80); } });
        const nfoCsvUrl = paths.find(p => typeof p === 'string' && p.toLowerCase().includes('nse_fo'));
        out.nfoUrlFound = !!nfoCsvUrl;
        if (nfoCsvUrl) {
          const r2 = await ftKotak(nfoCsvUrl, {}, 30000);
          out.csvStatus = r2.status;
          const csvText = await r2.text();
          const lines = csvText.split('\n');
          out.csvLinesInChunk = lines.length;
          out.csvHeaders = lines[0]?.slice(0, 500);
          out.csvRow1 = lines[1]?.slice(0, 400);
          out.csvRow2 = lines[2]?.slice(0, 400);
          // Show most recent expiry dates
          const MONTHS = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
          const hdrs = lines[0].split(',').map(h => h.trim().replace(/[";]/g, ''));
          const iExp = hdrs.indexOf('lExpiryDate');
          if (iExp >= 0) {
            const expiries = new Set();
            for (let i = lines.length - 1; i > 0 && expiries.size < 10; i--) {
              const c = lines[i].split(',');
              const raw = parseInt(c[iExp]?.replace(/"/g,'').trim() || '0');
              if (raw > 0) {
                const d = new Date(raw * 1000);
                expiries.add(String(d.getUTCDate()).padStart(2,'0') + MONTHS[d.getUTCMonth()] + d.getUTCFullYear());
              }
            }
            out.latestExpiries = [...expiries];
          }
          out.scripMasterCount = Object.keys(_scripMaster).length;
          // Send to Telegram too
          tgAlert(
            `🔬 <b>/debug-scrip via HTTP</b>\n` +
            `Paths: ${out.pathsCount} | nse_fo: ${out.nfoUrlFound ? '✅' : '❌'}\n` +
            `CSV status: ${out.csvStatus} | lines: ${out.csvLinesInChunk}\n` +
            `<b>Headers:</b> <code>${out.csvHeaders?.slice(0,300)}</code>\n` +
            `<b>Row 1:</b> <code>${out.csvRow1?.slice(0,200)}</code>\n` +
            `<b>Latest expiries:</b> ${(out.latestExpiries||[]).join(', ')}`
          ).catch(() => {});
        }
      } catch(e) { out.parseError = e.message; }
    } catch(e) { out.fetchError = e.message; }
    res.end(JSON.stringify(out, null, 2));
    return;
  }

  // Force scrip master re-download — GET /reload-scrip (header x-t2s-secret: EXECUTE_SECRET)
  if (req.method === 'GET' && urlPath === '/reload-scrip') {
    if (_DISABLE_RELOAD_SCRIP) { _send503('/reload-scrip', res); return; }
    const _rsKey = req.headers['x-t2s-secret'];
    if (!_executeSecretValid(_rsKey)) { res.writeHead(401); res.end(JSON.stringify({ ok: false, error: 'Unauthorized' })); return; }
    _scripMasterTs = 0; _scripMasterAttemptTs = 0;
    await downloadScripMaster();
    const count = Object.keys(_scripMaster).length;
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify({ ok: true, scripMasterSize: count, sample: Object.keys(_scripMaster).filter(k=>k.startsWith('NIFTY-')).slice(0,5) }));
    return;
  }

  // T2S-CUG-20260716-001: Force-refresh active contracts — bypasses 60s throttle so new trade CMP tracking starts immediately
  // checkpoint public_control_keys (2026-10-19): key check removed (Tushar's decision) — this
  // route does nothing destructive (re-reads contracts, no write), and it's called from the
  // member-facing app, which has no access to the admin secret.
  if (req.method === 'GET' && urlPath === '/refresh-contracts') {
    _activeContractsTs = 0; // reset throttle timestamp so refreshActiveContracts runs immediately
    await refreshActiveContracts();
    const contracts = _activeContracts.map(c => `${c.instrument}-${c.strike}-${c.type}`);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify({ ok: true, activeContracts: contracts, count: contracts.length }));
    return;
  }

  // T2S-CUG-20260716-003: Push UAT to Prod — fetches uat.html from GitHub, strips UAT elements, pushes as index.html
  if (req.method === 'GET' && urlPath === '/push-uat-to-prod') {
    if (_DISABLE_PROMOTE_UAT) { _send503('/push-uat-to-prod', res); return; }
    const _puKey = req.headers['x-t2s-secret'];
    if (!_executeSecretValid(_puKey)) { res.writeHead(401); res.end(JSON.stringify({ ok: false, error: 'Unauthorized' })); return; }
    if (!GH_TOKEN) { res.writeHead(503); res.end(JSON.stringify({ ok: false, error: 'GH_TOKEN not set on VM' })); return; }
    try {
      // 1. Fetch the current UAT file from GitHub
      const rawUrl = `https://raw.githubusercontent.com/${GH_REPO}/main/uat.html?t=${Date.now()}`;
      const fetchRes = await ft(rawUrl, {}, 20000);
      if (!fetchRes.ok) { res.writeHead(502); res.end(JSON.stringify({ ok: false, error: `GitHub fetch HTTP ${fetchRes.status}` })); return; }
      let uatContent = await fetchRes.text();
      if (!uatContent || uatContent.length < 50000) { res.writeHead(502); res.end(JSON.stringify({ ok: false, error: 'UAT file too short — aborting' })); return; }
      // 2. Strip UAT-only elements — the red badge + Test CMP button wrapper div
      const uatBadgeRe = /\s*<div style="position:fixed;top:6px;left:50%;transform:translateX\(-50%\);display:flex;align-items:center;gap:6px;z-index:9999;">[\s\S]*?<\/div>/;
      uatContent = uatContent.replace(uatBadgeRe, '');
      // Strip the UAT-only testDummyCmp JS function block
      const uatJsRe = /\n\s*\/\/ UAT-only: inject dummy LTPs[\s\S]*?\n\s*\}\n\s*<\/script>/;
      uatContent = uatContent.replace(uatJsRe, '\n</script>');
      // Strip CUG tag comments from deployed code
      uatContent = uatContent.replace(/\s*\/\/ T2S-CUG-[^\n]+\n/g, '\n');
      // Validate before pushing
      if (!uatContent.includes('<!DOCTYPE html>') || !uatContent.includes('SEBI') || uatContent.length < 50000) {
        res.writeHead(500); res.end(JSON.stringify({ ok: false, error: 'Validation failed — aborting push' })); return;
      }
      // 3. Push as index.html to Trade2Spend-Tracker repo
      const api = `https://api.github.com/repos/${GH_REPO}/contents/index.html`;
      const hdrs = { 'Authorization': `token ${GH_TOKEN}`, 'Accept': 'application/vnd.github.v3+json', 'Content-Type': 'application/json' };
      const shaR = await ft(api, { headers: hdrs }, 8000);
      const sha = (await shaR.json()).sha || '';
      const encoded = Buffer.from(uatContent).toString('base64');
      const pushR = await ft(api, { method: 'PUT', headers: hdrs, body: JSON.stringify({ message: 'prod: promote UAT to prod via Admin PWA', content: encoded, sha, branch: 'main' }) }, 20000);
      if (!pushR.ok) { const t = await pushR.text(); res.writeHead(502); res.end(JSON.stringify({ ok: false, error: `GitHub push ${pushR.status}: ${t.slice(0,150)}` })); return; }
      res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify({ ok: true, message: 'UAT promoted to prod. Live at app.trade2spend.com in ~60s.' }));
      tgAlert('🚀 <b>UAT promoted to Prod</b> via Admin PWA button. Live in ~60s.').catch(() => {});
    } catch(e) {
      res.writeHead(500); res.end(JSON.stringify({ ok: false, error: e.message }));
    }
    return;
  }

  // HTTP update trigger — GET /http-update (header x-t2s-secret: EXECUTE_SECRET)
  // Deploys latest server_deploy.js from GitHub without needing Telegram webhook
  if (req.method === 'GET' && urlPath === '/market-force') {
    const _mfKey = req.headers['x-t2s-secret'];
    if (!_executeSecretValid(_mfKey)) { res.writeHead(401); res.end('Unauthorized'); return; }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    try {
      // checkpoint show_last_close_until_open (2026-11-15) — runMarketScraper() now returns the
      // computed snapshot directly instead of only updating _latestMarketData, specifically so
      // this endpoint keeps working for verification/testing outside market hours WITHOUT that
      // test fetch reaching the live /market response (see the isMarketOpen check inside it).
      const computed = await runMarketScraper(true);
      const published = !!(computed && _latestMarketData && _latestMarketData.lastUpdated === computed.lastUpdated);
      const snap = computed ? {
        lastUpdated: computed.lastUpdated,
        marketOpen: computed.marketOpen,
        published, // false = outside market hours; this is a test fetch only, /market is unchanged
        NIFTY: computed.indices?.NIFTY?.price,
        SENSEX: computed.indices?.SENSEX?.price,
        BANKNIFTY: computed.indices?.BANKNIFTY?.price,
        gainersCount: computed.gainers?.length || 0,
        losersCount: computed.losers?.length || 0,
        breadth: computed.breadth
      } : null;
      res.end(JSON.stringify({ ok: true, data: snap }));
    } catch(e) { res.end(JSON.stringify({ ok: false, error: e.message })); }
    return;
  }

  if (req.method === 'GET' && urlPath === '/http-update') {
    const _huKey = req.headers['x-t2s-secret'];
    if (!_executeSecretValid(_huKey)) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify({ ok: true, message: 'Downloading and restarting in 3s…' }));
    try {
      const r = await ft(`https://raw.githubusercontent.com/${GH_REPO}/main/server_deploy.js?t=${Date.now()}`, {}, 15000);
      if (!r.ok) { tgAlert(`❌ HTTP update failed: GitHub ${r.status}`).catch(()=>{}); return; }
      const code = await r.text();
      if (!code || code.length < 1000) { tgAlert('❌ HTTP update: downloaded file too small').catch(()=>{}); return; }
      fs.writeFileSync(path.join(__dirname, 'server.js'), code, 'utf8');
      // checkpoint stage1_posts_gatekeeper (2026-10-25) — also pull the shared trade-unlock
      // engine, same already-gated/authenticated trigger, same public-repo source as
      // server.js itself above, same write-to-disk-then-restart pattern (no live eval of
      // fetched code). Non-fatal if this one file fails — server.js restarts regardless,
      // and the require() at startup already fails soft (redaction just stays disabled
      // until the next successful /http-update, logged, not a crash).
      try {
        const ru = await ft(`https://raw.githubusercontent.com/${GH_REPO}/main/UAT/trade_unlock_shared.js?t=${Date.now()}`, {}, 15000);
        if (ru.ok) {
          const uCode = await ru.text();
          // checkpoint uat_trade_unlock_require_fix (2026-11-28) — written into shared/, not
          // flat alongside server.js: that folder carries its own package.json pinning it to
          // CommonJS, overriding this project's own "type":"module" just for this one file,
          // so require() below can load it correctly (see that same checkpoint's comment near
          // createRequire above for why the flat location never actually worked).
          if (uCode && uCode.length > 500) {
            fs.mkdirSync(path.join(__dirname, 'shared'), { recursive: true });
            // Written unconditionally, every run — Codex caught that writing only the helper
            // file here left shared/ silently dependent on this package.json already existing
            // from some earlier manual step; if that folder were ever wiped and recreated
            // (fresh VM, rebuild), this line is what makes it self-sufficient again with no
            // separate manual step, and no error if it's missing like the old flat-file bug.
            fs.writeFileSync(path.join(__dirname, 'shared', 'package.json'), '{"type":"commonjs"}', 'utf8');
            fs.writeFileSync(path.join(__dirname, 'shared', 'trade_unlock_shared.js'), uCode, 'utf8');
          }
        }
      } catch (eu) { console.error('[http-update] trade_unlock_shared.js fetch failed (non-fatal):', eu.message); }
      _scripMasterTs = 0; _scripMasterAttemptTs = 0;
      tgAlert('✅ <b>HTTP update complete.</b> Restarting in 3s…').catch(()=>{});
      setTimeout(() => process.exit(0), 3000);
    } catch(e) { tgAlert(`❌ HTTP update error: ${e.message}`).catch(()=>{}); }
    return;
  }

  // Browser LTP relay — GET /active-contracts-for-ltp?key=...
  // Returns active contracts + session headers so Admin PWA browser can fetch LTPs directly
  // Manual session-high override — POST /set-high (header x-t2s-secret: EXECUTE_SECRET)
  // Body: { "NIFTY-24200-CE": 127, "NIFTY-24250-PE": 145 }
  if (req.method === 'POST' && urlPath === '/set-high') {
    if (_DISABLE_SET_HIGH) { _send503('/set-high', res); return; }
    const _shKey = req.headers['x-t2s-secret'];
    if (!_executeSecretValid(_shKey)) { res.writeHead(401, { 'Access-Control-Allow-Origin': '*' }); res.end('{}'); return; }
    let _shBody = '';
    req.on('data', c => _shBody += c);
    req.on('end', async () => {
      try {
        const overrides = JSON.parse(_shBody || '{}');
        Object.entries(overrides).forEach(([k, v]) => {
          const h = parseFloat(v);
          if (h > 0) {
            const cur = _optionHighs[k]?.high || 0;
            _optionHighs[k] = { high: Math.max(h, cur), postId: _optionHighs[k]?.postId || null };
          }
        });
        if (_latestMarketData)
          _latestMarketData.optionHighs = Object.fromEntries(Object.entries(_optionHighs).map(([k,v]) => [k, v.high]));
        await saveState();
        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ ok: true, highs: Object.fromEntries(Object.entries(_optionHighs).map(([k,v]) => [k, v.high])) }));
      } catch(e) { res.writeHead(400); res.end(JSON.stringify({ error: e.message })); }
    });
    return;
  }

  // Dummy like drip — POST /schedule-dummy-likes (header x-t2s-secret: EXECUTE_SECRET)
  // Body: { "postId": "<uuid>" }
  // 25% chance: 0 likes. Otherwise 1–6 likes (skewed low). First: 1–20 min, each next: 1–15 min apart.
  if (req.method === 'POST' && urlPath === '/schedule-dummy-likes') {
    const _dlKey = req.headers['x-t2s-secret'];
    if (!_executeSecretValid(_dlKey)) { res.writeHead(401, { 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify({ ok: false })); return; }
    let _dlBody = '';
    req.on('data', c => _dlBody += c);
    req.on('end', () => {
      try {
        const { postId } = JSON.parse(_dlBody || '{}');
        if (!postId) { res.writeHead(400, { 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify({ ok: false, error: 'missing postId' })); return; }
        // 25% of posts get no likes — not every post goes viral
        if (Math.random() < 0.25) {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
          res.end(JSON.stringify({ ok: true, scheduled: 0 }));
          return;
        }
        // 1–6 likes, skewed towards lower numbers (random × random biases toward 0)
        const total = 1 + Math.floor(Math.random() * Math.random() * 6);
        // First like: 1–20 min after posting; each next: 1–15 min after previous
        const delays = [];
        let _t = (1 + Math.random() * 19) * 60000;
        for (let i = 0; i < total; i++) { delays.push(_t); _t += (1 + Math.random() * 14) * 60000; }
        delays.forEach((delay, i) => {
          setTimeout(async () => {
            try {
              await sbFetch(`posts?id=eq.${postId}`, { method: 'PATCH', body: JSON.stringify({ dummy_likes: i + 1 }) });
            } catch(e) { console.error('[dummy-likes] patch failed:', e.message); }
          }, delay);
        });
        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ ok: true, scheduled: total }));
      } catch(e) { res.writeHead(400, { 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify({ ok: false, error: e.message })); }
    });
    return;
  }

  if (req.method === 'GET' && urlPath === '/active-contracts-for-ltp') {
    if (_DISABLE_ACTIVE_CONTRACTS) { _send503('/active-contracts-for-ltp', res); return; }
    const k = req.headers['x-t2s-secret'];
    if (!_executeSecretValid(k)) { res.writeHead(401, { 'Access-Control-Allow-Origin': '*' }); res.end('{}'); return; }
    if (!session.token || !_activeContracts.length) {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify({ contracts: [], reason: session.token ? 'no_contracts' : 'not_logged_in' }));
      return;
    }
    const contracts = _activeContracts.map(c => {
      const numToken = getOptionToken(c.instrument, c.strike, c.type, c.expiry);
      const tradeSym = numToken ? null : buildTradingSymbol(c.instrument, c.strike, c.type, c.expiry);
      const identifier = numToken || tradeSym;
      return { key: `${c.instrument}-${c.strike}-${c.type}`, exchange: c.instrument === 'SENSEX' ? 'bse_fo' : 'nse_fo', identifier };
    }).filter(c => c.identifier);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify({
      contracts,
      ltpBase: DATA_URL,
      headers: { 'Authorization': CONSUMER_KEY, 'Sid': session.sid, 'Auth': session.auth, 'neo-fin-key': 'neotradeapi', 'Content-Type': 'application/json' }
    }));
    return;
  }

  // Test CMP — GET /test-cmp (header x-t2s-secret: EXECUTE_SECRET)
  // Returns dummy optionLTPs so UAT can verify the CMP display path without needing Kotak login
  if (req.method === 'GET' && urlPath === '/test-nse-chain') {
    if (_DISABLE_TEST_NSE_CHAIN) { _send503('/test-nse-chain', res); return; }
    const _tncKey = req.headers['x-t2s-secret'];
    if (!_executeSecretValid(_tncKey)) {
      res.writeHead(403, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      return res.end(JSON.stringify({ error: 'Unauthorized' }));
    }
    let result = {};
    try {
      if (!_nseCookies || Date.now() - _nseCookieTs > 10 * 60 * 1000) await refreshNSECookies();
      result.cookiesOk = !!_nseCookies;
      result.cookiesPreview = _nseCookies ? _nseCookies.slice(0, 80) : '(empty)';
      const r = await ft('https://www.nseindia.com/api/option-chain-indices?symbol=NIFTY',
        { headers: { ...NSE_HEADERS, 'Cookie': _nseCookies } }, 10000);
      result.httpStatus = r.status;
      const txt = await r.text();
      result.bodyPreview = txt.slice(0, 300);
      if (r.ok) {
        const d = JSON.parse(txt);
        result.recordsCount = d?.records?.data?.length || 0;
        result.sampleStrikes = (d?.records?.data || []).slice(0, 3).map(x => ({ strike: x.strikePrice, exp: x.expiryDate, ce: x.CE?.lastPrice, pe: x.PE?.lastPrice }));
      }
    } catch(e) { result.error = e.message; }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    return res.end(JSON.stringify(result));
  }

  if (req.method === 'GET' && urlPath === '/test-cmp') {
    if (_DISABLE_TEST_CMP) { _send503('/test-cmp', res); return; }
    const _tcKey = req.headers['x-t2s-secret'];
    if (!_executeSecretValid(_tcKey)) {
      res.writeHead(403, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      return res.end(JSON.stringify({ error: 'Unauthorized' }));
    }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    return res.end(JSON.stringify({
      optionLTPs: {
        'NIFTY-24250-PE': 91.50,
        'NIFTY-24000-CE': 148.00,
        'NIFTY-24150-CE': 122.00,
        'NIFTY-24300-CE': 120.00
      },
      note: 'Dummy test data — not real prices'
    }));
  }

  // Test LTP — GET /test-ltp (header x-t2s-secret: EXECUTE_SECRET) + ?symbol=NIFTY-24250-PE
  // Runs a real Kotak LTP fetch for one contract and returns full diagnostics
  if (req.method === 'GET' && urlPath === '/test-ltp') {
    if (_DISABLE_TEST_LTP) { _send503('/test-ltp', res); return; }
    const parsedUrl = new URL('https://x' + req.url);
    const _tlKey = req.headers['x-t2s-secret'];
    if (!_executeSecretValid(_tlKey)) {
      res.writeHead(403, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      return res.end(JSON.stringify({ error: 'Unauthorized' }));
    }
    const sym = parsedUrl.searchParams.get('symbol') || 'NIFTY-24250-PE';
    const parts = sym.split('-');
    const instrument = parts[0] || 'NIFTY';
    const strike = parts[1] || '24250';
    const optType = parts[2] || 'PE';
    const exchSeg = instrument === 'SENSEX' ? 'bse_fo' : 'nse_fo';
    // Try scrip master token first, then trading symbol fallback
    const expiry = resolveExpiry('weekly', instrument);
    const cachedToken = getOptionToken(instrument, strike, optType, expiry);
    const tradeSym = cachedToken ? null : buildTradingSymbol(instrument, strike, optType, expiry);
    const identifier = cachedToken || tradeSym || sym;
    const baseUrl = session.baseUrl || DATA_URL;
    const url = `${baseUrl}/script-details/1.0/quotes/neosymbol/${exchSeg}|${identifier}/ltp`;
    const headers = {
      'Authorization': CONSUMER_KEY,
      'Content-Type': 'application/json',
      'neo-fin-key': 'neotradeapi'
    };
    let status = 0, body = '', ltp = null;
    try {
      const r = await ftKotak(url, { headers }, 8000);
      status = r.status;
      body = await r.text();
      const d = JSON.parse(body);
      ltp = parseFloat(d?.data?.[0]?.ltp || (Array.isArray(d) ? d[0]?.ltp : null) || d?.ltp || 'NaN');
    } catch(e) {
      body = String(e);
    }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    return res.end(JSON.stringify({
      symbol: sym,
      identifier,
      url,
      status,
      ltp: isNaN(ltp) ? null : ltp,
      sid: session.sid ? session.sid.slice(0,8)+'...' : '(empty)',
      auth: session.auth ? session.auth.slice(0,8)+'...' : '(empty)',
      baseUrl,
      responsePreview: body.slice(0, 300)
    }));
  }

  // ── EQUITY/CASH PRE-PUBLICATION CMP LOOKUP (checkpoint equitycash_cmp_lookup, 2026-12-29) ──
  // Approved as "Option B" in Trade2Spend_EquityCash_CMP_Lookup_Architecture_Security_Assessment.md:
  // a narrow Production-side lookup, reusing the existing Kotak session/token/pacer, callable by
  // UAT's admin_uat.html via the SAME existing admin session-token mechanism every other gated
  // endpoint already uses (no new credential, no new trust mechanism — see that report's §2/§3).
  // GET /equity-cmp-lookup?symbol=<SYMBOL>, header x-t2s-secret: <token>.
  //
  // Condition 1 (owner-approved): the symbol allowlist is its OWN explicit server-side check,
  // not merely "present in _scripMasterCM" (that map is far broader — essentially all NSE EQ
  // symbols). This list is a deliberate, manual duplicate of admin_uat.html's eqa-stock dropdown
  // (48 symbols) — if that dropdown's stock list is ever changed, this list must be updated too;
  // it is not derived dynamically from the client on purpose (a server-side allowlist that trusted
  // a client-supplied list would not be an allowlist at all).
  const EQUITY_CMP_ALLOWLIST = new Set([
    'RELIANCE','TCS','INFY','HDFCBANK','ICICIBANK','SBIN','ITC','LT','AXISBANK','KOTAKBANK',
    'BHARTIARTL','HINDUNILVR','BAJFINANCE','MARUTI','SUNPHARMA','TITAN','ASIANPAINT','WIPRO',
    'ULTRACEMCO','NESTLEIND','ADANIENT','ADANIPORTS','TATAMOTORS','TATASTEEL','JSWSTEEL','M&M',
    'POWERGRID','NTPC','ONGC','COALINDIA','HCLTECH','TECHM','DRREDDY','CIPLA','DIVISLAB',
    'BRITANNIA','HEROMOTOCO','BAJAJ-AUTO','EICHERMOT','GRASIM','UPL','INDUSINDBK','BAJAJFINSV',
    'APOLLOHOSP','HINDALCO','SBILIFE','HDFCLIFE','SHREECEM'
  ]);
  // Condition 3 (owner-approved): keyed by the admin session token itself, not by IP — every
  // caller here is already authenticated by the time this check runs, so the token is a strictly
  // better, spoof-resistant key than _pinRate's existing unvalidated X-Forwarded-For header
  // (server.js:195, not reused here on purpose). 1 request / 2 seconds per token.
  const EQUITY_CMP_RATE_MS = 2000;

  if (req.method === 'GET' && urlPath === '/equity-cmp-lookup') {
    if (_DISABLE_EQUITY_CMP_LOOKUP) { _send503('/equity-cmp-lookup', res); return; }
    const _eclKey = req.headers['x-t2s-secret'];
    // checkpoint equitycash_cmp_lookup_uat_auth_fix (2026-12-29) — corrected after live testing:
    // admin_uat.html's saved token comes from /uat-admin-verify-pin (checkpoint uat_admin_login,
    // 2026-11-10), a SEPARATE pass stored in uat_auth_tokens — it was never issued by
    // _issueAdminToken and _executeSecretValid alone can never accept it. This endpoint now also
    // accepts a valid UAT admin pass (_uatValidateAdminPass, the same check /uat-admin-sb already
    // uses), narrowly for THIS endpoint only — no other _executeSecretValid-gated route is
    // affected, and _uatValidateAdminPass/_executeSecretValid themselves are unmodified. The fast,
    // in-memory check runs first; the DB-backed UAT check only runs when that fails, so a genuine
    // Production admin token or the master secret never pays for a UAT DB round-trip.
    let _eclAuthed = _executeSecretValid(_eclKey);
    if (!_eclAuthed) {
      try { _eclAuthed = !!(await _uatValidateAdminPass(_eclKey)); } catch(e) { _eclAuthed = false; }
    }
    if (!_eclAuthed) {
      res.writeHead(401, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      return res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }));
    }
    const _sendEcl = (status, obj) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify(obj)); };

    const parsedUrl = new URL('https://x' + req.url);
    // Codex-flagged (round 1): the assessment's §4 contract is "no query parameters beyond
    // symbol" — the allowlist below already prevents any abuse even if extra params were
    // silently ignored, but reject outright to match that contract exactly.
    // Codex-flagged (round 2): this check must run BEFORE the rate-limit consumption below —
    // otherwise a malformed request that gets rejected anyway still burns the caller's 2-second
    // rate-limit window for no reason. Moved ahead of it for exactly that reason.
    const _eclExtraParams = [...parsedUrl.searchParams.keys()].filter(k => k !== 'symbol');
    if (_eclExtraParams.length) {
      console.log(`[equity-cmp-lookup] not_allowed (unexpected query params: ${_eclExtraParams.join(',')})`);
      return _sendEcl(200, { ok: false, reason: 'not_allowed' });
    }

    const nowMs = Date.now();
    // Codex-flagged (round 1 review): without this, _equityCmpLastCall grows by one entry per
    // distinct admin token ever issued and never shrinks. A token is guaranteed expired after
    // ADMIN_TOKEN_TTL_MS, so any entry older than that can never matter for rate-limiting again —
    // prune it. Cheap (map stays tiny in practice: max 2 live device slots at a time) and bounds
    // growth to "distinct tokens issued in the last 8h," not "ever."
    for (const [tok, ts] of _equityCmpLastCall) { if (nowMs - ts > ADMIN_TOKEN_TTL_MS) _equityCmpLastCall.delete(tok); }
    const lastCall = _equityCmpLastCall.get(_eclKey) || 0;
    if (nowMs - lastCall < EQUITY_CMP_RATE_MS) {
      console.log('[equity-cmp-lookup] rate_limited');
      return _sendEcl(200, { ok: false, reason: 'rate_limited' });
    }
    _equityCmpLastCall.set(_eclKey, nowMs);

    const symbolRaw = (parsedUrl.searchParams.get('symbol') || '').trim().toUpperCase();
    if (!symbolRaw || !EQUITY_CMP_ALLOWLIST.has(symbolRaw)) {
      console.log(`[equity-cmp-lookup] not_allowed symbol=${symbolRaw}`);
      return _sendEcl(200, { ok: false, symbol: symbolRaw, reason: 'not_allowed' });
    }
    if (!session.token) {
      console.log(`[equity-cmp-lookup] no_session symbol=${symbolRaw}`);
      return _sendEcl(200, { ok: false, symbol: symbolRaw, reason: 'no_session' });
    }
    const resolved = _scripMasterCM[symbolRaw];
    if (!resolved) {
      console.log(`[equity-cmp-lookup] unresolved_symbol symbol=${symbolRaw}`);
      return _sendEcl(200, { ok: false, symbol: symbolRaw, reason: 'unresolved_symbol' });
    }
    try {
      const baseUrl = session.baseUrl || DATA_URL;
      const url = `${baseUrl}/script-details/1.0/quotes/neosymbol/nse_cm|${resolved}/all`;
      // Condition 7 (owner-approved): priority=false — this new caller queues at the SAME
      // priority as the Nifty-50 movers loop (fetchKotakNifty50LTPs), behind Options' own
      // priority=true LTP polling, never ahead of it. Kotak's shared pacer pauses globally
      // across ALL callers on a 429 (server.js:2308-2316) — this caller inherits that exactly
      // like every other existing Kotak caller, nothing new here.
      await kotakPacerAcquire(false);
      const r = await ftKotak(url, {
        headers: { 'Authorization': CONSUMER_KEY, 'Content-Type': 'application/json', 'neo-fin-key': 'neotradeapi' }
      }, 5000);
      if (r.status === 429) kotakPacerOn429();
      if (!r.ok) {
        console.log(`[equity-cmp-lookup] kotak_error symbol=${symbolRaw} status=${r.status}`);
        return _sendEcl(200, { ok: false, symbol: symbolRaw, reason: 'kotak_error' });
      }
      const d = await r.json();
      const item = Array.isArray(d?.data) ? d.data[0] : (Array.isArray(d) ? d[0] : d?.data || d);
      const ltp = parseFloat(item?.ltp || 0);
      const prevClose = parseFloat(item?.close || item?.prevClose || item?.prev_close || item?.ohlc?.close || 0);
      if (!ltp) {
        console.log(`[equity-cmp-lookup] kotak_error symbol=${symbolRaw} (no ltp in response)`);
        return _sendEcl(200, { ok: false, symbol: symbolRaw, reason: 'kotak_error' });
      }
      // Condition 5 (owner-approved): marketOpen is returned as its OWN field, separate from
      // fetchedAt — a market-closed last-close price must never look identical to a live tick
      // just because fetchedAt is "now" (that was a real gap in this feature's first draft,
      // caught in independent review). The client decides what to do with marketOpen:false;
      // the server's job here is only to report the fact, not to decide if it's "fresh enough."
      // Codex-flagged: compute once — calling isMarketHours() twice could disagree with itself
      // for a request straddling the market-open/close boundary, making the logged value and the
      // returned value inconsistent.
      const _eclMarketOpen = isMarketHours();
      console.log(`[equity-cmp-lookup] ok symbol=${symbolRaw} ltp=${ltp} marketOpen=${_eclMarketOpen}`);
      return _sendEcl(200, { ok: true, symbol: symbolRaw, ltp, prevClose: prevClose || null, fetchedAt: new Date().toISOString(), marketOpen: _eclMarketOpen });
    } catch(e) {
      const isTimeout = /timed out|timeout|aborted/i.test(e.message || ''); // ftKotak's real timeout error is "Timed out after Nms" (server.js:2243)
      console.log(`[equity-cmp-lookup] ${isTimeout ? 'timeout' : 'kotak_error'} symbol=${symbolRaw}: ${e.message}`);
      return _sendEcl(200, { ok: false, symbol: symbolRaw, reason: isTimeout ? 'timeout' : 'kotak_error' });
    }
  }

  // Debug — GET /debug
  if (req.method === 'GET' && urlPath === '/debug') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    // Try one live LTP fetch to expose the actual Kotak API response
    let ltpTest = null;
    if (session.token) {
      // Try gw-napi with first available scrip master token
      const firstToken = Object.entries(_scripMaster).find(([k,v]) => k.startsWith('NIFTY-'));
      const testKey = firstToken ? firstToken[0] : null;
      const testToken = firstToken ? firstToken[1] : null;
      const gwBase = session.baseUrl || DATA_URL;
      if (testToken) {
        try {
          const url = `${gwBase}/script-details/1.0/quotes/neosymbol/nse_fo|${testToken}/ltp`;
          // Use ftKotak (native https, IPv4-forced) — same as actual LTP polling, so result is representative
          const r = await ftKotak(url, { headers: { 'Authorization': CONSUMER_KEY, 'Content-Type': 'application/json', 'neo-fin-key': 'neotradeapi', 'Sid': session.sid, 'Auth': session.token } }, 4000);
          const txt = await r.text();
          ltpTest = { url, status: r.status, body: txt.slice(0, 400), key: testKey, token: testToken };
        } catch(e) { ltpTest = { error: e.message, key: testKey, token: testToken }; }
      } else if (_activeContracts.length > 0) {
        // No scrip master — test LTP using trading symbol on a non-expired contract
        const c = _activeContracts.find(x => x.expiry !== '18JUN2026') || _activeContracts[0];
        const tradeSym = buildTradingSymbol(c.instrument, c.strike, c.type, c.expiry);
        ltpTest = { note: 'no scrip master — testing trading symbol', sym: tradeSym };
        if (tradeSym) {
          try {
            const url = `${gwBase}/script-details/1.0/quotes/neosymbol/nse_fo|${tradeSym}/ltp`;
            const r = await fetch(url, { headers: { 'Authorization': CONSUMER_KEY, 'Content-Type': 'application/json', 'neo-fin-key': 'neotradeapi', 'Sid': session.sid, 'Auth': session.token }, signal: AbortSignal.timeout(4000) });
            const txt = await r.text();
            ltpTest.status = r.status; ltpTest.body = txt.slice(0, 400);
          } catch(e) { ltpTest.error = e.message; }
        }
      } else { ltpTest = { note: 'no scrip master, no active contracts' }; }
    }
    // Multi-URL LTP probe — tests all candidate base URLs with ftKotak (same as live polling)
    let ltpProbe = null;
    if (session.token) {
      const _pt = Object.entries(_scripMaster).find(([k]) => k.startsWith('NIFTY-'));
      if (_pt) {
        ltpProbe = [];
        for (const base of ['https://mis.kotaksecurities.com','https://mnapi.kotaksecurities.com','https://lapi.kotaksecurities.com']) {
          const url = `${base}/script-details/1.0/quotes/neosymbol/nse_fo|${_pt[1]}/ltp`;
          try {
            const r = await ftKotak(url, { headers: { 'Authorization': CONSUMER_KEY, 'Content-Type': 'application/json', 'neo-fin-key': 'neotradeapi', 'Sid': session.sid, 'Auth': session.token } }, 5000);
            const txt = await r.text().catch(() => '');
            ltpProbe.push({ base, status: r.status, ok: r.ok, body: txt.slice(0, 150) });
          } catch(e) { ltpProbe.push({ base, error: e.message }); }
        }
      }
    }
    const smNiftySample = Object.keys(_scripMaster).filter(k => k.startsWith('NIFTY-')).slice(0, 6);
    const smSensexSample = Object.keys(_scripMaster).filter(k => k.startsWith('SENSEX-')).slice(0, 3);
    const debugVars = { tokenOk: !!session.token, sidOk: !!session.sid, authOk: !!session.auth, baseUrl: session.baseUrl, contractsLen: _activeContracts.length, nseCookiesAge: _nseCookieTs ? Math.round((Date.now()-_nseCookieTs)/1000)+'s' : 'never' };
    res.end(JSON.stringify({
      hasToken: !!session.token,
      sessionAgeMins: Math.round((Date.now() - (session.lastLogin||0)) / 60000),
      activeContracts: _activeContracts.map(c => `${c.instrument}-${c.strike}-${c.type}-${c.expiry}`),
      optionLTPsCount: Object.keys(_optionChain).length,
      optionLTPsSample: Object.entries(_optionChain).slice(0,5),
      ltpDryMins: _ltpZeroSince ? Math.floor((Date.now()-_ltpZeroSince)/60000) : 0,
      activeContractsTs: _activeContractsTs ? Math.round((Date.now()-_activeContractsTs)/1000)+'s ago' : 'never',
      scripMasterSize: Object.keys(_scripMaster).length,
      scripMasterNiftySample: smNiftySample,
      scripMasterSensexLoaded: smSensexSample.length > 0,
      scripMasterSensexSample: smSensexSample,
      bseDownloadLog: _bseDownloadLog,
      expiryDates: Object.keys(_expiryDates).length > 0 ? _expiryDates : null,
      debugVars,
      marketScraperRunning: !!marketScraperInterval,
      kotakLtpRunning: !!_kotakLtpInterval,
      ltpTest,
      ltpProbe,
      khMemberRateSize: _khMemberRate.size,
      ghMarketPush: _ghMarketPushStatus,
      marketSnapshotLocal: { lastSavedAt: _marketSnapshotSavedAt, lastUpdated: _marketSnapshotSavedTs ? new Date(_marketSnapshotSavedTs).toISOString() : null },
      // checkpoint stale_index_per_index_tracking (2026-10-26) — diagnostic only, not sent to the PWA
      idxLastGoodTs: Object.fromEntries(Object.entries(_idxLastGoodTs).map(([k, v]) => [k, v ? new Date(v).toISOString() : null])),
      // checkpoint nifty50_kotak_only (2026-11-15) — diagnostic only, not sent to the PWA. Shows
      // exactly what's sitting in memory right now, with no API call of any kind — lets us verify
      // the Nifty 50 roster directly instead of inferring it from a live/forced fetch.
      nifty50: {
        count: _nifty50Symbols ? _nifty50Symbols.length : 0,
        symbols: _nifty50Symbols || [],
        lastGoodAt: _nifty50SymbolsTs ? new Date(_nifty50SymbolsTs).toISOString() : null,
        lastAttemptDateIST: _nifty50LastAttemptDate || null,
        needsRetry: _nifty50NeedsRetry
      }
    }));
    return;
  }

  // checkpoint access_requests_delete (2026-10-18, Finding F) — the unauthenticated
  // GET /access-requests route (leaked up to 200 members' mobile/name/tier/block
  // status with zero auth) was removed here. Zero client callers anywhere in the
  // project (confirmed by exhaustive grep); the admin review UI reads/writes
  // access_requests directly via Supabase, not through this route. The sibling
  // PATCH /access-requests/:id route (used only by trading_bot_v8.py, localhost-only)
  // was removed later, in checkpoint piece4_telegram_cleanup (2026-12-12) — see
  // that checkpoint's note near where the route used to sit, below.
  // Rollback: restore the GET block (see server.js.bak before this
  // checkpoint) and the _DISABLE_ACCESS_REQUESTS_GET constant.

  // Storage status — GET /storage-status
  if (req.method === 'GET' && urlPath === '/storage-status') {
    if (_DISABLE_STORAGE_STATUS) { _send503('/storage-status', res); return; }
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', 'application/json');
    try {
      const countRow = (table) => fetch(`${SB_URL}/rest/v1/${table}?select=count`, {
        headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, Prefer: 'count=exact' }
      }).then(r => parseInt(r.headers.get('content-range')?.split('/')[1] || '0')).catch(() => 0);
      const [analyticsRows, consentRows, postsRows, membersRows] = await Promise.all([
        countRow('analytics_events'), countRow('consent_audit_log'), countRow('posts'), countRow('members')
      ]);
      const estimatedMb = parseFloat(((analyticsRows * 250 + consentRows * 600 + postsRows * 1200 + membersRows * 400) / (1024 * 1024)).toFixed(2));
      const pct = Math.min(100, Math.round(estimatedMb / 500 * 100));
      res.writeHead(200); res.end(JSON.stringify({ ok: true, analytics_rows: analyticsRows, consent_rows: consentRows, posts_rows: postsRows, members_rows: membersRows, estimated_mb: estimatedMb, percent: pct }));
    } catch (e) {
      res.writeHead(500); res.end(JSON.stringify({ ok: false, error: e.message }));
    }
    return;
  }

  // Health check — GET /
  if (req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    // loggedIn is true only if session was created TODAY (IST) and within 8h
    // Stale state.json tokens from prior days correctly report false → triggers TOTP prompt
    const _sessionAge = Date.now() - (session.lastLogin || 0);
    const _isLoggedIn = !!session.token && _sessionAge < SESSION_MAX_AGE_MS;
    const _hIst = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    const _hMins = _hIst.getHours() * 60 + _hIst.getMinutes();
    const _holidayActive = _marketHoliday && _hMins < 15 * 60 + 35;
    if (_marketHoliday && !_holidayActive) { _marketHoliday = false; saveHolidayState(); }
    res.end(JSON.stringify({
      ok: true, uptime: Math.round(process.uptime()),
      loggedIn: _isLoggedIn, kotakLtpRunning: !!_kotakLtpInterval, paperMode: state.paperMode,
      marketHoliday: _holidayActive,
      openTrades: Object.values(state.trades).filter(t=>!t.pending).length,
      dailyPnl: state.dailyPnl, orders: state.orderCount
    }));
    return;
  }

  // Direct PWA execute — POST /execute (bypasses Telegram confirm)
  if (req.method === 'POST' && urlPath === '/execute') {
    const secret = req.headers['x-t2s-secret'];
    if (!_executeSecretValid(secret)) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }));
      return;
    }
    let rawBody = '';
    req.on('data', chunk => { rawBody += chunk.toString(); });
    req.on('end', async () => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Content-Type', 'application/json');
      let trade;
      try { trade = JSON.parse(rawBody); }
      catch { res.writeHead(400); res.end(JSON.stringify({ ok: false, error: 'Invalid JSON' })); return; }
      try {
        const result = await executeFromPWA(trade);
        res.writeHead(result.ok ? 200 : 400);
        res.end(JSON.stringify(result));
      } catch (e) {
        console.error('/execute error:', e);
        res.writeHead(500);
        res.end(JSON.stringify({ ok: false, error: e.message }));
      }
    });
    return;
  }

  // checkpoint phase1_requests_members (2026-12-06, owner-decided) — POST /request-unlock
  // retired here (its 3 Telegram-button callbacks were removed earlier in this same
  // checkpoint). login.html's requestUnlock() now calls /prod-audit-event instead.

  // Admin PWA lock alert — POST /admin-alert
  if (req.method === 'POST' && urlPath === '/admin-alert') {
    let body = '';
    req.on('data', c => { body += c; });
    req.on('end', async () => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Content-Type', 'application/json');
      if (!kvLock('admin_lock_alert', 300)) { res.writeHead(200); res.end(JSON.stringify({ ok: true })); return; }
      let data = {};
      try { data = JSON.parse(body); } catch {}
      // checkpoint admin_pin_multi_identity: confirmed dead path — neither
      // Trading_Bot/index.html nor UAT/admin_uat.html call /admin-alert anymore
      // (the client-side wrong-attempt counting this served was removed when PIN
      // checking moved server-side). Kept signature-compatible, not otherwise touched.
      await sendAdminLockAlert(data.adminId || null, data.deviceInfo);
      res.writeHead(200); res.end(JSON.stringify({ ok: true }));
    });
    return;
  }

  // ── ADMIN PIN VERIFY/SETUP (checkpoint admin_pin_server, 2026-10-21) ────────
  // Moves admin.html's/admin_uat.html's own unlock PIN check server-side.
  // On success, issues a short-lived (8h) session token in place of the real
  // EXECUTE_SECRET — see _issueAdminToken. pin_hash-equivalent column is
  // members.admin_pin_hash, scoped to the is_admin=true row (single admin).
  if (req.method === 'OPTIONS' && (urlPath === '/admin-verify-pin' || urlPath === '/admin-setup-pin')) {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' });
    res.end(); return;
  }
  if (req.method === 'POST' && (urlPath === '/admin-verify-pin' || urlPath === '/admin-setup-pin')) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    // No static-key gate by design, same reasoning as /uat-verify-pin: a login/setup
    // endpoint can't require a credential that doesn't exist yet for a first-time
    // caller. Protected by the per-IP rate limit (shared _pinRate bucket) plus the
    // PIN's own server-side lockout below.
    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
    const nowMs = Date.now();
    if (!_pinRate.has(ip)) _pinRate.set(ip, { count: 0, reset: nowMs + 5 * 60 * 1000 });
    const rl = _pinRate.get(ip);
    if (nowMs > rl.reset) { rl.count = 0; rl.reset = nowMs + 5 * 60 * 1000; }
    rl.count++;
    if (rl.count > 20) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Too many requests. Please wait a few minutes.' }));
      return;
    }
    if (!SB_KEY) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'SUPABASE_KEY not set on server' })); return;
    }

    let rawBody = '';
    req.on('data', c => rawBody += c);
    req.on('end', async () => {
      res.writeHead(200, { 'Content-Type': 'application/json' }); // soft-fail pattern, matches /uat-verify-pin
      try {
        const parsed = JSON.parse(rawBody || '{}');
        const pin = String(parsed.pin || '');
        const deviceId = String(parsed.device_id || '');
        if (!/^\d{4}$/.test(pin) || !deviceId) { res.end(JSON.stringify({ success: false })); return; }

        // ── POST /admin-setup-pin ─────────────────────────────────────────────
        // checkpoint admin_pin_multi_identity (2026-10-21) — there are 3 real
        // is_admin=true rows, not 1 (Tushar's explicit decision: keep all three,
        // each with their own PIN). Setup now requires the caller's mobile number
        // to deterministically target the right row — the old `limit=1` scan with
        // no ORDER BY could non-deterministically return a different one of the
        // three between calls (live-tested, confirmed, see bug_log BUG entry).
        if (urlPath === '/admin-setup-pin') {
          const mobile = String(parsed.mobile || '');
          if (!/^\+91\d{10}$/.test(mobile)) { res.end(JSON.stringify({ success: false })); return; }
          const admins = await sbFetch(`members?mobile=eq.${mobile.replace(/\+/g, '%2B')}&is_admin=eq.true&select=id,admin_pin_hash,name&limit=1`);
          if (!admins || !admins.length) { res.end(JSON.stringify({ success: false })); return; }
          const adminId = admins[0].id;
          // Atomic conditional write — exactly one caller can ever win this transition.
          // Closes the local-only bypass found during investigation (clearing
          // localStorage.t2s_pin let anyone with brief device access claim a fresh PIN).
          // Generic failure response in both the "not found" and "already set" cases
          // (checkpoint admin_pin_multi_identity pre r1 FINDING-002) — this endpoint
          // is only ever used by Tushar himself, who already knows his own setup
          // history, so there's no legitimate audience for the distinction.
          const written = await sbFetch(`members?id=eq.${adminId}&admin_pin_hash=is.null`, { method: 'PATCH', body: JSON.stringify({ admin_pin_hash: bcrypt.hashSync(pin, 10) }) });
          if (!written || !written.length) { res.end(JSON.stringify({ success: false })); return; }
          _adminPinAttempts.delete(adminId); // keyed by adminId now, not deviceId — see Section 4 of the package
          // The PIN itself is already saved at this point — a slot-registration
          // failure must NOT silently skip the 2-device limit by issuing a token
          // anyway (checkpoint admin_pin_server/post r1 finding). Tell the client
          // the PIN is saved but no session started, so it can prompt a retry via
          // the normal verify flow instead of re-running setup (which would now
          // correctly fail the atomic IS NULL check).
          const slotOk = await _registerAdminDeviceSlot(adminId, deviceId);
          if (!slotOk) { res.end(JSON.stringify({ success: false, pinSaved: true })); return; }
          const sessionToken = _issueAdminToken(deviceId);
          // checkpoint admin_pin_multi_identity FINDING-001 mitigation — notify
          // Tushar on Telegram every time ANY of the 3 identities completes a
          // first-time PIN setup, so a claim by someone other than him is
          // immediately visible (with a one-tap reset) rather than silent.
          sendAdminPinSetupAlert(adminId, parsed.deviceInfo).catch(() => {});
          // adminId + name returned so the client can remember "this device = this
          // admin" permanently (localStorage.t2s_admin_id/t2s_admin_name) — no mobile
          // number needed again. name is shown on the lock screen instead of any part
          // of the mobile number (checkpoint admin_pin_switchable_identity, 2026-10-23).
          res.end(JSON.stringify({ success: true, sessionToken, adminId, name: admins[0].name })); return;
        }

        // ── POST /admin-verify-pin ────────────────────────────────────────────
        // checkpoint admin_pin_multi_identity — the caller sends back the adminId it
        // was given at setup time, so this lookup is a deterministic by-primary-key
        // fetch instead of an ambiguous is_admin=true scan.
        // checkpoint admin_pin_switchable_identity (2026-10-23) — a caller MAY instead
        // send `mobile` (switching to a different, already-set-up identity on this
        // device). Both paths converge on the same generic-failure shape — number not
        // found, admin with no PIN yet, and a wrong PIN all look identical from the
        // outside (closes the enumeration finding from this checkpoint's pre-review).
        let adminId, admins;
        const mobileIn = String(parsed.mobile || '');
        if (mobileIn) {
          if (!/^\+91\d{10}$/.test(mobileIn)) { res.end(JSON.stringify({ success: false })); return; }
          admins = await sbFetch(`members?mobile=eq.${mobileIn.replace(/\+/g, '%2B')}&is_admin=eq.true&select=id,admin_pin_hash,name&limit=1`);
          if (!admins || !admins.length) { res.end(JSON.stringify({ success: false })); return; }
          adminId = admins[0].id;
          if (!admins[0].admin_pin_hash) { res.end(JSON.stringify({ success: false })); return; } // same generic shape — no distinguishing signal
        } else {
          adminId = String(parsed.admin_id || '');
          if (!adminId) { res.end(JSON.stringify({ success: false })); return; }
          admins = await sbFetch(`members?id=eq.${adminId}&is_admin=eq.true&select=admin_pin_hash,name&limit=1`);
          if (!admins || !admins.length) { res.end(JSON.stringify({ success: false })); return; } // e.g. is_admin revoked since — fail closed
        }

        // Account-wide lock check first, now scoped per-admin — same keep_alive_log
        // row the Telegram reset flow clears; this is the authoritative, persistent
        // gate (survives VM restarts), not the in-memory attempt counter below.
        const locks = await sbFetch(`keep_alive_log?source=eq.admin_pwa_locked_${adminId}&limit=1`);
        if (locks && locks.length) { res.end(JSON.stringify({ success: false, locked: true })); return; }

        if (!admins[0].admin_pin_hash) { res.end(JSON.stringify({ success: false })); return; }
        const isMatch = bcrypt.compareSync(pin, admins[0].admin_pin_hash);

        if (isMatch) {
          _adminPinAttempts.delete(adminId);
          // Correct PIN, but don't issue a token if slot registration failed —
          // that would let a token out without actually enforcing/evicting the
          // 2-device limit (checkpoint admin_pin_server/post r1 finding).
          const slotOk = await _registerAdminDeviceSlot(adminId, deviceId);
          if (!slotOk) { res.end(JSON.stringify({ success: false, serverBusy: true })); return; }
          const sessionToken = _issueAdminToken(deviceId);
          // adminId + name returned so the client can switch its "sticky" identity when
          // verifying via mobile (checkpoint admin_pin_switchable_identity) — harmless,
          // identical values when verifying via the existing admin_id path.
          res.end(JSON.stringify({ success: true, sessionToken, adminId, name: admins[0].name })); return;
        }

        const newCount = (_adminPinAttempts.get(adminId) || 0) + 1;
        _adminPinAttempts.set(adminId, newCount);
        if (newCount >= MAX_ATTEMPTS_PIN) {
          _adminPinAttempts.delete(adminId);
          try { await sbFetch('keep_alive_log', { method: 'POST', body: JSON.stringify({ source: `admin_pwa_locked_${adminId}`, pinged_at: new Date().toISOString() }) }); } catch(e) {}
          sendAdminLockAlert(adminId, parsed.deviceInfo).catch(() => {});
          res.end(JSON.stringify({ success: false, locked: true })); return;
        }
        res.end(JSON.stringify({ success: false, attemptsRemaining: MAX_ATTEMPTS_PIN - newCount })); return;
      } catch (e) {
        console.error('[admin-pin]', e.message);
        try { res.end(JSON.stringify({ success: false })); } catch {}
      }
    });
    return;
  }

  // Push trades.json to GitHub — POST /push-trades
  if (req.method === 'POST' && urlPath === '/push-trades') {
    const secret = req.headers['x-t2s-secret'];
    if (!_executeSecretValid(secret)) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }));
      return;
    }
    let body = '';
    req.on('data', c => { body += c; });
    req.on('end', async () => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Content-Type', 'application/json');
      if (!GH_TOKEN) { res.writeHead(500); res.end(JSON.stringify({ ok: false, error: 'GH_TOKEN not configured on server' })); return; }
      let trades;
      try { trades = JSON.parse(body); } catch { res.writeHead(400); res.end(JSON.stringify({ ok: false, error: 'Invalid JSON' })); return; }
      try {
        const api     = `https://api.github.com/repos/${GH_REPO}/contents/trades.json`;
        const headers = { 'Authorization': `token ${GH_TOKEN}`, 'Accept': 'application/vnd.github.v3+json', 'Content-Type': 'application/json' };
        const r       = await ft(api, { headers }, 8000);
        const cur     = await r.json();
        await ft(api, {
          method: 'PUT', headers,
          body: JSON.stringify({ message: 'trades update', content: Buffer.from(JSON.stringify(trades, null, 2)).toString('base64'), sha: cur.sha || '', branch: 'main' })
        }, 12000);
        res.writeHead(200); res.end(JSON.stringify({ ok: true }));
      } catch (e) { res.writeHead(500); res.end(JSON.stringify({ ok: false, error: e.message })); }
    });
    return;
  }

  // ── POSTS BACKUP — POST /backup-post ────────────────────────────────────────
  if (req.method === 'OPTIONS' && urlPath === '/backup-post') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type,x-t2s-secret' });
    res.end(); return;
  }
  if (req.method === 'POST' && urlPath === '/backup-post') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', 'application/json');
    const secret = req.headers['x-t2s-secret'];
    if (!_executeSecretValid(secret)) {
      res.writeHead(401); res.end(JSON.stringify({ ok: false, error: 'Unauthorized' })); return;
    }
    if (!GH_TOKEN) { res.writeHead(500); res.end(JSON.stringify({ ok: false, error: 'GH_TOKEN not set on server' })); return; }
    // checkpoint private_post_backup (2026-10-27) — fails loudly instead of silently
    // falling back to the old public repo (see GH_BACKUP_REPO declaration for why).
    if (!GH_BACKUP_REPO) { res.writeHead(500); res.end(JSON.stringify({ ok: false, error: 'GH_BACKUP_REPO not set on server' })); return; }
    let body = '';
    req.on('data', c => { body += c; });
    req.on('end', async () => {
      let newPost;
      try { newPost = JSON.parse(body); } catch { res.writeHead(400); res.end(JSON.stringify({ ok: false, error: 'Invalid JSON' })); return; }
      try {
        const api = `https://api.github.com/repos/${GH_BACKUP_REPO}/contents/posts_backup.json`;
        const hdrs = { 'Authorization': `token ${GH_TOKEN}`, 'Accept': 'application/vnd.github.v3+json', 'Content-Type': 'application/json' };
        const r = await ft(api, { headers: hdrs }, 8000);
        // checkpoint private_post_backup (2026-10-27) — root cause of the original silent
        // failure: this GET's status was never checked. 404 = file doesn't exist yet in the
        // new repo (expected on first write) → start fresh with sha ''. Any OTHER non-2xx is
        // a real failure and must not be treated as "empty file".
        if (!r.ok && r.status !== 404) {
          const errText = await r.text().catch(() => '');
          res.writeHead(502); res.end(JSON.stringify({ ok: false, error: `GitHub GET ${r.status}` }));
          _backupPushFailed(`GET ${r.status}: ${errText.slice(0, 200)}`); return;
        }
        const cur = r.ok ? await r.json() : {};
        const current = cur.content ? JSON.parse(Buffer.from(cur.content.replace(/\n/g, ''), 'base64').toString()) : { posts: [] };
        const sha = cur.sha || '';
        if (!current.posts.find(p => p.id === newPost.id)) current.posts.unshift(newPost);
        current.lastUpdated = new Date().toISOString();
        const encoded = Buffer.from(JSON.stringify(current, null, 2)).toString('base64');
        const p = await ft(api, { method: 'PUT', headers: hdrs, body: JSON.stringify({ message: `backup: ${newPost.post_type||'post'}`, content: encoded, sha, branch: 'main' }) }, 12000);
        // checkpoint private_post_backup (2026-10-27) — the other half of the original bug:
        // this PUT's status was never checked either, so a rejected save (e.g. stale sha)
        // was reported to the admin app as success regardless.
        if (!p.ok) {
          const errText = await p.text().catch(() => '');
          res.writeHead(502); res.end(JSON.stringify({ ok: false, error: `GitHub PUT ${p.status}` }));
          _backupPushFailed(`PUT ${p.status}: ${errText.slice(0, 200)}`); return;
        }
        res.writeHead(200); res.end(JSON.stringify({ ok: true }));
      } catch(e) { res.writeHead(500); res.end(JSON.stringify({ ok: false, error: e.message })); _backupPushFailed(e.message); }
    });
    return;
  }

  // ── POSTS RESTORE — POST /restore-backup ─────────────────────────────────────
  if (req.method === 'OPTIONS' && urlPath === '/restore-backup') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type,x-t2s-secret' });
    res.end(); return;
  }
  if (req.method === 'POST' && urlPath === '/restore-backup') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', 'application/json');
    const secret = req.headers['x-t2s-secret'];
    if (!_executeSecretValid(secret)) {
      res.writeHead(401); res.end(JSON.stringify({ ok: false, error: 'Unauthorized' })); return;
    }
    if (!GH_TOKEN) { res.writeHead(500); res.end(JSON.stringify({ ok: false, error: 'GH_TOKEN not set on server' })); return; }
    if (!GH_BACKUP_REPO) { res.writeHead(500); res.end(JSON.stringify({ ok: false, error: 'GH_BACKUP_REPO not set on server' })); return; }
    req.on('data', () => {});
    req.on('end', async () => {
      try {
        // checkpoint private_post_backup (2026-10-27) — was an UNAUTHENTICATED
        // raw.githubusercontent.com fetch, which only ever worked because the repo was
        // public. A private repo returns 404 to an unauthenticated request regardless of
        // whether the file exists, so this must use the same authenticated GitHub API +
        // base64-decode pattern /backup-post already uses, pointed at GH_BACKUP_REPO.
        const bkApi = `https://api.github.com/repos/${GH_BACKUP_REPO}/contents/posts_backup.json`;
        const bkR = await ft(bkApi, { headers: { 'Authorization': `token ${GH_TOKEN}`, 'Accept': 'application/vnd.github.v3+json' } }, 8000);
        // checkpoint private_post_backup (2026-10-27, Codex round 2) — 404 means "no backup
        // written yet" (e.g. a brand-new private repo before the first post), same as
        // /backup-post's own GET already treats it — not a real failure. Any OTHER non-2xx
        // still is.
        if (!bkR.ok && bkR.status !== 404) {
          const errText = await bkR.text().catch(() => '');
          res.writeHead(502); res.end(JSON.stringify({ ok: false, error: `GitHub GET ${bkR.status}` }));
          console.error('[restore] backup fetch failed:', bkR.status, errText.slice(0, 200)); return;
        }
        const bkJson = bkR.ok ? await bkR.json() : {};
        const backup = bkJson.content ? JSON.parse(Buffer.from(bkJson.content.replace(/\n/g, ''), 'base64').toString()) : { posts: [] };
        const backupPosts = backup.posts || [];
        if (!backupPosts.length) { res.writeHead(200); res.end(JSON.stringify({ ok: true, restored: 0, message: 'Backup is empty' })); return; }
        // Fetch existing Supabase post IDs
        const sbR = await ft(`${SB_URL}/rest/v1/posts?select=id&limit=1000`, { headers: { 'apikey': SB_KEY, 'Authorization': `Bearer ${SB_KEY}` } }, 8000);
        const existing = await sbR.json();
        const existingIds = new Set((existing || []).map(p => p.id));
        const toRestore = backupPosts.filter(p => !existingIds.has(p.id));
        let restored = 0;
        for (const post of toRestore) {
          try {
            await fetch(`${SB_URL}/rest/v1/posts`, {
              method: 'POST',
              headers: { 'apikey': SB_KEY, 'Authorization': `Bearer ${SB_KEY}`, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
              body: JSON.stringify({ id: post.id, content: post.content, post_type: post.post_type, audience: post.audience, allow_sharing: post.allow_sharing ?? true, is_deleted: false, sent_at: post.sent_at, parent_id: post.parent_id || null })
            });
            restored++;
          } catch(e) { console.warn('[restore] skip', post.id, e.message); }
        }
        res.writeHead(200); res.end(JSON.stringify({ ok: true, restored, total: backupPosts.length }));
      } catch(e) { res.writeHead(500); res.end(JSON.stringify({ ok: false, error: e.message })); }
    });
    return;
  }

  // ── BUG REPORT — POST /report-issue ─────────────────────────────────────────
  if (req.method === 'OPTIONS' && urlPath === '/report-issue') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type,x-t2s-secret' });
    res.end(); return;
  }
  if (req.method === 'POST' && urlPath === '/report-issue') {
    if (_DISABLE_REPORT_ISSUE) { _send503('/report-issue', res); return; }
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', 'application/json');
    const secret = req.headers['x-t2s-secret'];
    if (!_executeSecretValid(secret)) {
      res.writeHead(401); res.end(JSON.stringify({ ok: false, error: 'Unauthorized' })); return;
    }
    let body = '';
    req.on('data', c => { body += c; });
    req.on('end', async () => {
      let data = {};
      try { data = JSON.parse(body); } catch { res.writeHead(400); res.end(JSON.stringify({ ok: false, error: 'Invalid JSON' })); return; }
      const { tab = 'Unknown', description = '', screenshot = null, screenshotType = 'image/jpeg', reportedAt } = data;
      const istTime = new Date(reportedAt || Date.now()).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour12: true, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
      try {
        // 1. Telegram text message
        await tgSend(`🐛 <b>Bug Report</b>\n<b>Tab:</b> ${tab}\n<b>Time:</b> ${istTime} IST\n\n${description}`);

        // 2. Upload screenshot to GitHub + send Telegram photo
        if (screenshot && GH_TOKEN) {
          const filename = `bug_screenshots/${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.jpg`;
          const api = `https://api.github.com/repos/${GH_REPO}/contents/${filename}`;
          const hdrs = { 'Authorization': `token ${GH_TOKEN}`, 'Accept': 'application/vnd.github.v3+json', 'Content-Type': 'application/json' };
          try {
            await ft(api, { method: 'PUT', headers: hdrs, body: JSON.stringify({ message: `bug: ${tab}`, content: screenshot, branch: 'main' }) }, 15000);
            const rawUrl = `https://raw.githubusercontent.com/${GH_REPO}/main/${filename}`;
            await tgSendPhoto(rawUrl, `📸 ${tab}`);
          } catch(e) { console.error('[report-issue] screenshot upload:', e.message); }
        }

        // 3. Claude API — structured analysis + auto-fix patch
        let suggestion = '', patchData = null;
        if (ANTHROPIC_KEY) {
          try {
            const userText = `Bug report — Tab: ${tab}\n${description}`;
            const userContent = screenshot
              ? [{ type: 'image', source: { type: 'base64', media_type: screenshotType, data: screenshot } }, { type: 'text', text: userText }]
              : userText;
            const aiRes = await fetch('https://api.anthropic.com/v1/messages', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'x-api-key': ANTHROPIC_KEY, 'anthropic-version': '2023-06-01' },
              body: JSON.stringify({
                model: 'claude-sonnet-4-6', max_tokens: 800,
                system: `You are a bug-triage assistant for the Trade2Spend PWA.
Files: admin.html (Admin PWA at app.trade2spend.com/admin.html), index.html (Member PWA at app.trade2spend.com), server.js (Node.js VM at api.trade2spend.com).
Respond in EXACTLY this format — two sections, nothing else:

ANALYSIS:
<root cause in 1-2 sentences — name the specific function/CSS class/variable>

PATCH:
{"file":"<filename>","find":"<exact unique short string from source to replace>","replace":"<fixed string>"}

Rules for PATCH: "find" must be unique in the file and minimal. If patch cannot be determined precisely, use "find":null.`,
                messages: [{ role: 'user', content: userContent }]
              })
            });
            const aiData = await aiRes.json();
            suggestion = aiData?.content?.[0]?.text || '';
            // Parse structured response
            const aIdx = suggestion.indexOf('ANALYSIS:\n');
            const pIdx = suggestion.indexOf('\nPATCH:\n');
            const analysis = aIdx !== -1 ? suggestion.slice(aIdx + 10, pIdx !== -1 ? pIdx : undefined).trim() : suggestion;
            if (pIdx !== -1) {
              try { patchData = JSON.parse(suggestion.slice(pIdx + 8).trim()); } catch {}
            }
            // Map "Broken in" selection to target file
            const fileMap2 = {
              'admin': 'admin.html', 'member': 'index.html',
              'backend': 'server.js', 'vm': 'server.js', 'login': 'index.html'
            };
            const tabLower = tab.toLowerCase();
            let targetFile = patchData?.file || 'admin.html';
            for (const [k, v] of Object.entries(fileMap2)) { if (tabLower.includes(k)) { targetFile = v; break; } }

            // If Claude produced a precise patch, offer one-tap apply
            if (patchData?.find && GH_TOKEN) {
              const uuid = Date.now().toString(36);
              _pendingBugFixes[uuid] = { file: targetFile, find: patchData.find, replace: patchData.replace || '', summary: analysis };
              await tgSend(
                `🤖 <b>Claude's Fix</b>\n\n${analysis}\n\n<b>File:</b> ${targetFile}\n<b>Patch ready</b> — tap to apply:`,
                { inline_keyboard: [[
                  { text: '✅ Apply Fix', callback_data: `bugfix_apply:${uuid}` },
                  { text: '❌ Skip',      callback_data: `bugfix_skip:${uuid}` }
                ]]}
              );
            } else {
              // Fallback: fetch real code from GitHub and retry Claude with context
              if (analysis) await tgSend(`🤖 <b>Claude's initial read:</b>\n${analysis}\n\n⏳ Fetching code context for a precise fix...`);
              try {
                const ghFileMap3 = { 'admin.html': 'admin.html', 'index.html': 'index.html', 'server.js': 'server_deploy.js' };
                const rawUrl = `https://raw.githubusercontent.com/${GH_REPO}/main/${ghFileMap3[targetFile] || targetFile}?t=${Date.now()}`;
                const codeRes = await ft(rawUrl, {}, 15000);
                const fullCode = await codeRes.text();
                // Extract up to 400 relevant lines using keywords from description
                const keywords = description.toLowerCase().split(/\s+/).filter(w => w.length > 4);
                const lines = fullCode.split('\n');
                const matchedLines = new Set();
                lines.forEach((l, i) => { if (keywords.some(k => l.toLowerCase().includes(k))) { for (let j = Math.max(0,i-10); j <= Math.min(lines.length-1,i+10); j++) matchedLines.add(j); } });
                const snippet = matchedLines.size > 0
                  ? [...matchedLines].sort((a,b)=>a-b).slice(0, 400).map(i => `${i+1}: ${lines[i]}`).join('\n')
                  : lines.slice(0, 300).join('\n');
                // Retry Claude with code context
                const retry = await fetch('https://api.anthropic.com/v1/messages', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json', 'x-api-key': ANTHROPIC_KEY, 'anthropic-version': '2023-06-01' },
                  body: JSON.stringify({
                    model: 'claude-sonnet-4-6', max_tokens: 800,
                    system: `You are a bug-triage assistant for the Trade2Spend PWA. You are given a relevant code snippet from ${targetFile}. Respond in EXACTLY this format:

ANALYSIS:
<root cause in 1-2 sentences>

PATCH:
{"file":"${targetFile}","find":"<exact unique string from the snippet>","replace":"<fixed string>"}

Rules: "find" must appear exactly once in the snippet. Minimal change only. If still uncertain, use "find":null.`,
                    messages: [{ role: 'user', content: [
                      ...(screenshot ? [{ type: 'image', source: { type: 'base64', media_type: screenshotType, data: screenshot } }] : []),
                      { type: 'text', text: `Bug: Tab=${tab}\n${description}\n\nCode snippet from ${targetFile}:\n\`\`\`\n${snippet}\n\`\`\`` }
                    ]}]
                  })
                });
                const retryData = await retry.json();
                const retryText = retryData?.content?.[0]?.text || '';
                const rAIdx = retryText.indexOf('ANALYSIS:\n');
                const rPIdx = retryText.indexOf('\nPATCH:\n');
                const retryAnalysis = rAIdx !== -1 ? retryText.slice(rAIdx + 10, rPIdx !== -1 ? rPIdx : undefined).trim() : retryText;
                let retryPatch = null;
                if (rPIdx !== -1) { try { retryPatch = JSON.parse(retryText.slice(rPIdx + 8).trim()); } catch {} }

                if (retryPatch?.find) {
                  const uuid = Date.now().toString(36);
                  _pendingBugFixes[uuid] = { file: targetFile, find: retryPatch.find, replace: retryPatch.replace || '', summary: retryAnalysis };
                  await tgSend(
                    `🤖 <b>Claude's Fix (with code context)</b>\n\n${retryAnalysis}\n\n<b>File:</b> ${targetFile}\n<b>Patch ready</b> — tap to apply:`,
                    { inline_keyboard: [[
                      { text: '✅ Apply Fix', callback_data: `bugfix_apply:${uuid}` },
                      { text: '❌ Skip',      callback_data: `bugfix_skip:${uuid}` }
                    ]]}
                  );
                } else {
                  await tgSend(`⚠️ <b>Auto-fix not possible</b>\n\n${retryAnalysis || analysis || 'Claude could not determine the exact fix.'}\n\nThe bug report has been saved. Describe it again at the start of your next Claude Code session — it will be fixed immediately with full code access.`);
                }
              } catch(e) {
                console.error('[report-issue] fallback retry:', e.message);
                await tgSend(`⚠️ <b>Auto-fix not possible</b>\n\n${analysis || 'Claude could not determine the fix.'}\n\nDescribe this issue at the start of your next Claude Code session — it will be fixed immediately.`);
              }
            }
          } catch(e) { console.error('[report-issue] Claude:', e.message); }
        }

        res.writeHead(200); res.end(JSON.stringify({ ok: true, suggestion }));
      } catch(e) { res.writeHead(500); res.end(JSON.stringify({ ok: false, error: e.message })); }
    });
    return;
  }

  // TOTP login from PWA — POST /totp-login
  if (req.method === 'POST' && urlPath === '/totp-login') {
    const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
    if (!kvLock(`totp_ip_${ip}`, 60)) {
      res.writeHead(429, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify({ ok: false, error: 'One attempt per minute. Wait for a fresh TOTP code.' }));
      return;
    }
    let body = '';
    req.on('data', c => { body += c; });
    req.on('end', async () => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Content-Type', 'application/json');
      let data = {};
      try { data = JSON.parse(body); } catch {}
      const totp = String(data.totp || '').trim();
      if (!/^\d{6}$/.test(totp)) {
        res.writeHead(400);
        res.end(JSON.stringify({ ok: false, error: 'Enter your 6-digit TOTP.' }));
        return;
      }
      try {
        const ok = await loginKotak(totp);
        if (ok) {
          if (isMarketHours() && !marketScraperInterval) startMarketScraper();
          res.writeHead(200);
          res.end(JSON.stringify({ ok: true, message: 'Kotak connected. Live CMP tracking started.' }));
        } else {
          res.writeHead(401);
          res.end(JSON.stringify({ ok: false, error: 'TOTP rejected by Kotak. Wait for a fresh code and try again.' }));
        }
      } catch(e) {
        kvUnlock(`totp_ip_${ip}`);
        res.writeHead(500);
        res.end(JSON.stringify({ ok: false, error: 'Server error: ' + e.message }));
      }
    });
    return;
  }

  // Send push notifications — POST /send-push
  if (req.method === 'POST' && urlPath === '/send-push') {
    const secret = req.headers['x-t2s-secret'];
    if (!_executeSecretValid(secret)) {
      res.writeHead(401, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }));
      return;
    }
    let rawBody = '';
    req.on('data', c => { rawBody += c; });
    req.on('end', async () => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Content-Type', 'application/json');
      let payload = {};
      try { payload = JSON.parse(rawBody); } catch {}
      let { title = 'Trade2Spend', body: msgBody = 'New update', tag = 't2s-notif', url = 'https://app.trade2spend.com/#updates', postId } = payload;
      if (payload.audience === 'cug_test') url = 'https://app.trade2spend.com/uat.html#updates';
      // T2S-PROD-20260815-002: postId-based dedup — each postId is pushed exactly once, persists across VM restarts
      if (postId) {
        if (_pushSentMap.has(postId)) {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
          res.end(JSON.stringify({ ok: true, sent: 0, skipped: 'already_sent' }));
          return;
        }
        _pushSentMap.set(postId, Date.now()); // lock immediately — handles race conditions from double-tap
        savePushSent();
      } else {
        // Fallback body dedup for callers that don't pass postId
        const _pNow = Date.now();
        if (msgBody === _lastPushBody && _pNow - _lastPushTs < 30000) {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
          res.end(JSON.stringify({ ok: true, sent: 0, skipped: 'dedup' }));
          return;
        }
        _lastPushBody = msgBody;
        _lastPushTs   = _pNow;
      }
      // Reference body shown to free members (full content only for paid)
      const _freeBody = { 'trade_alert': '📊 Trade Alert — Open app to view', 'follow_up': '📊 Trade Update — Open app to view', 'market_update': '📈 Market Update — Open app to view', 'general': '💬 New Message — Open app to view' }[payload.post_type] || '🔔 New Update — Open app to view';
      try {
        // CUG routing — audience=cug_test sends only to CUG member devices
        let subs;
        if (payload.audience === 'cug_test') {
          const cugMembers = await sbFetch(`members?mobile=in.(${CUG_MOBILES.map(m => m.replace(/\+/g, '%2B')).join(',')})&select=id`);
          const cugIds = (cugMembers || []).map(m => m.id);
          if (!cugIds.length) { res.writeHead(200); res.end(JSON.stringify({ ok: true, sent: 0, skipped: 'no_cug_members' })); return; }
          subs = await sbFetch(`push_subscriptions?member_id=in.(${cugIds.join(',')})&select=id,member_id,subscription_json&order=last_used.desc`);
        } else {
          subs = await sbFetch('push_subscriptions?select=id,member_id,subscription_json&order=last_used.desc');
        }
        // Build member tier+status map for content filtering and disabled-member skip
        const _allMembers = await sbFetch('members?select=id,tier,status').catch(() => []);
        const _tierMap = Object.fromEntries((_allMembers || []).map(m => [m.id, { tier: m.tier, status: m.status }]));
        // Deduplicate by endpoint — one push per unique browser registration (handles multiple DB rows for same device)
        const _seenEps = new Set();
        const _dedupedSubs = subs.filter(sub => {
          try {
            const ep = (typeof sub.subscription_json === 'string' ? JSON.parse(sub.subscription_json) : sub.subscription_json).endpoint;
            if (_seenEps.has(ep)) return false;
            _seenEps.add(ep);
            return true;
          } catch { return true; }
        });
        // Unique tag per post — prevents notifications from collapsing each other when multiple posts arrive quickly
        const _notifTag = postId ? `t2s-post-${postId.slice(0, 8)}` : tag;
        // Send to ALL subscribed devices (per-member dedup removed — allows all devices to receive)
        const _pResults = await Promise.all(_dedupedSubs.map(async sub => {
          try {
            const memberInfo = sub.member_id ? _tierMap[sub.member_id] : null;
            if (memberInfo && memberInfo.status === 'disabled') return { id: sub.id, skipped: true };
            const notifBody = (memberInfo && memberInfo.tier === 'paid') ? msgBody : _freeBody;
            const sc = await sendWebPush(sub.subscription_json, JSON.stringify({ title, body: notifBody, tag: _notifTag, url }));
            return { id: sub.id, expired: sc === 410 || sc === 404 };
          } catch(e) { return { id: sub.id, failed: true }; }
        }));
        const sent    = _pResults.filter(r => !r.expired && !r.failed && !r.skipped).length;
        const failed  = _pResults.filter(r => r.failed).length;
        const skipped = _pResults.filter(r => r.skipped).length;
        const toDelete = _pResults.filter(r => r.expired).map(r => r.id);
        for (const id of toDelete) {
          await sbFetch(`push_subscriptions?id=eq.${id}`, { method: 'DELETE', headers: { 'Prefer': 'return=minimal' } }).catch(() => {});
        }
        console.log(`Push: ${sent} sent, ${failed} failed, ${skipped} skipped (disabled), ${toDelete.length} expired cleaned`);
        res.writeHead(200);
        res.end(JSON.stringify({ ok: true, sent, failed, skipped, cleaned: toDelete.length, total: subs.length }));
      } catch (e) {
        console.error('/send-push error:', e.message);
        res.writeHead(500);
        res.end(JSON.stringify({ ok: false, error: e.message }));
      }
    });
    return;
  }

  // Test push — sends a single notification to one specific device (no secret needed, member-targeted)
  if (req.method === 'POST' && urlPath === '/test-push') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', 'application/json');
    let rawBody = '';
    req.on('data', c => rawBody += c);
    req.on('end', async () => {
      try {
        const { memberId, deviceId } = JSON.parse(rawBody || '{}');
        if (!memberId) { res.writeHead(400); res.end(JSON.stringify({ ok: false, error: 'memberId required' })); return; }
        const subs = await sbFetch(`push_subscriptions?member_id=eq.${memberId}&device_id=eq.${encodeURIComponent(deviceId || 'web')}&select=id,subscription_json`);
        if (!subs || !subs.length) { res.writeHead(404); res.end(JSON.stringify({ ok: false, error: 'No subscription found — try tapping the bell again.' })); return; }
        const sc = await sendWebPush(subs[0].subscription_json, JSON.stringify({
          title: '✅ Trade Alerts Active',
          body: 'You will now get instant notifications whenever a new trade or update is posted.',
          tag: 't2s-test',
          url: 'https://app.trade2spend.com/#updates'
        }));
        if (sc === 410 || sc === 404) {
          await sbFetch(`push_subscriptions?id=eq.${subs[0].id}`, { method: 'DELETE', headers: { 'Prefer': 'return=minimal' } }).catch(() => {});
          res.writeHead(410); res.end(JSON.stringify({ ok: false, error: 'Subscription expired — please tap the bell again.' })); return;
        }
        res.writeHead(200); res.end(JSON.stringify({ ok: true }));
      } catch(e) {
        console.error('/test-push error:', e.message);
        res.writeHead(500); res.end(JSON.stringify({ ok: false, error: e.message }));
      }
    });
    return;
  }

  // Immediate contract refresh — called by admin PWA after posting a new trade alert
  // checkpoint public_control_keys (2026-10-19): key check removed (Tushar's decision) — same
  // reasoning as the GET variant above: no destructive action, also called from the
  // member-facing app which has no access to the admin secret.
  if (req.method === 'POST' && urlPath === '/refresh-contracts') {
    _activeContractsTs = 0; // bypass 60s cache so new contract is picked up immediately
    await refreshActiveContracts().catch(() => {});
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify({ ok: true, contracts: _activeContracts.length }));
    return;
  }

  // CORS preflight for PWA requests
  // checkpoint stage1_live_incident_fix (2026-12-05) — this handler matches ANY OPTIONS
  // request for ANY path, and it runs before every path-specific OPTIONS handler later in
  // this file (at least 10 of them), so none of those ever actually execute — this one's own
  // header list is the only one that ever takes effect, for every route. It predates
  // x-t2s-admin-token (added 2026-11-28, only ever actually sent by a live client starting
  // with this morning's Release 1 deploy) and was never updated to include it, so the admin
  // app's /prod-sb calls (the only caller that sends this specific header — every other route
  // either needs no custom header beyond Content-Type, or needs x-t2s-secret/x-t2s-uat/
  // x-t2s-prod, already listed below) were silently blocked by the browser's own CORS check
  // before ever reaching the server, surfacing as "Failed to fetch" client-side with nothing
  // to see server-side. Root-caused live, 2026-12-05 — not introduced by today's Stage 1 work.
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, x-t2s-secret, x-t2s-uat, x-t2s-prod, x-t2s-admin-token'
    });
    res.end();
    return;
  }

  // ── FREE ACCESS REQUEST SYSTEM ───────────────────────────────────────────────
  // checkpoint stage1_core_request_port (2026-12-05): the old POST /submit-access-request
  // route (client-known-memberId shape, feature_flags/free_access inline checks, Telegram
  // notify WITH inline approve/reject/block buttons) is retired here — confirmed zero real
  // callers anywhere in the project before removal. Replaced by POST /prod-submit-access-request
  // above (mobile-based, auto-creates the member, UAT's already-tested canonical validation
  // order: device-block → rate-limit → member lookup/create → status/cooldown checks →
  // consent-before-request). Two intentional behavior differences from the old route, not
  // carried over because UAT's tested version doesn't have them either — flagged, not
  // silently dropped: (1) no feature_flags.free_access_requests_enabled kill-switch check,
  // (2) no explicit "you already have free_access" short-circuit (a member with free_access
  // already true can still submit; the admin Requests tab simply won't show anything
  // inconsistent since approval only ever sets free_access=true, already true stays true).
  //
  // checkpoint piece4_telegram_cleanup (2026-12-12) — the PATCH /access-requests/:id route
  // that used to sit here, and its only caller (3 Telegram-callback branches in
  // Trading_Bot/trading_bot_v8.py), are both removed as dead code. Full reasoning and
  // rollback: see the DEPLOY: T2S-PROD-20261212-004 entry at the top of this file.

  // Track analytics events — POST /track-event
  if (req.method === 'POST' && urlPath === '/track-event') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', 'application/json');
    let rawBody = '';
    req.on('data', c => rawBody += c);
    req.on('end', async () => {
      try {
        const { memberId, events } = JSON.parse(rawBody || '{}');
        if (!memberId || !Array.isArray(events) || !events.length) { res.writeHead(400); res.end(JSON.stringify({ ok: false, error: 'memberId and events[] required' })); return; }
        const rows = events.slice(0, 50).map(e => ({ member_id: memberId, event_type: e.type || 'unknown', event_data: e.data || {} }));
        await sbFetch('analytics_events', { method: 'POST', body: JSON.stringify(rows) });
        res.writeHead(200); res.end(JSON.stringify({ ok: true, recorded: rows.length }));
      } catch (e) {
        console.error('/track-event error:', e.message);
        res.writeHead(500); res.end(JSON.stringify({ ok: false, error: e.message }));
      }
    });
    return;
  }

  // Telegram webhook — POST /
  // Disconnect Kotak session — POST /logout-kotak
  if (req.method === 'POST' && urlPath === '/logout-kotak') {
    // checkpoint logout_kotak_auth (2026-10-18, Finding K) — was zero-auth; anyone
    // could kill the live Kotak session. Mirrors the existing EXECUTE_SECRET-only
    // guard already used by /execute, /push-trades, etc. (server.js).
    const secret = req.headers['x-t2s-secret'];
    if (!_executeSecretValid(secret)) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }));
      return;
    }
    session.token     = null;
    session.sid       = null;
    session.rid       = null;
    session.auth      = null;
    session.lastLogin = 0;
    await saveState();
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  // ── UAT PIN VERIFY/SETUP (checkpoint pin_hash_consolidated, 2026-10-18) ──────
  // Finding O fix, UAT scope only. Replaces client-side SHA-256+static-salt
  // compute-and-compare (login_uat.html hashPin / uat.html _faHashPin) with a
  // server-side bcrypt check — the stored pin_hash value never appears in any
  // response body. Ships to production automatically whenever Tushar's planned
  // UAT→production release happens (per checkpoint pin_hash_final_scope).
  if (req.method === 'OPTIONS' && (urlPath === '/uat-verify-pin' || urlPath === '/uat-setup-pin')) {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' });
    res.end(); return;
  }

  if (req.method === 'POST' && (urlPath === '/uat-verify-pin' || urlPath === '/uat-setup-pin')) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    // No static-key gate here by design — a login/setup endpoint has to be reachable
    // before any credential exists. Real protection is the per-device + per-account
    // lockout enforced below (DB-side, can't be reset by the caller) plus this
    // per-IP rate limit as a supplementary guard (checkpoint pin_hash_endpoints).
    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
    const nowMs = Date.now();
    if (!_pinRate.has(ip)) _pinRate.set(ip, { count: 0, reset: nowMs + 5 * 60 * 1000 });
    const rl = _pinRate.get(ip);
    if (nowMs > rl.reset) { rl.count = 0; rl.reset = nowMs + 5 * 60 * 1000; }
    rl.count++;
    if (rl.count > 20) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Too many requests. Please wait a few minutes.' }));
      return;
    }

    // checkpoint uat_phase5_rls_prep (2026-11-24) — this route now depends on the private key
    // (sbFetchUat/sbHeaders switched above), so this guard checks that key, not the old public one.
    if (!UAT_SB_SVC_KEY) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'UAT_SUPABASE_SERVICE_KEY not set on server' })); return;
    }

    let rawBody = '';
    req.on('data', c => rawBody += c);
    req.on('end', async () => {
      res.writeHead(200, { 'Content-Type': 'application/json' }); // soft-fail pattern — body carries success/failure, matches /knowledge-ask convention
      try {
        const parsed = JSON.parse(rawBody || '{}');
        const pin = String(parsed.pin || '');
        const deviceId = String(parsed.device_id || '');
        if (!/^\d{4}$/.test(pin) || !deviceId) { res.end(JSON.stringify({ success: false })); return; }
        const deviceType = /Mobi|Android/i.test(req.headers['user-agent'] || '') ? 'mobile' : 'desktop';
        const nowIso = new Date().toISOString();

        // ── Cross-account "fishing" device block (checkpoint device_fishing_lock) — shared by
        // both /uat-setup-pin and /uat-verify-pin, checked first since it's independent of
        // which member is being targeted. blocked_until===null means permanent (existing
        // admin-managed block); a future blocked_until is a temporary, self-expiring block.
        const _devBlocks = await sbFetchUat(`device_blocks?device_id=eq.${encodeURIComponent(deviceId)}&select=blocked_until`);
        if (_devBlocks && _devBlocks.some(b => b.blocked_until === null || new Date(b.blocked_until) > new Date())) {
          res.end(JSON.stringify({ success: false, deviceBlocked: true })); return;
        }

        // ── POST /uat-setup-pin ───────────────────────────────────────────────
        if (urlPath === '/uat-setup-pin') {
          const mobile = String(parsed.mobile || '');
          if (!/^\+91\d{10}$/.test(mobile) || PIN_WEAK_LIST.includes(pin)) { res.end(JSON.stringify({ success: false })); return; }
          const members = await sbFetchUat(`members?mobile=eq.${encodeURIComponent(mobile)}&status=eq.enabled&select=id,tier,is_admin,free_access`);
          if (!members || !members.length) { res.end(JSON.stringify({ success: false })); return; }
          const memberId = members[0].id;
          const _setupMember = members[0];

          // checkpoint pin_reset_device_lock (2026-10-29) — if this member has ANY historical
          // successful login (any device, any time), this is a post-"Reset PIN" re-setup, not
          // a first-time signup. Require the CALLING device to itself have a prior login_success
          // for this member. audit_log rows are never touched by the admin "Reset PIN" action
          // (unlike sessions.is_active, which that action clears for every device) — so this is
          // the one reset-proof signal of "this device really logged in before." Fails CLOSED:
          // if the audit_log lookup itself errors, never proceed as if no history exists.
          const priorAnySuccess = await sbFetchUat(`audit_log?event_type=eq.login_success&member_id=eq.${memberId}&select=device_id&limit=1`);
          if (!Array.isArray(priorAnySuccess)) { res.end(JSON.stringify({ success: false })); return; }
          if (priorAnySuccess.length) {
            const priorThisDevice = await sbFetchUat(`audit_log?event_type=eq.login_success&member_id=eq.${memberId}&device_id=eq.${deviceId}&select=id&limit=1`);
            if (!Array.isArray(priorThisDevice) || !priorThisDevice.length) { res.end(JSON.stringify({ success: false, deviceNotRegistered: true })); return; }
          } else {
            // checkpoint pin_setup_first_time_device_lock (2026-11-22) — TRUE first-time setup
            // (zero login history). A self-registered applicant always has an access_requests
            // row carrying the device_id they applied from, filed BEFORE free_access is ever
            // granted — so require the calling device to match one of THIS member's request
            // rows (any status, not just 'approved': a row can move to rejected/blocked/
            // inactivity-revoked before the member ever gets to PIN setup, and that must not
            // silently drop device protection — Codex-found gap, fixed here by not filtering on
            // status at all). A member with ZERO access_requests rows (added directly via
            // admin_uat.html's addMember(), e.g. paid members) has no device to check against —
            // allowed from any device, unchanged from today (Tushar's explicit accepted risk,
            // 2026-11-22: exploiting this needs an attacker to win a precise timing race against
            // the real member, who will also be setting up around the same time).
            const approvedReqs = await sbFetchUat(`access_requests?member_id=eq.${memberId}&select=device_id`);
            if (!Array.isArray(approvedReqs)) { res.end(JSON.stringify({ success: false })); return; }
            // checkpoint pin_setup_device_lock_null_fix (2026-11-22, Codex-found) — a row with
            // no device_id (e.g. an older request from before device tracking existed) carries
            // NO evidence either way. Only rows that actually recorded a device are compared;
            // ignoring the rest means a legacy no-device row can never wrongly block a real
            // member, while a real device mismatch still blocks exactly as before.
            const approvedReqsWithDevice = approvedReqs.filter(r => r.device_id);
            if (approvedReqsWithDevice.length && !approvedReqsWithDevice.some(r => r.device_id === deviceId)) {
              res.end(JSON.stringify({ success: false, deviceMismatch: true })); return;
            }
          }

          // Concurrent-session-limit handling — mirrors existing client logic exactly
          // (login_uat.html processSetupPin / uat.html _faSetupPin2), just server-side.
          // Moved BEFORE the pin_hash write (checkpoint pin_reset_device_lock) — this used to
          // run AFTER the PIN was already saved, so a limitReached rejection left the member
          // with no PIN and no way to retry setup. Now nothing is written until every check passes.
          // checkpoint device_limit_atomic (2026-12-04) — the whole check->write->recheck
          // sequence now runs inside withUatMemberDeviceLock, closing the concurrent-request
          // race (fullscope_2device round 2 BLOCKER). Logic inside is unchanged; only the
          // res.end()+return calls become a return value the caller acts on afterward.
          const _setupLimit = await withUatMemberDeviceLock(memberId, async () => {
            const allActive = await _uatFreshActiveSessions(memberId); // session_24h
            if (allActive && allActive.length >= 2) return { ok: false, reason: 'limitReached' };

            const newHash = bcrypt.hashSync(pin, 10);
            // Atomic conditional write — exactly one caller can ever win this transition.
            // A 0-row response means pin_hash was already non-null (lost the race, or
            // nothing to set) — checkpoint pin_hash_setup_identity's agreed mitigation.
            const written = await sbFetchUat(`members?id=eq.${memberId}&pin_hash=is.null`, { method: 'PATCH', body: JSON.stringify({ pin_hash: newHash }) });
            if (!written || !written.length) return { ok: false, reason: 'alreadySet' };
            // Reactivate a pre-existing (e.g. previously-locked, is_active:false) row for this
            // exact device instead of inserting a second one for the same (member,device) pair.
            const priorRow = await sbFetchUat(`sessions?member_id=eq.${memberId}&device_id=eq.${deviceId}&select=id`);
            if (priorRow && priorRow.length) {
              // checkpoint device_type_refresh_fix (2026-12-10) — also write the freshly-detected
              // device_type on reactivation, not just on first insert (was staying stuck at
              // whatever this row's very first login detected, forever).
              await sbFetchUat(`sessions?id=eq.${priorRow[0].id}`, { method: 'PATCH', body: JSON.stringify({ is_active: true, last_active: nowIso, failed_attempts_today: 0, locked_until: null, device_type: deviceType }) });
            } else {
              await sbFetchUat('sessions', { method: 'POST', body: JSON.stringify({ member_id: memberId, device_id: deviceId, device_type: deviceType, device_name: 'Unknown', is_active: true, last_active: nowIso }) });
            }
            // Defensive second check — the lock already prevents the race; this stays as a
            // safety net (e.g. if `_uatFreshActiveSessions`'s own "fresh" definition changes).
            const recheck = await _uatFreshActiveSessions(memberId); // session_24h
            if (recheck && recheck.length > 2) {
              await sbFetchUat(`sessions?member_id=eq.${memberId}&device_id=eq.${deviceId}&is_active=eq.true`, { method: 'PATCH', body: JSON.stringify({ is_active: false }), headers: { 'Prefer': 'return=minimal' } });
              return { ok: false, reason: 'limitReached' };
            }
            return { ok: true };
          });
          if (!_setupLimit.ok) { res.end(JSON.stringify({ success: false, [_setupLimit.reason]: true })); return; }
          // checkpoint pin_reset_device_lock (2026-10-29) — mirrors /uat-verify-pin's own
          // login_success write (same fire-and-forget best-effort pattern, not a hard
          // guarantee — Codex-noted), so a first-time setup is USUALLY recognized as "this
          // device has logged in before" the next time this member goes through a PIN reset.
          sbFetchUat('audit_log', { method: 'POST', body: JSON.stringify({ event_type: 'login_success', member_id: memberId, device_id: deviceId, device_type: deviceType, event_data: { tier: _setupMember.tier, via: 'setup' } }) }).catch(() => {});
          // checkpoint stage1_posts_gatekeeper (2026-10-25) — issue a real login-proof,
          // additive field only, nothing existing removed/renamed.
          const _setupToken = _issueMemberToken(memberId, deviceId, _setupMember.tier, _setupMember.is_admin, _setupMember.free_access);
          if (_uatActivity) _uatActivity.savePass(_setupToken, memberId, deviceId, MEMBER_TOKEN_TTL_MS).catch(e => console.error('[uat-activity] savePass', e.message)); // activity_stage2
          res.end(JSON.stringify({ success: true, sessionToken: _setupToken })); return;
        }

        // ── POST /uat-verify-pin ──────────────────────────────────────────────
        const memberId = String(parsed.member_id || '');
        if (!memberId) { res.end(JSON.stringify({ success: false })); return; }
        const members = await sbFetchUat(`members?id=eq.${memberId}&select=id,status,pin_hash,tier,free_access,is_admin`);
        // "disabled" is safe to reveal here — the caller already passed the earlier mobile-number
        // lookup to obtain this member_id, and the client already showed this exact message
        // before this fix (preserving existing behaviour, not a new disclosure).
        if (!members || !members.length || members[0].status === 'disabled') { res.end(JSON.stringify({ success: false, disabled: true })); return; }
        const member = members[0];

        // Per-device lock check (checkpoint device_lock_scope, 2026-11-05) — scoped to THIS
        // device only. A lock on a different device for the same member must never block this
        // one (previously checked ANY session row for the member, which let a stranger's own
        // device-only lock wrongly block the real member's other device — live-confirmed bug).
        const deviceLock = await sbFetchUat(`sessions?member_id=eq.${memberId}&device_id=eq.${deviceId}&locked_until=gt.${encodeURIComponent(nowIso)}&select=locked_until&limit=1`);
        if (deviceLock && deviceLock.length) { res.end(JSON.stringify({ success: false, locked: true, locked_until: deviceLock[0].locked_until })); return; }

        if (!member.pin_hash) { res.end(JSON.stringify({ success: false })); return; }

        let isMatch = false;
        if (_pinIsBcrypt(member.pin_hash)) isMatch = bcrypt.compareSync(pin, member.pin_hash);
        else if (_pinIsLegacySha256(member.pin_hash)) isMatch = (_pinLegacyHash(pin) === member.pin_hash);
        // Any other stored format: isMatch stays false — fail closed, never silently authenticate.

        const existingSession = await sbFetchUat(`sessions?member_id=eq.${memberId}&device_id=eq.${deviceId}&select=id,is_active,failed_attempts_today`);
        const registeredRow = existingSession && existingSession.length ? existingSession[0] : null;
        const isRegisteredDevice = !!(registeredRow && registeredRow.is_active);

        if (isMatch) {
          if (_pinIsLegacySha256(member.pin_hash)) {
            sbFetchUat(`members?id=eq.${memberId}`, { method: 'PATCH', body: JSON.stringify({ pin_hash: bcrypt.hashSync(pin, 10) }) }).catch(() => {});
          }
          if (isRegisteredDevice) {
            // checkpoint device_type_refresh_fix (2026-12-10) — see note at the setup-pin
            // reactivation above; same fix, same reason.
            await sbFetchUat(`sessions?id=eq.${registeredRow.id}`, { method: 'PATCH', body: JSON.stringify({ last_active: nowIso, failed_attempts_today: 0, locked_until: null, device_type: deviceType }) });
            _uatFreshActiveSessions(memberId).catch(() => {}); // session_24h: also tidy this member's old rows (this device was just refreshed)
          } else {
            // checkpoint device_limit_atomic (2026-12-04) — same lock as /uat-setup-pin above;
            // shared per-member queue, since both routes can register a new device for the
            // same member. Logic inside is unchanged.
            const _verifyLimit = await withUatMemberDeviceLock(memberId, async () => {
              const allActive = await _uatFreshActiveSessions(memberId); // session_24h
              if (allActive && allActive.length >= 2) return { ok: false };
              // registeredRow here, if present, is a dead (is_active:false) row for this exact
              // device — e.g. one that was previously locked as an unregistered device and has
              // now proven it knows the PIN. Reactivate it rather than inserting a duplicate.
              if (registeredRow) {
                // checkpoint device_type_refresh_fix (2026-12-10) — see note at the setup-pin
                // reactivation above; same fix, same reason.
                await sbFetchUat(`sessions?id=eq.${registeredRow.id}`, { method: 'PATCH', body: JSON.stringify({ is_active: true, last_active: nowIso, failed_attempts_today: 0, locked_until: null, device_type: deviceType }) });
              } else {
                await sbFetchUat('sessions', { method: 'POST', body: JSON.stringify({ member_id: memberId, device_id: deviceId, device_type: deviceType, device_name: 'Unknown', is_active: true, last_active: nowIso }) });
              }
              const recheck = await _uatFreshActiveSessions(memberId); // session_24h
              if (recheck && recheck.length > 2) {
                await sbFetchUat(`sessions?member_id=eq.${memberId}&device_id=eq.${deviceId}&is_active=eq.true`, { method: 'PATCH', body: JSON.stringify({ is_active: false }), headers: { 'Prefer': 'return=minimal' } });
                return { ok: false };
              }
              return { ok: true };
            });
            if (!_verifyLimit.ok) { res.end(JSON.stringify({ success: false, limitReached: true })); return; }
          }
          sbFetchUat('audit_log', { method: 'POST', body: JSON.stringify({ event_type: 'login_success', member_id: memberId, device_id: deviceId, device_type: deviceType, event_data: { tier: member.tier } }) }).catch(() => {});
          // checkpoint stage1_posts_gatekeeper (2026-10-25) — issue a real login-proof,
          // additive field only, nothing existing removed/renamed.
          const _verifyToken = _issueMemberToken(memberId, deviceId, member.tier, member.is_admin, member.free_access);
          if (_uatActivity) _uatActivity.savePass(_verifyToken, memberId, deviceId, MEMBER_TOKEN_TTL_MS).catch(e => console.error('[uat-activity] savePass', e.message)); // activity_stage2
          res.end(JSON.stringify({ success: true, sessionToken: _verifyToken })); return;
        }

        // ── Wrong PIN — record the attempt FIRST, unconditionally, so the fishing check below
        // never undercounts (checkpoint device_fishing_lock, 2026-11-05) — this replaces the
        // two branch-local login_fail writes that used to run only on the non-lock path.
        await sbFetchUat('audit_log', { method: 'POST', body: JSON.stringify({ event_type: 'login_fail', member_id: memberId, device_id: deviceId, device_type: deviceType, event_data: {} }) }).catch(() => {});

        // ── Cross-account fishing detection (checkpoint device_fishing_lock) — device-scoped,
        // independent of the per-device lock below. Advisory/additive: if this check itself
        // errors, fail OPEN for this new layer only — the per-device/registered-device lock
        // below still fully applies regardless, so a transient error here never blocks a real
        // member, it only means this one bonus check was skipped for this attempt.
        try {
          const _fwFlag = await sbFetchUat(`feature_flags?key=eq.device_fishing_window_hours&select=value`);
          const _fwRaw = (_fwFlag && _fwFlag[0]) ? Number(_fwFlag[0].value) : NaN;
          const _fwHours = (Number.isFinite(_fwRaw) && _fwRaw > 0) ? _fwRaw : 24; // default 24h, change via feature_flags, no redeploy needed
          const _fwSince = new Date(Date.now() - _fwHours * 3600000).toISOString();
          const _fwRows = await sbFetchUat(`audit_log?event_type=eq.login_fail&device_id=eq.${deviceId}&created_at=gt.${encodeURIComponent(_fwSince)}&select=member_id`);
          const _fwDistinct = new Set((_fwRows || []).map(r => r.member_id)).size;
          if (_fwDistinct > 3) {
            const _priorEsc = await sbFetchUat(`audit_log?event_type=eq.device_fishing_lock&device_id=eq.${deviceId}&select=id`);
            const _escNum = (_priorEsc ? _priorEsc.length : 0) + 1;
            const _permanent = _escNum >= 3;
            const _blockBody = _permanent
              ? { device_id: deviceId, reason: `Fishing activity: ${_fwDistinct} different numbers tried within ${_fwHours}h (escalation ${_escNum} — permanent)` }
              : { device_id: deviceId, reason: `Fishing activity: ${_fwDistinct} different numbers tried within ${_fwHours}h (escalation ${_escNum} — temporary)`, blocked_until: new Date(Date.now() + 30 * 60000).toISOString() };
            await sbFetchUat('device_blocks', { method: 'POST', body: JSON.stringify(_blockBody) }).catch(() => {});
            sbFetchUat('audit_log', { method: 'POST', body: JSON.stringify({ event_type: 'device_fishing_lock', member_id: memberId, device_id: deviceId, device_type: deviceType, event_data: { distinct_members: _fwDistinct, window_hours: _fwHours, escalation: _escNum, permanent: _permanent } }) }).catch(() => {});
            res.end(JSON.stringify({ success: false, deviceBlocked: true })); return;
          }
        } catch (e) { /* fail open for this advisory layer only — see comment above */ }

        // ── Per-device attempt counting (compare-and-swap, no client-trusted state) ──────────
        if (isRegisteredDevice) {
          const oldCount = registeredRow.failed_attempts_today || 0;
          const newCount = oldCount + 1;
          let casOk = await sbFetchUat(`sessions?id=eq.${registeredRow.id}&failed_attempts_today=eq.${oldCount}`, { method: 'PATCH', body: JSON.stringify({ failed_attempts_today: newCount }) });
          if (!casOk || !casOk.length) { // lost the race once — one retry against the fresh value, no loop
            const fresh = await sbFetchUat(`sessions?id=eq.${registeredRow.id}&select=failed_attempts_today`);
            const freshCount = (fresh && fresh[0] ? (fresh[0].failed_attempts_today || 0) : oldCount) + 1;
            await sbFetchUat(`sessions?id=eq.${registeredRow.id}`, { method: 'PATCH', body: JSON.stringify({ failed_attempts_today: freshCount }) }).catch(() => {});
          }
          const finalCount = Math.max(newCount, oldCount + 1);
          if (finalCount >= MAX_ATTEMPTS_PIN) {
            const lu = new Date(Date.now() + LOCK_MINUTES_PIN * 60000).toISOString();
            // checkpoint device_lock_scope (2026-11-05, Tushar's explicit correction) — locks
            // ONLY this device's own row now, never every active session for the member. A
            // registered device failing 3 times must not also lock the member's OTHER device.
            await sbFetchUat(`sessions?id=eq.${registeredRow.id}`, { method: 'PATCH', body: JSON.stringify({ locked_until: lu, failed_attempts_today: finalCount }) }).catch(() => {});
            sbFetchUat('audit_log', { method: 'POST', body: JSON.stringify({ event_type: 'account_locked', member_id: memberId, device_id: deviceId, device_type: deviceType, event_data: { locked_until: lu, attempts: finalCount } }) }).catch(() => {});
            // Other registered devices are NOT locked anymore — informational push only.
            sendPushToMemberUat(memberId, { title: '⚠️ Incorrect PIN attempts', body: `Repeated incorrect PIN entries locked a registered device (${deviceType}) for 30 minutes. If this wasn't you, contact @T2Sview.` }, deviceId).catch(() => {});
            res.end(JSON.stringify({ success: false, locked: true, locked_until: lu })); return;
          }
          res.end(JSON.stringify({ success: false, attemptsRemaining: MAX_ATTEMPTS_PIN - finalCount })); return;
        } else {
          // Brand-new/never-logged-in device — deliberately locks only THIS device, never the
          // account (Tushar's explicit decision, 2026-10-18: a stranger who only knows the
          // mobile number must never be able to lock out the real member). Every attempt is
          // persisted immediately (not just the 3rd) — closes the "refresh resets my tries" gap.
          const anyRow = registeredRow; // same row, just is_active:false (never completed a login)
          let finalCount;
          if (anyRow) {
            const oldCount = anyRow.failed_attempts_today || 0;
            finalCount = oldCount + 1;
            const casOk = await sbFetchUat(`sessions?id=eq.${anyRow.id}&failed_attempts_today=eq.${oldCount}`, { method: 'PATCH', body: JSON.stringify({ failed_attempts_today: finalCount }) });
            if (!casOk || !casOk.length) {
              const fresh = await sbFetchUat(`sessions?id=eq.${anyRow.id}&select=failed_attempts_today`);
              finalCount = (fresh && fresh[0] ? (fresh[0].failed_attempts_today || 0) : oldCount) + 1;
              await sbFetchUat(`sessions?id=eq.${anyRow.id}`, { method: 'PATCH', body: JSON.stringify({ failed_attempts_today: finalCount }) }).catch(() => {});
            }
            if (finalCount >= MAX_ATTEMPTS_PIN) {
              const lu = new Date(Date.now() + LOCK_MINUTES_PIN * 60000).toISOString();
              await sbFetchUat(`sessions?id=eq.${anyRow.id}`, { method: 'PATCH', body: JSON.stringify({ locked_until: lu }) }).catch(() => {});
              sbFetchUat('audit_log', { method: 'POST', body: JSON.stringify({ event_type: 'device_locked', member_id: memberId, device_id: deviceId, device_type: deviceType, event_data: { locked_until: lu, attempts: finalCount } }) }).catch(() => {});
              res.end(JSON.stringify({ success: false, locked: true, locked_until: lu })); return;
            }
          } else {
            finalCount = 1;
            await sbFetchUat('sessions', { method: 'POST', body: JSON.stringify({ member_id: memberId, device_id: deviceId, device_type: deviceType, device_name: 'Unknown', is_active: false, failed_attempts_today: finalCount, last_active: nowIso }) }).catch(() => {});
          }
          res.end(JSON.stringify({ success: false, attemptsRemaining: MAX_ATTEMPTS_PIN - finalCount })); return;
        }
      } catch (e) {
        console.error('[uat-pin]', e.message);
        try { res.end(JSON.stringify({ success: false })); } catch {}
      }
    });
    return;
  }

  // ── UAT PHASE 4 PRE-LOGIN DOORS (checkpoint uat_phase4_doors, 2026-11-22) ────────────────
  // Replaces login_uat.html's and uat.html's PRE-LOGIN direct-anon-key Supabase calls
  // (members/sessions/access_requests/audit_log/device_blocks) with purpose-built server
  // routes, so Phase 5 can later lock the UAT database down without breaking the pre-login
  // flow. Deliberately NOT a generic table proxy — each route has its own fixed, narrow
  // contract, same style as /uat-verify-pin and /uat-setup-pin above. No static-key gate,
  // same reasoning as those routes: a pre-login door has to be reachable before any
  // credential exists; the per-IP rate limit below is the supplementary guard.
  // Accepted, unchanged from today (not introduced by this plan): /uat-resolve-member and
  // /uat-access-request-status are identity-less — anyone who knows a mobile number can
  // query them, exactly as the raw calls they replace already allowed. Same category as the
  // 2026-10-20 mobile-enumeration finding and the 2026-11-22 admin-added-member PIN-setup
  // residual — documented, not solved here.
  const _P4_ROUTES = ['/uat-resolve-member', '/uat-lock-status', '/uat-access-request-status', '/uat-submit-access-request', '/uat-audit-event'];
  if (req.method === 'OPTIONS' && _P4_ROUTES.includes(urlPath)) {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' });
    res.end(); return;
  }
  if (req.method === 'POST' && _P4_ROUTES.includes(urlPath)) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (!_phase4RateOk(req)) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Too many requests. Please wait a few minutes.' }));
      return;
    }
    // checkpoint uat_phase5_rls_prep (2026-11-24) — this route now depends on the private key
    // (sbFetchUat/sbHeaders switched above), so this guard checks that key, not the old public one.
    if (!UAT_SB_SVC_KEY) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'UAT_SUPABASE_SERVICE_KEY not set on server' })); return;
    }
    let p4Body = '';
    req.on('data', c => { p4Body += c; if (p4Body.length > 8192) req.destroy(); });
    req.on('end', async () => {
      res.writeHead(200, { 'Content-Type': 'application/json' }); // soft-fail pattern, matches /uat-verify-pin/-setup-pin
      try {
        const parsed = JSON.parse(p4Body || '{}');

        // ── POST /uat-resolve-member {mobile?, member_id?} ─────────────────────────────────
        if (urlPath === '/uat-resolve-member') {
          const mobileIn = String(parsed.mobile || '');
          const memberIdIn = String(parsed.member_id || '');
          if (!mobileIn && !memberIdIn) { res.end(JSON.stringify({ exists: false })); return; }
          // checkpoint uat_phase5_door1 (2026-11-24) — tour_completed added (read-only field,
          // no sensitivity) so init()'s one-time-tour check can move off its raw sbFetch call too.
          let q;
          if (memberIdIn) {
            if (!_UAT_UUID_RE.test(memberIdIn)) { res.end(JSON.stringify({ exists: false })); return; }
            q = `members?id=eq.${memberIdIn}&select=id,mobile,status,tier,is_admin,pin_hash,free_access,free_access_blocked,tour_completed`;
          } else {
            if (!/^\+91\d{10}$/.test(mobileIn)) { res.end(JSON.stringify({ exists: false })); return; }
            q = `members?mobile=eq.${encodeURIComponent(mobileIn)}&select=id,mobile,status,tier,is_admin,pin_hash,free_access,free_access_blocked,tour_completed`;
          }
          const members = await sbFetchUat(q);
          if (!Array.isArray(members) || !members.length) { res.end(JSON.stringify({ exists: false })); return; }
          const m = members[0];
          res.end(JSON.stringify({ exists: true, id: m.id, mobile: m.mobile, status: m.status, tier: m.tier, is_admin: m.is_admin, pin_hash: !!m.pin_hash, free_access: m.free_access, free_access_blocked: m.free_access_blocked, tour_completed: !!m.tour_completed }));
          return;
        }

        // ── POST /uat-lock-status {member_id, device_id} ───────────────────────────────────
        // session_exists = true if ANY sessions row exists for this exact member+device pair
        // (not just currently-locked ones) — deliberately replicates forgotPin()'s existing
        // "has this device logged in before" check exactly as it works today, including its
        // known imprecision (a row can exist from a failed attempt, not just a success).
        // Tightening that is a separate, explicitly-scoped task, not part of this door.
        if (urlPath === '/uat-lock-status') {
          const memberId = String(parsed.member_id || '');
          const deviceId = String(parsed.device_id || '');
          if (!_UAT_UUID_RE.test(memberId) || !deviceId) { res.end(JSON.stringify({ session_exists: false, locked: false })); return; }
          const rows = await sbFetchUat(`sessions?member_id=eq.${memberId}&device_id=eq.${encodeURIComponent(deviceId)}&select=locked_until`);
          if (!Array.isArray(rows) || !rows.length) { res.end(JSON.stringify({ session_exists: false, locked: false })); return; }
          const lockedUntil = rows[0].locked_until;
          const isLocked = !!(lockedUntil && new Date(lockedUntil) > new Date());
          res.end(JSON.stringify({ session_exists: true, locked: isLocked, locked_until: isLocked ? lockedUntil : null }));
          return;
        }

        // ── POST /uat-access-request-status {member_id} ────────────────────────────────────
        if (urlPath === '/uat-access-request-status') {
          const memberId = String(parsed.member_id || '');
          if (!_UAT_UUID_RE.test(memberId)) { res.end(JSON.stringify({ exists: false })); return; }
          const rows = await sbFetchUat(`access_requests?member_id=eq.${memberId}&order=created_at.desc&limit=1&select=status,block_reason,last_rejected_at,reviewed_at,name`);
          // checkpoint uat_in_app_approval_gate_fail_closed (2026-11-23, Codex-found) — a real
          // lookup failure (non-array) must be distinguishable from "genuinely no rows yet",
          // so a caller that needs fail-closed behavior (e.g. uat.html's _faApprovalGate) can
          // tell the two apart instead of treating a DB error the same as "never applied."
          if (!Array.isArray(rows)) { res.end(JSON.stringify({ exists: false, error: true })); return; }
          if (!rows.length) { res.end(JSON.stringify({ exists: false })); return; }
          const r = rows[0];
          // checkpoint uat_phase5_door1 (2026-11-24) — separate, narrow query (device_id only,
          // every request row, not just the latest) so _faSetupDeviceCheck/_setupDeviceCheck can
          // move off their raw sbFetch call. Deliberately does NOT touch the status query above
          // (still limit=1, still its original field list) — Codex's explicit guidance, plan
          // review 2026-11-24. A failure here never blocks the status answer (status/block_reason
          // etc. still return normally) — but the device-check callers must fail CLOSED on a
          // lookup error exactly like their old raw call did, so a failure here is reported via
          // its own device_ids_error flag, distinct from the status query's own error flag above.
          let deviceIds = [], deviceIdsError = false;
          try {
            const devRows = await sbFetchUat(`access_requests?member_id=eq.${memberId}&select=device_id`);
            if (Array.isArray(devRows)) deviceIds = devRows.map(d => d.device_id).filter(Boolean);
            else deviceIdsError = true;
          } catch (e) { deviceIdsError = true; }
          res.end(JSON.stringify({ exists: true, status: r.status, block_reason: r.block_reason, last_rejected_at: r.last_rejected_at, reviewed_at: r.reviewed_at, name: r.name, device_ids: deviceIds, device_ids_error: deviceIdsError }));
          return;
        }

        // ── POST /uat-submit-access-request {mobile, name, consent_text, device_id, device_type} ──
        // Canonical rule set (checkpoint uat_phase4_doors), unifying login_uat.html's and
        // uat.html's previously-DIFFERENT submit flows into one server-enforced behavior —
        // the fuller, safer uat.html rules (rejection cooldown + blocked-reason exceptions)
        // now apply to both pages. Consent is written BEFORE the request (Tushar's explicit
        // decision, 2026-11-22): the UI never allows submitting without the consent checkbox
        // ticked, so a request must never exist without its matching consent record — if the
        // consent write fails, the whole submission fails closed, nothing else is written.
        if (urlPath === '/uat-submit-access-request') {
          const mobile = String(parsed.mobile || '');
          const name = String(parsed.name || '').trim();
          const consentText = String(parsed.consent_text || '').trim();
          const deviceId = String(parsed.device_id || '');
          const deviceType = String(parsed.device_type || '') === 'mobile' ? 'mobile' : 'desktop';
          if (!/^\+91\d{10}$/.test(mobile) || !name || !consentText || !deviceId) { res.end(JSON.stringify({ success: false })); return; }

          const devBlocks = await sbFetchUat(`device_blocks?device_id=eq.${encodeURIComponent(deviceId)}&select=blocked_until`);
          if (!Array.isArray(devBlocks)) { res.end(JSON.stringify({ success: false })); return; }
          if (devBlocks.some(b => b.blocked_until === null || new Date(b.blocked_until) > new Date())) {
            res.end(JSON.stringify({ success: false, deviceBlocked: true })); return;
          }

          const rlSince = new Date(Date.now() - 24 * 3600000).toISOString();
          const recent = await sbFetchUat(`access_requests?device_id=eq.${encodeURIComponent(deviceId)}&created_at=gte.${encodeURIComponent(rlSince)}&select=id`);
          if (!Array.isArray(recent)) { res.end(JSON.stringify({ success: false })); return; }
          if (recent.length >= 3) { res.end(JSON.stringify({ success: false, rateLimited: true })); return; }

          let memberId;
          const existingMembers = await sbFetchUat(`members?mobile=eq.${encodeURIComponent(mobile)}&select=id,status`);
          if (!Array.isArray(existingMembers)) { res.end(JSON.stringify({ success: false })); return; }
          if (existingMembers.length) {
            if (existingMembers[0].status === 'disabled') { res.end(JSON.stringify({ success: false, disabled: true })); return; }
            memberId = existingMembers[0].id;
          } else {
            const created = await sbFetchUat('members', { method: 'POST', body: JSON.stringify({ mobile, name, tier: 'free', status: 'enabled' }) });
            if (!Array.isArray(created) || !created.length) { res.end(JSON.stringify({ success: false })); return; }
            memberId = created[0].id;
          }

          const latest = await sbFetchUat(`access_requests?member_id=eq.${memberId}&order=created_at.desc&limit=1&select=status,block_reason,last_rejected_at`);
          if (!Array.isArray(latest)) { res.end(JSON.stringify({ success: false })); return; }
          if (latest.length) {
            const lr = latest[0];
            if (lr.status === 'pending') { res.end(JSON.stringify({ success: false, alreadyPending: true, member_id: memberId })); return; } // member_id: login_uat.html's existing "treat as pending, log in as limited access" redirect needs it
            if (lr.status === 'rejected' && lr.last_rejected_at && new Date() < new Date(new Date(lr.last_rejected_at).getTime() + 24 * 3600000)) {
              res.end(JSON.stringify({ success: false, rejectedCooldown: true })); return;
            }
            if (lr.status === 'blocked' && lr.block_reason !== 'inactivity' && lr.block_reason !== 'removed') {
              res.end(JSON.stringify({ success: false, blocked: true })); return;
            }
          }

          const consentWrite = await sbFetchUat('audit_log', { method: 'POST', body: JSON.stringify({ event_type: 'sebi_consent', member_id: memberId, device_id: deviceId, device_type: deviceType, event_data: { consent_text: consentText, name, mobile } }) });
          if (!Array.isArray(consentWrite) || !consentWrite.length) { res.end(JSON.stringify({ success: false })); return; }

          const reqWrite = await sbFetchUat('access_requests', { method: 'POST', body: JSON.stringify({ member_id: memberId, name, consent_text: consentText, device_id: deviceId, device_type: deviceType, consented_at: new Date().toISOString(), status: 'pending' }) });
          if (!Array.isArray(reqWrite) || !reqWrite.length) { res.end(JSON.stringify({ success: false })); return; }

          res.end(JSON.stringify({ success: true, member_id: memberId })); return;
        }

        // ── POST /uat-audit-event {event_type, member_id, device_id, device_type, event_data} ──
        // Write-only, strict allowlist — exactly the 2 pre-login event types used today.
        // Never a generic passthrough; any other event_type is rejected without writing.
        if (urlPath === '/uat-audit-event') {
          const eventType = String(parsed.event_type || '');
          if (eventType !== 'pin_reset_request' && eventType !== 'unlock_request') { res.end(JSON.stringify({ success: false })); return; }
          const memberId = String(parsed.member_id || '');
          const deviceId = String(parsed.device_id || '');
          if (!_UAT_UUID_RE.test(memberId) || !deviceId) { res.end(JSON.stringify({ success: false })); return; }
          // checkpoint gap3_active_lockout_check (2026-12-01) — reuses /uat-lock-status's
          // own session-lookup query and locked-check expression verbatim (server.js
          // ~6970-6973). Fails CLOSED: a non-array response, an empty result, or a
          // missing/expired/invalid locked_until all reject the request — never silently
          // proceeds. Computes _isLocked the same way /uat-lock-status does and negates
          // the boolean itself (not a hand-written inverse comparison) — a naive
          // `<= new Date()` negation is NOT the correct negation of `> new Date()` once an
          // invalid (non-empty) locked_until is possible, since every comparison against
          // an invalid Date is false in JS, `<=` included (Codex pre-implementation review
          // round 1 found this exact bug in an earlier draft; fixed here by construction).
          // Does not prove device possession — the admin's own approval step on the
          // resulting queue entry remains the real control; this only narrows who can
          // generate an entry to a device with a genuine, currently-active lockout.
          const _lockRows = await sbFetchUat(`sessions?member_id=eq.${memberId}&device_id=eq.${encodeURIComponent(deviceId)}&select=locked_until`);
          if (!Array.isArray(_lockRows) || !_lockRows.length) { res.end(JSON.stringify({ success: false })); return; }
          const _lockedUntil = _lockRows[0].locked_until;
          const _isLocked = !!(_lockedUntil && new Date(_lockedUntil) > new Date());
          if (!_isLocked) { res.end(JSON.stringify({ success: false })); return; }
          const deviceType = String(parsed.device_type || '') === 'mobile' ? 'mobile' : 'desktop';
          const eventData = (parsed.event_data && typeof parsed.event_data === 'object' && !Array.isArray(parsed.event_data)) ? parsed.event_data : {};
          const written = await sbFetchUat('audit_log', { method: 'POST', body: JSON.stringify({ event_type: eventType, member_id: memberId, device_id: deviceId, device_type: deviceType, event_data: eventData }) });
          res.end(JSON.stringify({ success: Array.isArray(written) && written.length > 0 }));
          return;
        }

        res.end(JSON.stringify({ success: false }));
      } catch (e) {
        console.error('[uat-phase4]', e.message);
        try { res.end(JSON.stringify({ success: false })); } catch {}
      }
    });
    return;
  }

  // ── PRODUCTION ACCESS-REQUEST DOORS (checkpoint stage1_core_request_port, 2026-12-05) ───
  // Port of UAT's _P4_ROUTES family (above), same logic, same validation, same regexes
  // (_UAT_UUID_RE etc. are generic, not UAT-database-specific — reused as-is), only the
  // Supabase target differs (sbFetch, Production's DB, not sbFetchUat). Replaces the old
  // POST /submit-access-request (zero real callers anywhere in the project — confirmed by
  // exhaustive grep across index.html/login.html/Trading_Bot/index.html/trading_bot_v8.py
  // before removal below) with the single, already-tested canonical submission flow. The
  // old PATCH /access-requests/:id route and its Telegram-callback (trading_bot_v8.py's
  // own handle_callback, not server.js's unrelated function of the same name) were left
  // alone by this checkpoint at the time — later found, in checkpoint piece4_telegram_cleanup
  // (2026-12-12), to have been made unreachable by this very checkpoint's own removal of the
  // old POST /submit-access-request route two paragraphs up (that was the only thing that
  // ever sent the Telegram button these callbacks listened for). Both are now deleted — see
  // that checkpoint's note where the PATCH route used to sit. The in-app admin Requests tab
  // writes access_requests directly via /prod-sb instead, unaffected by either change.
  const _PROD_P4_ROUTES = ['/prod-resolve-member', '/prod-lock-status', '/prod-access-request-status', '/prod-submit-access-request', '/prod-audit-event'];
  if (req.method === 'OPTIONS' && _PROD_P4_ROUTES.includes(urlPath)) {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' });
    res.end(); return;
  }
  if (req.method === 'POST' && _PROD_P4_ROUTES.includes(urlPath)) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (!_phase4RateOk(req)) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Too many requests. Please wait a few minutes.' }));
      return;
    }
    if (!SB_KEY) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'SUPABASE_KEY not set on server' })); return;
    }
    let pBody = '';
    req.on('data', c => { pBody += c; if (pBody.length > 8192) req.destroy(); });
    req.on('end', async () => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      try {
        const parsed = JSON.parse(pBody || '{}');

        // ── POST /prod-resolve-member {mobile?, member_id?} ────────────────────────────────
        if (urlPath === '/prod-resolve-member') {
          const mobileIn = String(parsed.mobile || '');
          const memberIdIn = String(parsed.member_id || '');
          if (!mobileIn && !memberIdIn) { res.end(JSON.stringify({ exists: false })); return; }
          let q;
          if (memberIdIn) {
            if (!_UAT_UUID_RE.test(memberIdIn)) { res.end(JSON.stringify({ exists: false })); return; }
            q = `members?id=eq.${memberIdIn}&select=id,mobile,status,tier,is_admin,pin_hash,free_access,free_access_blocked,tour_completed`;
          } else {
            if (!/^\+91\d{10}$/.test(mobileIn)) { res.end(JSON.stringify({ exists: false })); return; }
            q = `members?mobile=eq.${encodeURIComponent(mobileIn)}&select=id,mobile,status,tier,is_admin,pin_hash,free_access,free_access_blocked,tour_completed`;
          }
          const members = await sbFetch(q, { method: 'GET' });
          if (!Array.isArray(members) || !members.length) { res.end(JSON.stringify({ exists: false })); return; }
          const m = members[0];
          res.end(JSON.stringify({ exists: true, id: m.id, mobile: m.mobile, status: m.status, tier: m.tier, is_admin: m.is_admin, pin_hash: !!m.pin_hash, free_access: m.free_access, free_access_blocked: m.free_access_blocked, tour_completed: !!m.tour_completed }));
          return;
        }

        // ── POST /prod-lock-status {member_id, device_id} ──────────────────────────────────
        if (urlPath === '/prod-lock-status') {
          const memberId = String(parsed.member_id || '');
          const deviceId = String(parsed.device_id || '');
          if (!_UAT_UUID_RE.test(memberId) || !deviceId) { res.end(JSON.stringify({ session_exists: false, locked: false })); return; }
          const rows = await sbFetch(`sessions?member_id=eq.${memberId}&device_id=eq.${encodeURIComponent(deviceId)}&select=locked_until`, { method: 'GET' });
          if (!Array.isArray(rows) || !rows.length) { res.end(JSON.stringify({ session_exists: false, locked: false })); return; }
          const lockedUntil = rows[0].locked_until;
          const isLocked = !!(lockedUntil && new Date(lockedUntil) > new Date());
          res.end(JSON.stringify({ session_exists: true, locked: isLocked, locked_until: isLocked ? lockedUntil : null }));
          return;
        }

        // ── POST /prod-access-request-status {member_id} ───────────────────────────────────
        if (urlPath === '/prod-access-request-status') {
          const memberId = String(parsed.member_id || '');
          if (!_UAT_UUID_RE.test(memberId)) { res.end(JSON.stringify({ exists: false })); return; }
          const rows = await sbFetch(`access_requests?member_id=eq.${memberId}&order=created_at.desc&limit=1&select=status,block_reason,last_rejected_at,reviewed_at,name`, { method: 'GET' });
          if (!Array.isArray(rows)) { res.end(JSON.stringify({ exists: false, error: true })); return; }
          if (!rows.length) { res.end(JSON.stringify({ exists: false })); return; }
          const r = rows[0];
          let deviceIds = [], deviceIdsError = false;
          try {
            const devRows = await sbFetch(`access_requests?member_id=eq.${memberId}&select=device_id`, { method: 'GET' });
            if (Array.isArray(devRows)) deviceIds = devRows.map(d => d.device_id).filter(Boolean);
            else deviceIdsError = true;
          } catch (e) { deviceIdsError = true; }
          res.end(JSON.stringify({ exists: true, status: r.status, block_reason: r.block_reason, last_rejected_at: r.last_rejected_at, reviewed_at: r.reviewed_at, name: r.name, device_ids: deviceIds, device_ids_error: deviceIdsError }));
          return;
        }

        // ── POST /prod-submit-access-request {mobile, name, consent_text, device_id, device_type} ──
        // Same canonical validation as /uat-submit-access-request: device-block check, 24h/3-req
        // rate limit by device, member auto-create by mobile, pending/cooldown/blocked checks,
        // consent written before the request (fails closed if the consent write fails).
        if (urlPath === '/prod-submit-access-request') {
          const mobile = String(parsed.mobile || '');
          const name = String(parsed.name || '').trim();
          const consentText = String(parsed.consent_text || '').trim();
          const deviceId = String(parsed.device_id || '');
          const deviceType = String(parsed.device_type || '') === 'mobile' ? 'mobile' : 'desktop';
          if (!/^\+91\d{10}$/.test(mobile) || !name || !consentText || !deviceId) { res.end(JSON.stringify({ success: false })); return; }

          // checkpoint phase1_requests_members (2026-12-06, owner-decided) — real server-side
          // kill-switch, not just the admin-UI-only toggle UAT itself has. Fails OPEN on a
          // lookup error: this flag is about pausing intake, not a security control, so a
          // transient read failure must never block a real applicant (owner's explicit call).
          const _flagRows = await sbFetch(`feature_flags?key=eq.free_access_requests_enabled&select=value`, { method: 'GET' }).catch(() => null);
          if (Array.isArray(_flagRows) && _flagRows.length && _flagRows[0].value === false) {
            res.end(JSON.stringify({ success: false, requestsDisabled: true })); return;
          }

          // checkpoint stage1_core_request_port (2026-12-05) originally scoped this to
          // scope=eq.requests only, deliberately diverging from UAT's own unscoped lookup, in
          // anticipation of a future scope='app' 24h-abuse block (Piece 7) that "must never
          // affect request submission." Reversed by checkpoint piece7_block24h_port
          // (2026-12-13, Tushar's explicit decision): follow UAT's own already-built-and-tested
          // rule exactly — a 24h abuse block should also stop a fresh request, same as UAT
          // already does (UAT's own route checks ANY block, any scope, no scope parameter).
          const devBlocks = await sbFetch(`device_blocks?device_id=eq.${encodeURIComponent(deviceId)}&select=blocked_until`, { method: 'GET' });
          if (!Array.isArray(devBlocks)) { res.end(JSON.stringify({ success: false })); return; }
          if (devBlocks.some(b => b.blocked_until === null || new Date(b.blocked_until) > new Date())) {
            res.end(JSON.stringify({ success: false, deviceBlocked: true })); return;
          }

          const rlSince = new Date(Date.now() - 24 * 3600000).toISOString();
          const recent = await sbFetch(`access_requests?device_id=eq.${encodeURIComponent(deviceId)}&created_at=gte.${encodeURIComponent(rlSince)}&select=id`, { method: 'GET' });
          if (!Array.isArray(recent)) { res.end(JSON.stringify({ success: false })); return; }
          if (recent.length >= 3) { res.end(JSON.stringify({ success: false, rateLimited: true })); return; }

          let memberId;
          const existingMembers = await sbFetch(`members?mobile=eq.${encodeURIComponent(mobile)}&select=id,status`, { method: 'GET' });
          if (!Array.isArray(existingMembers)) { res.end(JSON.stringify({ success: false })); return; }
          if (existingMembers.length) {
            if (existingMembers[0].status === 'disabled') { res.end(JSON.stringify({ success: false, disabled: true })); return; }
            memberId = existingMembers[0].id;
          } else {
            const created = await sbFetch('members', { method: 'POST', body: JSON.stringify({ mobile, name, tier: 'free', status: 'enabled' }) });
            if (!Array.isArray(created) || !created.length) { res.end(JSON.stringify({ success: false })); return; }
            memberId = created[0].id;
          }

          const latest = await sbFetch(`access_requests?member_id=eq.${memberId}&order=created_at.desc&limit=1&select=status,block_reason,last_rejected_at`, { method: 'GET' });
          if (!Array.isArray(latest)) { res.end(JSON.stringify({ success: false })); return; }
          if (latest.length) {
            const lr = latest[0];
            if (lr.status === 'pending') { res.end(JSON.stringify({ success: false, alreadyPending: true, member_id: memberId })); return; }
            if (lr.status === 'rejected' && lr.last_rejected_at && new Date() < new Date(new Date(lr.last_rejected_at).getTime() + 24 * 3600000)) {
              res.end(JSON.stringify({ success: false, rejectedCooldown: true })); return;
            }
            if (lr.status === 'blocked' && lr.block_reason !== 'inactivity' && lr.block_reason !== 'removed') {
              res.end(JSON.stringify({ success: false, blocked: true })); return;
            }
          }

          const consentWrite = await sbFetch('audit_log', { method: 'POST', body: JSON.stringify({ event_type: 'sebi_consent', member_id: memberId, device_id: deviceId, device_type: deviceType, event_data: { consent_text: consentText, name, mobile } }) });
          if (!Array.isArray(consentWrite) || !consentWrite.length) { res.end(JSON.stringify({ success: false })); return; }

          const reqWrite = await sbFetch('access_requests', { method: 'POST', body: JSON.stringify({ member_id: memberId, name, consent_text: consentText, device_id: deviceId, device_type: deviceType, consented_at: new Date().toISOString(), status: 'pending' }) });
          if (!Array.isArray(reqWrite) || !reqWrite.length) { res.end(JSON.stringify({ success: false })); return; }

          // checkpoint stage1_core_request_port (2026-12-05, Tushar's explicit decision) —
          // outbound Telegram heads-up only, NO inline keyboard. Approval happens exclusively
          // in-app (admin Requests tab) now; Telegram is never the inbound approval path.
          const istNow = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
          await tgSend(`📥 <b>Free Access Request</b>\n\nMobile: <code>${mobile}</code>\nName: <b>${name}</b>\nRequested: ${istNow}\n\nOpen the admin app's Requests tab to review.`);

          res.end(JSON.stringify({ success: true, member_id: memberId }));
          return;
        }

        // ── POST /prod-audit-event {event_type, member_id, device_id, device_type, event_data} ──
        // checkpoint phase1_requests_members (2026-12-06) — port of /uat-audit-event, same
        // validation verbatim (strict event_type allowlist, Gap 3's active-lockout ownership
        // check below), only sbFetchUat -> sbFetch. Feeds the admin's new PIN Resets & Unlocks
        // queue. Replaces both the old bare Telegram "Forgot PIN" link and the old
        // /request-unlock Telegram-button flow (both retired as part of this same checkpoint).
        if (urlPath === '/prod-audit-event') {
          const eventType = String(parsed.event_type || '');
          if (eventType !== 'pin_reset_request' && eventType !== 'unlock_request') { res.end(JSON.stringify({ success: false })); return; }
          const memberId = String(parsed.member_id || '');
          const deviceId = String(parsed.device_id || '');
          if (!_UAT_UUID_RE.test(memberId) || !deviceId) { res.end(JSON.stringify({ success: false })); return; }
          // checkpoint phase1_requests_members / Gap 3 (2026-12-06) — ownership check ported
          // verbatim from UAT's gap3_active_lockout_check. Fails CLOSED: a non-array response,
          // empty result, or missing/expired/invalid locked_until all reject — never silently
          // proceeds. _isLocked computed the same way /prod-lock-status does and negated as a
          // boolean (not a hand-written inverse comparison) — a naive `<=` negation is NOT the
          // correct negation of `> new Date()` once an invalid locked_until is possible, since
          // every comparison against an invalid Date is false in JS, `<=` included (the exact
          // bug UAT's own pre-implementation review caught and fixed; avoided here by
          // construction, not re-introduced). Does not prove device possession — the admin's
          // own approval step on the resulting queue entry remains the real control; this only
          // narrows who can generate an entry to a device with a genuine, currently-active lock.
          const _lockRows = await sbFetch(`sessions?member_id=eq.${memberId}&device_id=eq.${encodeURIComponent(deviceId)}&select=locked_until`);
          if (!Array.isArray(_lockRows) || !_lockRows.length) { res.end(JSON.stringify({ success: false })); return; }
          const _lockedUntil = _lockRows[0].locked_until;
          const _isLocked = !!(_lockedUntil && new Date(_lockedUntil) > new Date());
          if (!_isLocked) { res.end(JSON.stringify({ success: false })); return; }
          const deviceType = String(parsed.device_type || '') === 'mobile' ? 'mobile' : 'desktop';
          const eventData = (parsed.event_data && typeof parsed.event_data === 'object' && !Array.isArray(parsed.event_data)) ? parsed.event_data : {};
          const written = await sbFetch('audit_log', { method: 'POST', body: JSON.stringify({ event_type: eventType, member_id: memberId, device_id: deviceId, device_type: deviceType, event_data: eventData }) });
          res.end(JSON.stringify({ success: Array.isArray(written) && written.length > 0 }));
          return;
        }

        res.end(JSON.stringify({ success: false }));
      } catch (e) {
        console.error('[prod-access-request]', e.message);
        try { res.end(JSON.stringify({ success: false })); } catch {}
      }
    });
    return;
  }

  // ── UAT ACTIVITY ROUTES (checkpoint activity_stage2, 2026-11-12) ────────────────────────
  // POST /uat-track-event and POST /uat-visitor-ping. UAT DB only (via _uatActivity). Fail
  // closed (503) if the UAT private key is not set. The shared /track-event is untouched.
  if (req.method === 'OPTIONS' && (urlPath === '/uat-track-event' || urlPath === '/uat-visitor-ping' || urlPath === '/uat-activity-status')) { // activity_stage3: + status
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' });
    res.end(); return;
  }
  if (req.method === 'POST' && (urlPath === '/uat-track-event' || urlPath === '/uat-visitor-ping' || urlPath === '/uat-activity-status')) { // activity_stage3: + status
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', 'application/json');
    if (!_uatActivity) { res.writeHead(503); res.end(JSON.stringify({ ok: false, error: 'not configured' })); return; }
    let aBody = '';
    req.on('data', c => { aBody += c; if (aBody.length > 16384) req.destroy(); });
    req.on('end', async () => {
      try {
        const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
        const parsed = JSON.parse(aBody || '{}');
        const r = urlPath === '/uat-track-event' ? await _uatActivity.track(parsed, ip)
          : urlPath === '/uat-activity-status' ? await _uatActivity.status(parsed, ip)
          : await _uatActivity.visitorPing(parsed, ip);
        res.writeHead(r.status); res.end(JSON.stringify(r.out));
      } catch (e) {
        console.error('[uat-activity]', e.message);
        res.writeHead(500); res.end(JSON.stringify({ ok: false }));
      }
    });
    return;
  }

  // ── PRODUCTION ACTIVITY ROUTES (Full-Scope candidate, 2026-12-02) ───────────────────────
  // POST /prod-track-event, /prod-visitor-ping, /prod-activity-status. Named to avoid the
  // existing, unrelated /track-event route above (checked: that route is untouched by this
  // addition). Production DB only (via _prodActivity, always configured — no missing-key
  // 503 case, unlike UAT's optional UAT_SB_SVC_KEY).
  if (req.method === 'OPTIONS' && (urlPath === '/prod-track-event' || urlPath === '/prod-visitor-ping' || urlPath === '/prod-activity-status')) {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' });
    res.end(); return;
  }
  if (req.method === 'POST' && (urlPath === '/prod-track-event' || urlPath === '/prod-visitor-ping' || urlPath === '/prod-activity-status')) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', 'application/json');
    let pBody = '';
    req.on('data', c => { pBody += c; if (pBody.length > 16384) req.destroy(); });
    req.on('end', async () => {
      try {
        const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
        const parsed = JSON.parse(pBody || '{}');
        const r = urlPath === '/prod-track-event' ? await _prodActivity.track(parsed, ip)
          : urlPath === '/prod-activity-status' ? await _prodActivity.status(parsed, ip)
          : await _prodActivity.visitorPing(parsed, ip);
        res.writeHead(r.status); res.end(JSON.stringify(r.out));
      } catch (e) {
        console.error('[prod-activity]', e.message);
        res.writeHead(500); res.end(JSON.stringify({ ok: false }));
      }
    });
    return;
  }

  // ── UAT MEMBER GATEKEEPER (checkpoint stage1_posts_gatekeeper, 2026-10-25;
  // extended checkpoint uat_member_phase3, 2026-11-21) ─────────────────────────────────────
  // POST /uat-member-sb. No static secret header — the member session token IS the
  // credential (same reasoning /uat-verify-pin already uses: a correct-credential check is
  // itself the gate, nothing additional needed). 'posts' keeps its original Oct-25 behaviour
  // unchanged below. Phase 3 adds 7 more tables, each bound to the caller's OWN member id
  // from a valid token (_UAT_MEMBER_AUTH_RULES), plus 2 read-only no-member-data tables
  // allowed even with no token (_UAT_MEMBER_NOAUTH_RULES). Everything else → 403. Request
  // headers from the client are NEVER forwarded to Supabase any more (closes a gap found
  // during the Phase 3 review: the server now always builds its own apikey/Authorization/
  // Content-Type/Prefer headers, same as /uat-admin-sb already does).
  if (req.method === 'OPTIONS' && urlPath === '/uat-member-sb') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' });
    res.end(); return;
  }
  if (req.method === 'POST' && urlPath === '/uat-member-sb') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    // checkpoint uat_phase5_rls_prep (2026-11-24) — this route now depends on the private key
    // (sbFetchUat/sbHeaders switched above), so this guard checks that key, not the old public one.
    if (!UAT_SB_SVC_KEY) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'UAT_SUPABASE_SERVICE_KEY not set on server' })); return;
    }
    let mBody = '';
    req.on('data', c => mBody += c);
    req.on('end', async () => {
      try {
        const { token, path, method = 'GET', body: reqBody = null, headers: xh = {} } = JSON.parse(mBody || '{}');
        if (!path) { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'path required' })); return; }
        const p = String(path);
        const qi = p.indexOf('?');
        const table = qi === -1 ? p : p.slice(0, qi);
        const q = new URLSearchParams(qi === -1 ? '' : p.slice(qi + 1));
        const m = String(method || 'GET').toUpperCase();
        // Writes on 'posts' always require a real, currently-valid admin identity from the
        // token — never client-claimed. Reads are different: UAT has an anonymous "browse
        // free" mode (no PIN ever entered, no token exists) — a missing/invalid token on a
        // GET is simply treated as the most-restricted free-tier viewer below, not rejected.
        const entry = _validateMemberToken(token);
        // Only a safe, fixed Prefer value is ever honoured from the client; everything else
        // about the upstream request is built by the server itself below.
        const prefer = (xh && (xh.Prefer === 'return=minimal')) ? 'return=minimal' : 'return=representation';
        // checkpoint uat_phase5_rls_prep (2026-11-24) — same reasoning as sbFetchUat() above:
        // switched to the private UAT_SB_SVC_KEY; confirmed no behavior change today since the
        // tables this door touches are currently wide open to the public key anyway.
        const sbHeaders = { 'apikey': UAT_SB_SVC_KEY, 'Authorization': `Bearer ${UAT_SB_SVC_KEY}`, 'Content-Type': 'application/json', 'Prefer': prefer };

        if (table === 'posts') {
          if (!['GET', 'POST', 'PATCH'].includes(m)) {
            res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return;
          }
          if ((m === 'POST' || m === 'PATCH') && !(entry && entry.isAdmin)) {
            res.writeHead(entry ? 403 : 401, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: entry ? 'Forbidden' : 'Unauthorized' })); return;
          }
          const sbRes = await fetch(`${UAT_SB_URL}/rest/v1/${path}`, { method: m, headers: sbHeaders, ...(reqBody ? { body: reqBody } : {}) });
          const text = await sbRes.text();
          if (!sbRes.ok || m !== 'GET' || await _memberIsUnlockedViewer(entry)) {
            res.writeHead(sbRes.ok ? 200 : sbRes.status, { 'Content-Type': 'application/json' });
            res.end(text || '[]');
            return;
          }
          let rows; try { rows = text ? JSON.parse(text) : []; } catch { rows = []; }
          const out = await _redactPostsForFreeViewer(rows);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(out));
          return;
        }

        // Only actually short-circuits here when THIS method on THIS table has a no-auth
        // rule (e.g. post_shares GET) — post_shares POST/DELETE fall through to the
        // token-required rules below even though the table also appears above.
        const noAuthFn = _UAT_MEMBER_NOAUTH_RULES[table] && _UAT_MEMBER_NOAUTH_RULES[table][m];
        if (noAuthFn) {
          if (!noAuthFn(q)) {
            res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return;
          }
          const sbRes = await fetch(`${UAT_SB_URL}/rest/v1/${path}`, { method: m, headers: sbHeaders });
          const text = await sbRes.text();
          res.writeHead(sbRes.ok ? 200 : sbRes.status, { 'Content-Type': 'application/json' });
          res.end(text || '[]');
          return;
        }

        const authRule = _UAT_MEMBER_AUTH_RULES[table];
        if (!authRule || !authRule[m]) {
          res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return;
        }
        if (!entry) { res.writeHead(401, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Unauthorized' })); return; }

        if (m === 'GET' || m === 'DELETE') {
          if (!authRule[m](q, entry)) { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return; }
          const sbRes = await fetch(`${UAT_SB_URL}/rest/v1/${path}`, { method: m, headers: sbHeaders });
          const text = await sbRes.text();
          res.writeHead(sbRes.ok ? 200 : sbRes.status, { 'Content-Type': 'application/json' });
          res.end(text || '[]');
          return;
        }

        // POST / PATCH — filter (if any) must match, THEN the write body is entirely
        // reconstructed server-side from the caller's own identity; the client's claimed
        // body is only ever used as a candidate, never forwarded as-is.
        const cand = authRule[m](q, entry);
        if (!cand) { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return; }
        const finalBody = _uatmBuildWriteBody(table, cand === true ? null : cand, entry, reqBody);
        if (!finalBody) { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return; }
        const finalPath = m === 'PATCH' ? path : table; // PATCH keeps its filter query string; POST has none
        // checkpoint gap1_member_token_revocation (2026-11-29, Codex post-review fix) — every
        // real client call site for this candidate pair sends Prefer: return=minimal
        // (uat.html's logout()/removeDevice()/auto-logout variants all do, confirmed by
        // direct grep), which would make Supabase return no row at all, leaving the revoke
        // hook below with nothing to read and silently never firing. The revoke hook needs
        // the updated row's device_id regardless of what the client asked for; neither
        // affected client call site ever reads this PATCH's response body (confirmed by
        // direct reading of uat.html — logout()/removeDevice()/the auto-logout variants all
        // discard the result), so asking Supabase for more than the client requested here has
        // no client-visible effect. Scoped to exactly this table+candidate pair — every other
        // write on this route still honours the client's own Prefer value unchanged.
        const _gap1NeedsRow = table === 'sessions' && (cand === 'remove_device' || cand === 'logout_or_heartbeat');
        const _writeHeaders = _gap1NeedsRow ? { ...sbHeaders, Prefer: 'return=representation' } : sbHeaders;
        const sbRes = await fetch(`${UAT_SB_URL}/rest/v1/${finalPath}`, { method: m, headers: _writeHeaders, body: finalBody });
        const text = await sbRes.text();
        // logout/remote-removal must revoke the affected device's token immediately, not just
        // flip the DB row. Keyed on the device_id Supabase's own response confirms was
        // actually updated (never on the request's claimed device_id or on sbRes.ok alone,
        // which is also true for a zero-row match) — see
        // t2s_review/packages/priorityb_gap1_devicematch_pre_20261129.md for why. Heartbeat
        // (finalBody is the last_active shape) never reaches this branch.
        if (sbRes.ok && table === 'sessions' &&
            (cand === 'remove_device' ||
             (cand === 'logout_or_heartbeat' && finalBody === JSON.stringify({ is_active: false })))) {
          try {
            const _revokedRows = JSON.parse(text);
            if (Array.isArray(_revokedRows) && _revokedRows.length && typeof _revokedRows[0].device_id === 'string') {
              _revokeMemberDeviceToken(_revokedRows[0].device_id);
            }
          } catch (e) { /* malformed/empty response — nothing confirmed updated, revoke nothing */ }
        }
        res.writeHead(sbRes.ok ? 200 : sbRes.status, { 'Content-Type': 'application/json' });
        res.end(text || '[]');
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: e.message }));
      }
    });
    return;
  }

  // ── UAT ADMIN LOGIN ROUTES (checkpoint uat_admin_login, 2026-11-10) ─────────────
  // UAT-only. See the uat_admin_login helper block for the rules. All three routes fail
  // closed (503) until UAT_SUPABASE_SERVICE_KEY is set on the server.
  if (req.method === 'OPTIONS' && (urlPath === '/uat-admin-verify-pin' || urlPath === '/uat-admin-pub' || urlPath === '/uat-admin-sb')) {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' });
    res.end(); return;
  }

  // POST /uat-admin-verify-pin {pin, device_id, admin_id | mobile}. Same rules and reply
  // shapes as prod's /admin-verify-pin, against the UAT DB, with no Telegram alerts.
  // No set-PIN route: the owner sets the UAT PIN hash directly in the UAT DB.
  if (req.method === 'POST' && urlPath === '/uat-admin-verify-pin') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (!_uatAdminRateOk(req)) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Too many requests. Please wait a few minutes.' })); return;
    }
    if (!UAT_SB_SVC_KEY) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'UAT admin login not configured on server' })); return;
    }
    let rawBody = '';
    req.on('data', c => rawBody += c);
    req.on('end', async () => {
      res.writeHead(200, { 'Content-Type': 'application/json' }); // soft-fail pattern, same as prod admin PIN routes
      try {
        const parsed = JSON.parse(rawBody || '{}');
        const pin = String(parsed.pin || '');
        const deviceId = String(parsed.device_id || '');
        if (!/^\d{4}$/.test(pin) || !_UAT_ADMIN_DEV_RE.test(deviceId)) { res.end(JSON.stringify({ success: false })); return; }

        let adminId;
        const mobileIn = String(parsed.mobile || '');
        if (mobileIn) {
          if (!/^\+91\d{10}$/.test(mobileIn)) { res.end(JSON.stringify({ success: false })); return; }
          adminId = await _uatMemberIdByMobile(mobileIn);
        } else {
          adminId = String(parsed.admin_id || '');
          if (!_UAT_UUID_RE.test(adminId)) adminId = null;
        }
        const adm = adminId ? await _uatGetAdmin(adminId) : null;
        if (!adm) { res.end(JSON.stringify({ success: false })); return; } // not a UAT admin — generic
        // Persistent lock first (uat_admins.locked_at — no anon access). Cleared by owner SQL.
        if (adm.locked_at) { res.end(JSON.stringify({ success: false, locked: true })); return; }
        if (!adm.pin_hash) { res.end(JSON.stringify({ success: false })); return; } // no PIN yet — generic

        if (bcrypt.compareSync(pin, adm.pin_hash)) {
          _uatAdminAttempts.delete(adminId);
          let sessionToken;
          try { sessionToken = await _uatIssueAdminPass(adminId, deviceId); }
          catch (e) { console.error('[uat-admin-pin] pass issue failed', e.message); res.end(JSON.stringify({ success: false, serverBusy: true })); return; }
          res.end(JSON.stringify({ success: true, sessionToken, adminId, name: adm.name })); return;
        }

        const newCount = (_uatAdminAttempts.get(adminId) || 0) + 1;
        _uatAdminAttempts.set(adminId, newCount);
        if (newCount >= MAX_ATTEMPTS_PIN) {
          _uatAdminAttempts.delete(adminId);
          try { await sbUatSvc(`uat_admins?member_id=eq.${adminId}`, { method: 'PATCH', body: JSON.stringify({ locked_at: new Date().toISOString() }), headers: { 'Prefer': 'return=minimal' } }); } catch (e) { console.error('[uat-admin-pin] lock write failed', e.message); }
          res.end(JSON.stringify({ success: false, locked: true })); return;
        }
        res.end(JSON.stringify({ success: false, attemptsRemaining: MAX_ATTEMPTS_PIN - newCount })); return;
      } catch (e) {
        console.error('[uat-admin-pin]', e.message);
        try { res.end(JSON.stringify({ success: false })); } catch {}
      }
    });
    return;
  }

  // POST /uat-admin-pub {action:'lock_status', admin_id} — pre-PIN screen check.
  // Replies only {locked, needsSetup}; a non-admin / unknown id gets the same all-false shape.
  if (req.method === 'POST' && urlPath === '/uat-admin-pub') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (!_uatAdminRateOk(req)) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Too many requests. Please wait a few minutes.' })); return;
    }
    if (!UAT_SB_SVC_KEY) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'UAT admin login not configured on server' })); return;
    }
    let pBody = '';
    req.on('data', c => pBody += c);
    req.on('end', async () => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      try {
        const parsed = JSON.parse(pBody || '{}');
        const adminId = String(parsed.admin_id || '');
        if (parsed.action !== 'lock_status' || !_UAT_UUID_RE.test(adminId)) { res.end(JSON.stringify({ ok: false })); return; }
        const adm = await sbUatSvc(`uat_admins?member_id=eq.${adminId}&select=pin_hash,locked_at&limit=1`);
        if (!adm || !adm.length) { res.end(JSON.stringify({ ok: true, locked: false, needsSetup: false })); return; }
        res.end(JSON.stringify({ ok: true, locked: !!adm[0].locked_at, needsSetup: !adm[0].pin_hash }));
      } catch (e) {
        console.error('[uat-admin-pub]', e.message);
        try { res.end(JSON.stringify({ ok: false })); } catch {}
      }
    });
    return;
  }

  // POST /uat-admin-sb {token, path, method, body, headers} — the UAT admin data door.
  // Needs a valid UAT admin pass (fresh is_admin check every call). Only the actions in
  // _UAT_ADMIN_RULES are allowed. Only a 'Prefer' header with a known value is forwarded;
  // server auth headers are always the server's own. PIN hashes are stripped from replies.
  if (req.method === 'POST' && urlPath === '/uat-admin-sb') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (!UAT_SB_SVC_KEY) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'UAT admin login not configured on server' })); return;
    }
    let aBody = '';
    req.on('data', c => aBody += c);
    req.on('end', async () => {
      try {
        const { token, path, method = 'GET', body: reqBody = null, headers: xh = {} } = JSON.parse(aBody || '{}');
        let who = null;
        try { who = await _uatValidateAdminPass(token); } catch (e) { console.error('[uat-admin-sb] pass check failed', e.message); who = null; }
        if (!who) { res.writeHead(401, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Unauthorized' })); return; }
        const m = String(method || 'GET').toUpperCase();
        const p = String(path || '');
        const qi = p.indexOf('?');
        const table = qi === -1 ? p : p.slice(0, qi);
        const q = new URLSearchParams(qi === -1 ? '' : p.slice(qi + 1));
        const tRules = Object.prototype.hasOwnProperty.call(_UAT_ADMIN_RULES, table) ? _UAT_ADMIN_RULES[table] : null;
        let allowed = false, extra = '';
        if (tRules && tRules[m] && !p.includes('uat_auth_tokens') && !p.includes('uat_admins')) {
          if (m === 'GET') {
            allowed = tRules.GET === true || (typeof tRules.GET === 'function' && tRules.GET(q));
          } else {
            const cands = Array.isArray(tRules[m]) ? tRules[m] : [tRules[m]];
            for (const r of cands) {
              if (!_uatFilterOk(q, r.filter)) continue;
              const bodyOk = m === 'DELETE' ? reqBody == null : _uatBodyOk(reqBody, r);
              if (bodyOk) { allowed = true; extra = r.appendFilter || ''; break; }
            }
          }
        }
        if (!allowed) { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return; }
        const pref = xh && typeof xh === 'object' ? xh.Prefer : undefined;
        const prefer = (pref === 'return=minimal' || pref === 'return=representation') ? pref : 'return=representation';
        const finalPath = extra ? `${p}${qi === -1 ? '?' : '&'}${extra}` : p;
        const sbRes = await fetch(`${UAT_SB_URL}/rest/v1/${finalPath}`, {
          method: m,
          headers: { 'Content-Type': 'application/json', 'Prefer': prefer, 'apikey': UAT_SB_SVC_KEY, 'Authorization': `Bearer ${UAT_SB_SVC_KEY}` },
          ...((m === 'POST' || m === 'PATCH') && reqBody ? { body: reqBody } : {})
        });
        const text = await sbRes.text();
        // checkpoint gap2_admin_device_block (2026-11-30) — admin per-device block
        // must revoke that device's live token immediately, same as Gap 1 does for
        // member-initiated logout/removal. q.get('device_id') !== null reliably
        // identifies this as the new, device-scoped sessions.PATCH alternative
        // above (mutually exclusive with the pre-existing member-wide one by
        // _uatFilterOk's own strict key-count check) without needing to track which
        // rule candidate matched through the generic loop above, which is left
        // untouched. Reuses Gap 1's own _revokeMemberDeviceToken helper — no new
        // revocation logic. Keyed on the device_id Supabase's own response confirms
        // was actually updated, never on sbRes.ok alone.
        if (sbRes.ok && table === 'sessions' && m === 'PATCH' && q.get('device_id') !== null) {
          try {
            const _rows = JSON.parse(text);
            if (Array.isArray(_rows) && _rows.length && typeof _rows[0].device_id === 'string') {
              _revokeMemberDeviceToken(_rows[0].device_id);
            }
          } catch (e) { /* malformed/empty response — nothing confirmed updated, revoke nothing */ }
        }
        let out = text || '[]';
        if (sbRes.ok && text) { try { out = JSON.stringify(_uatRedactHashes(JSON.parse(text))); } catch {} }
        res.writeHead(sbRes.ok ? 200 : sbRes.status, { 'Content-Type': 'application/json' });
        res.end(out);
      } catch (e) {
        console.error('[uat-admin-sb]', e.message);
        try { res.writeHead(500, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Server error' })); } catch {}
      }
    });
    return;
  }

  // checkpoint uat_door3_posts_admin_sb (2026-11-24) — the old /uat-sb static-token door
  // (UAT_PROXY_SEC/UAT_SB_RULES) has been removed entirely. admin_uat.html's posts calls now
  // go through /uat-admin-sb like every other table, with a real admin pass check and the
  // new posts rule in _UAT_ADMIN_RULES above. Nothing else ever called /uat-sb (confirmed via
  // Codex-assisted grep across all 4 client files). Rollback: restore this block, UAT_SB_RULES,
  // and the UAT_PROXY_SEC constant from server_release_20261122.js; restore UAT_TOKEN and the
  // ternary in admin_uat.html's sbFetch().

  // ── PROD SUPABASE PROXY — POST /prod-sb ────────────────────────────────────────
  // checkpoint wp3_priority_a (2026-11-28, isolated candidate): now accepts EITHER the legacy
  // static secret (kept working, back-compat, additive only — not removed) OR a real admin
  // session token via a new x-t2s-admin-token header (same isValidAdminSessionToken() already
  // proven by /admin-verify-pin and ~20 other routes). Only a verified admin token counts as
  // "proven admin identity" for the elevated operations below (tier/free_access writes, full
  // unredacted posts) — a bare static secret with no admin token no longer gets those, closing
  // the admin/member-indistinguishable-caller gap (TRADE2SPEND_WP3_SECURITY_REPORT.md section 2).
  if (req.method === 'OPTIONS' && urlPath === '/prod-sb') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type,x-t2s-prod,x-t2s-admin-token' });
    res.end(); return;
  }
  if (req.method === 'POST' && urlPath === '/prod-sb') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    const sec = req.headers['x-t2s-prod'];
    const adminToken = req.headers['x-t2s-admin-token'];
    const secOk = !!sec && sec === PROD_PROXY_SEC;
    const adminTokenOk = !!adminToken && isValidAdminSessionToken(adminToken);
    if (!secOk && !adminTokenOk) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unauthorized' })); return;
    }
    const isAdminCaller = adminTokenOk; // a bare legacy secret alone no longer counts as proven admin identity — see comment above.
    if (!SB_KEY) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'SUPABASE_KEY not set on server' })); return;
    }
    let body = '';
    req.on('data', c => body += c);
    req.on('end', async () => {
      try {
        const { path, method = 'GET', body: reqBody = null, headers: xh = {} } = JSON.parse(body || '{}');
        if (!path) { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'path required' })); return; }
        // FIX 2026-11-29 (review item 2): `members` and `sessions` via the legacy static-secret
        // path used to allow essentially unrestricted queries — a crafted `members?select=*` or
        // a lookup of another member's `sessions` rows wasn't stopped by anything (the old
        // pin_hash-stripping fix only masked ONE field; it never restricted which rows/columns
        // could be read). A client-supplied member id/filter is never proof of ownership on this
        // path. Both tables now require a PROVEN admin identity for every method, full stop —
        // the member app no longer needs raw access to either (checkMobile/checkLock moved to
        // /check-mobile and /check-lock above; the login flow itself uses /verify-pin and
        // /setup-pin, which call sbFetch directly and never go through this proxy's rules at
        // all; the one remaining legitimate member need — the last_active heartbeat — moved to
        // /member-sb's narrow, token-scoped exception). The admin app's existing members/sessions
        // use (Manage tab, analytics, session cleanup on removal) is unaffected since it already
        // sends the real admin token via sbProxy()'s own new header.
        const _tableForAdminGate = _sbProxyTable(path);
        // checkpoint stage1_core_request_port (2026-12-05) — widened to also cover
        // access_requests/audit_log/device_blocks, the 3 tables newly added to PROD_SB_RULES
        // above for the ported admin Requests/Members/Devices tabs. Same treatment as
        // members/sessions: admin-only, every method, no legacy-secret-alone fallback.
        if (['members', 'sessions', 'access_requests', 'audit_log', 'device_blocks', 'feature_flags'].includes(_tableForAdminGate) && !isAdminCaller) {
          // checkpoint admin_auth_gaps_fix (2026-12-06) — `reason` added so the client can
          // tell "your admin pass is missing/expired" apart from the other, unrelated 403
          // below (a disallowed table/method/field shape) without guessing from the status
          // code alone. Only this specific, precisely-understood rejection gets the reason;
          // the other 403 path is untouched, so the client never conflates "please log back
          // in" with "this request itself is malformed" (the two call for different client
          // behavior — relogin can't fix a malformed request, and would loop pointlessly).
          res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden', reason: 'invalid_admin_token' })); return;
        }
        // FIX 2026-11-29 (Tushar's acceptance-review decision, closed now rather than deferred
        // to Priority B): same shape of fix as members/sessions above, applied to
        // post_shares/push_subscriptions/read_receipts — all 3 are member-owned data; a
        // client-supplied member_id in the query/body was never proof of ownership. Confirmed
        // by reading the actual current client code (member_index.html) that admin_index.html
        // and login.html never touch any of these 3 tables at all — only member_index.html
        // does, and every one of ITS calls is either (a) the one specific anonymous aggregate
        // "who liked these posts" read (no member filter — exempted below, matching the
        // identical, already-established exemption for this exact query shape in UAT's own
        // `_UAT_MEMBER_NOAUTH_RULES.post_shares.GET`), or (b) a member acting on their OWN
        // row(s) — now moved to /member-sb's token-authorized path below, same pattern as the
        // sessions heartbeat exception already proven there. Nothing legitimate is left for
        // these 3 tables via this legacy path, so — like members/sessions — they now require a
        // proven admin identity for everything else.
        const _isPublicLikeAggregateRead = _tableForAdminGate === 'post_shares' && String(method || 'GET').toUpperCase() === 'GET'
          && /^post_shares\?post_id=in\.\([^)]+\)&platform=eq\._like&select=post_id,member_id$/.test(path);
        if (['post_shares', 'push_subscriptions', 'read_receipts'].includes(_tableForAdminGate) && !isAdminCaller && !_isPublicLikeAggregateRead) {
          res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return;
        }
        if (!_sbProxyAllowed(PROD_SB_RULES, path, method) || _sbProxyBlocksSensitiveFieldsProd(path, method, reqBody, isAdminCaller)) {
          res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return;
        }
        // checkpoint phase1_requests_members (2026-12-06) — audit_log DELETE is narrowed to
        // ONLY ever target a pin_reset_request/unlock_request queue row, matching UAT's own
        // server-enforced restriction (appendFilter). audit_log also holds permanent records
        // (sebi_consent, access_approved, etc.) that must never be deletable through this
        // generic path — the allowlist above only checked table+method, not which row. The
        // client sends plain `audit_log?id=eq.<uuid>` (same shape the admin UI already uses);
        // the server — never the client — appends the event_type restriction before forwarding.
        let _fwdPath = path;
        if (_sbProxyTable(path) === 'audit_log' && String(method || 'GET').toUpperCase() === 'DELETE') {
          const _alMatch = /^audit_log\?id=eq\.([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(path);
          if (!_alMatch) { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return; }
          _fwdPath = `audit_log?id=eq.${_alMatch[1]}&event_type=in.(pin_reset_request,unlock_request)`;
        }
        // checkpoint gap1_resetpin_delete (2026-12-06, Codex post-review round 1, NON-BLOCKING
        // finding) — the allowlist above only checked table+method for the new `sessions`
        // DELETE permission, same as every other entry in PROD_SB_RULES — it never restricts
        // WHICH rows a path may target. An admin-proven caller could otherwise send a broad or
        // empty filter (e.g. `sessions?is_active=eq.true`, or no filter at all) and delete far
        // more than one member's sessions. Same narrowing discipline as audit_log's DELETE just
        // above: the client sends plain `sessions?member_id=eq.<uuid>` (resetMemberPin()'s own,
        // real, only call shape — confirmed by direct grep, Codex-reviewed as the sole sessions
        // DELETE caller in the project), and the server — never the client — is the one that
        // enforces this is the ONLY shape a sessions DELETE may take before forwarding.
        if (_sbProxyTable(path) === 'sessions' && String(method || 'GET').toUpperCase() === 'DELETE') {
          const _sessDelMatch = /^sessions\?member_id=eq\.([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(path);
          if (!_sessDelMatch) { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return; }
        }
        // checkpoint piece3_activity_tracking (2026-12-11, Codex round 1 non-blocking finding,
        // fixed before implementation) — PROD_SB_RULES' table+method allowlist above never
        // restricted WHICH row a feature_flags PATCH may target, same table-level-only gap as
        // audit_log/sessions DELETE just above. The real caller (admin_index.html's "Enable
        // Requests" toggle, and this piece's own activity on/off toggle) only ever sends
        // `feature_flags?key=eq.<one specific key>` — same narrowing discipline as the two
        // blocks above, never a new pattern.
        if (_sbProxyTable(path) === 'feature_flags' && String(method || 'GET').toUpperCase() === 'PATCH') {
          const _ffMatch = /^feature_flags\?key=eq\.(free_access_requests_enabled|activity_tracking_enabled)$/.exec(path);
          if (!_ffMatch) { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return; }
        }
        const fwdHeaders = { 'apikey': SB_KEY, 'Authorization': `Bearer ${SB_KEY}`, 'Content-Type': 'application/json', 'Prefer': 'return=representation', ...xh };
        const sbRes = await fetch(`${SB_URL}/rest/v1/${_fwdPath}`, { method, headers: fwdHeaders, ...(reqBody ? { body: reqBody } : {}) });
        const text = await sbRes.text();
        if (!sbRes.ok) {
          res.writeHead(sbRes.status, { 'Content-Type': 'application/json' });
          res.end(text || '[]');
          return;
        }
        const table = _sbProxyTable(path);
        const m = String(method || 'GET').toUpperCase();
        let rows = null;
        try { rows = text ? JSON.parse(text) : []; } catch { rows = null; }
        if (Array.isArray(rows)) {
          // checkpoint gap1_production_port (2026-12-06) — Production port of UAT's Gap 1 hook
          // (server.js:7633-7641 / :7811-7817). Blocking a device or logging a member out
          // (blockMemberDevice()/memberLogoutAll()/handlePinReset()/_mgLogoutDevices() in
          // Trading_Bot/index.html, all PATCH this table through this exact forwarding block,
          // all sending exactly `{ is_active: false }`) must kill that device's live login pass
          // immediately, not just flip the database row. Keyed on the device_id Supabase's own
          // response confirms was actually updated (never on sbRes.ok alone, which is also true
          // for a zero-row match) — same discipline as UAT's hook.
          // checkpoint gap1_production_port (2026-12-06, Codex post-review round 1, BLOCKER
          // fix) — memberLogoutAll() PATCHes every active session for a member (no device_id
          // filter), so Supabase can confirm more than one updated row (up to the 2-device
          // limit). Revoking only rows[0] left a second device still logged in. Now revokes
          // every confirmed row's own device_id, not just the first.
          // checkpoint gap1_production_port (2026-12-06, self-caught before reporting "no
          // impact" to Tushar) — `handleUnlock()` (index.html:2071-2079) ALSO PATCHes this same
          // table+method with NO device_id filter, but sends `{ locked_until: null,
          // failed_attempts_today: 0 }` — clearing a PIN lockout, not logging anyone out. The
          // original `table === 'sessions' && m === 'PATCH'` condition could not tell these
          // apart: unlocking a member with one locked-out device would have ALSO silently
          // killed a live, currently-in-use session token on their OTHER device. Fixed by
          // checking the exact request body UAT's own hook already keys on — mirroring UAT's
          // `finalBody === JSON.stringify({ is_active: false })` check exactly, same discipline,
          // not a new pattern. reqBody is the literal, unmodified string the client sent
          // (destructured once above, never reassigned — confirmed by direct read before this
          // fix) — a client cannot forge this to look like a deactivation without actually
          // sending one, since the same string is what Supabase itself executes.
          // checkpoint gap1_production_port (2026-12-06, Tushar's explicit ask) —
          // resetMemberPin() (index.html:2798-2806) DELETEs this member's session row(s)
          // outright ("they will be asked to set a new PIN on next login"). Confirmed by direct
          // grep this is the ONLY sessions DELETE call site anywhere in Trading_Bot/index.html
          // (the other DELETE in that file targets keep_alive_log, a different table) — so
          // table==='sessions' && m==='DELETE' is unambiguous, no body-shape check needed the
          // way PATCH needed one (a delete of the session row is inherently a logout, there is
          // no "delete but don't log out" variant to accidentally catch). Same row-confirmed,
          // loop-every-row discipline as the PATCH case below.
          const _gap1IsDeactivation = reqBody === JSON.stringify({ is_active: false });
          if (table === 'sessions' && ((m === 'PATCH' && _gap1IsDeactivation) || m === 'DELETE')) {
            for (const r of rows) {
              if (r && typeof r.device_id === 'string') _revokeProdMemberDeviceToken(r.device_id);
            }
          }
          if (table === 'sessions' && m === 'GET') rows = _stripSessionsPinHash(table, rows);
          if (table === 'posts' && m === 'GET' && !isAdminCaller) rows = await _prodRedactPostsForFreeViewer(rows);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(rows));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(text || '[]');
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: e.message }));
      }
    });
    return;
  }

  // ── PRODUCTION MEMBER LOGIN — POST /verify-pin, POST /setup-pin (checkpoint wp3_priority_a,
  // 2026-11-28, isolated candidate — REVISED 2026-11-29 after independent review found a
  // critical account-takeover gap in the first draft) ─────────────────────────────────────────
  // Moves PIN compare server-side. Previously 100% client-side in login.html.
  //
  // checkpoint piece1_pin_storage_migration (2026-12-09) — SUPERSEDES the paragraph that used to
  // sit here describing "pin_hash lives on sessions, one row per device" and the 3-case
  // consent_audit_log design below it. That design, and the account-takeover fix it describes,
  // are now history, not current behavior — see the piece1_pin_storage_migration comments inline
  // in /setup-pin and /verify-pin below for the current design (PIN on members.pin_hash, one
  // value per member, matching UAT; device-ownership check via audit_log login history, falling
  // back to access_requests only when there's no history yet). The old account-takeover gap this
  // paragraph used to describe cannot recur under the new design either: the atomic conditional
  // write (`members?...&pin_hash=is.null` PATCH) means a /setup-pin call can only ever succeed
  // once per member, from any device, full stop — there is no second "case" to separately reject.
  //
  // REVERTED 2026-11-29 (Tushar's explicit decision, acceptance review): the per-MEMBER
  // sentinel layer added under "review item 4" has been removed entirely. Lockout is back to
  // exactly the single, previously-approved device-specific behavior: 3 wrong attempts on a
  // given device locks THAT device for 30 minutes (`own.failed_attempts_today`/
  // `own.locked_until` below) — unchanged from production's own existing semantics. Cross-
  // account/cross-device fishing detection is explicitly out of scope for this candidate — a
  // separate future item, not partially built here. Accepted tradeoff, stated plainly: a wrong
  // guess from a freshly-generated device_id is no longer counted against anything, so cycling
  // device IDs again bypasses the lock, exactly as it did before review item 4 was ever added.
  if (req.method === 'OPTIONS' && (urlPath === '/verify-pin' || urlPath === '/setup-pin' || urlPath === '/check-mobile' || urlPath === '/check-lock')) {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' });
    res.end(); return;
  }

  if (req.method === 'POST' && (urlPath === '/verify-pin' || urlPath === '/setup-pin' || urlPath === '/check-mobile' || urlPath === '/check-lock')) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
    const nowMs = Date.now();
    const rlKey = 'prod:' + ip;
    if (!_pinRate.has(rlKey)) _pinRate.set(rlKey, { count: 0, reset: nowMs + 5 * 60 * 1000 });
    const rl = _pinRate.get(rlKey);
    if (nowMs > rl.reset) { rl.count = 0; rl.reset = nowMs + 5 * 60 * 1000; }
    rl.count++;
    if (rl.count > 20) {
      res.writeHead(429, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Too many requests. Please wait a few minutes.' }));
      return;
    }
    if (!SB_KEY) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'SUPABASE_KEY not set on server' })); return;
    }
    let rawBody = '';
    req.on('data', c => rawBody += c);
    req.on('end', async () => {
      res.writeHead(200, { 'Content-Type': 'application/json' }); // soft-fail pattern — body carries success/failure
      try {
        const parsed = JSON.parse(rawBody || '{}');
        const deviceId = String(parsed.device_id || '');

        // ── POST /check-mobile — narrow, purpose-built pre-login lookup (review item 2's fix).
        // Replaces login.html's old raw `members?mobile=eq...` and `sessions?member_id=eq...`
        // queries through /prod-sb — those are now blocked for non-admin callers (see
        // PROD_SB_MEMBER_SESSION_ADMIN_ONLY below). Returns ONLY the 3 booleans/ids the client
        // actually needs to pick a screen, never a raw row, never another member's data (the
        // lookup is by mobile number or by the caller's own stored member_id — the ONLY
        // identity data pre-login ever has to work with, same as production's existing design).
        if (urlPath === '/check-mobile') {
          if (!deviceId) { res.end(JSON.stringify({ exists: false })); return; }
          let members;
          if (parsed.mobile) {
            if (!/^\+91\d{10}$/.test(String(parsed.mobile))) { res.end(JSON.stringify({ exists: false })); return; }
            members = await sbFetch(`members?mobile=eq.${encodeURIComponent(parsed.mobile)}&select=id,status,pin_hash`);
          } else if (parsed.member_id) {
            members = await sbFetch(`members?id=eq.${String(parsed.member_id)}&status=eq.enabled&select=id,status,pin_hash`);
          } else { res.end(JSON.stringify({ exists: false })); return; }
          if (!members || !members.length) { res.end(JSON.stringify({ exists: false })); return; }
          const member = members[0];
          if (member.status === 'disabled') { res.end(JSON.stringify({ exists: true, memberId: member.id, disabled: true })); return; }
          // checkpoint piece1_pin_storage_migration (2026-12-09) — the PIN now lives once on
          // members.pin_hash (not per-device on sessions), so "does this member have a PIN"
          // is just this one field — no sessions lookup needed any more.
          res.end(JSON.stringify({ exists: true, memberId: member.id, hasPin: !!member.pin_hash })); return;
        }

        // ── POST /check-lock — narrow lock-status check for ONE exact (member_id, device_id)
        // pair, `select`-limited to `locked_until` only. Replaces login.html's old raw
        // `sessions?member_id=...&device_id=...&select=locked_until` call through /prod-sb.
        // Note: this reveals no more than /verify-pin's own response shape already does for a
        // guessed member_id (a locked:true/false + timestamp) — not a new information leak,
        // just moved off the now-admin-only /prod-sb sessions path.
        if (urlPath === '/check-lock') {
          const memberId = String(parsed.member_id || '');
          if (!memberId || !deviceId) { res.end(JSON.stringify({ locked: false })); return; }
          const rows = await sbFetch(`sessions?member_id=eq.${memberId}&device_id=eq.${deviceId}&select=locked_until`);
          const lu = (rows && rows[0]) ? rows[0].locked_until : null;
          res.end(JSON.stringify({ locked: !!(lu && new Date(lu) > new Date()), locked_until: lu })); return;
        }

        // ── POST /verify-pin, POST /setup-pin ───────────────────────────────
        const pin = String(parsed.pin || '');
        const memberId = String(parsed.member_id || '');
        if (!/^\d{4}$/.test(pin) || !deviceId || !memberId) { res.end(JSON.stringify({ success: false })); return; }
        const deviceType = /Mobi|Android/i.test(req.headers['user-agent'] || '') ? 'mobile' : 'desktop';
        const nowIso = new Date().toISOString();

        const members = await sbFetch(`members?id=eq.${memberId}&status=eq.enabled&select=id,tier,is_admin,free_access,pin_hash`);
        if (!members || !members.length) { res.end(JSON.stringify({ success: false, disabled: true })); return; }
        const member = members[0];

        // ── POST /setup-pin ───────────────────────────────────────────────
        // checkpoint piece1_pin_storage_migration (2026-12-09) — the real PIN now lives once on
        // members.pin_hash (not per-device on sessions.pin_hash). Device-ownership check moves
        // to UAT's own tested design (Tushar's decision C, 2026-12-09): a member with ANY prior
        // successful login (audit_log, event_type='login_success') must set up again only from a
        // device that has itself logged in before — this is what actually fixes the 88…8/77…77
        // stuck-account bug, because it isn't limited to the ONE original applying device the
        // way consent_audit_log was. A member with zero login history yet (true first-time setup)
        // is checked against their access_requests device instead; admin-added members with zero
        // access_requests rows are unlocked from any device, unchanged from today.
        if (urlPath === '/setup-pin') {
          if (PIN_WEAK_LIST.includes(pin)) { res.end(JSON.stringify({ success: false })); return; }

          const priorAnySuccess = await sbFetch(`audit_log?event_type=eq.login_success&member_id=eq.${memberId}&select=id&limit=1`);
          if (!Array.isArray(priorAnySuccess)) { res.end(JSON.stringify({ success: false, error: 'pin_check_failed' })); return; } // fails CLOSED — same discipline as the old anyPinAnywhere check
          if (priorAnySuccess.length) {
            const priorThisDevice = await sbFetch(`audit_log?event_type=eq.login_success&member_id=eq.${memberId}&device_id=eq.${deviceId}&select=id&limit=1`);
            if (!Array.isArray(priorThisDevice)) { res.end(JSON.stringify({ success: false, error: 'pin_check_failed' })); return; }
            if (!priorThisDevice.length) { res.end(JSON.stringify({ success: false, deviceNotRegistered: true })); return; }
          }
          // checkpoint free_tier_device_check_removal (2026-12-20, Tushar's explicit decision) —
          // true first-time setup (no prior login_success) no longer checks access_requests'
          // device_id at all. getDeviceId() is a per-browser localStorage token, not a hardware
          // ID — a different browser, an in-app browser opened from a shared link, or a cleared
          // cache all produce a different token on the same physical phone, and the "waiting for
          // approval" screen has no live reconnect, so the member is routinely expected to come
          // back later through a different context. That made deviceMismatch a structural false-
          // lockout, not a rare edge case. First-time setup is now treated exactly like an
          // admin-added paid member (zero access_requests rows) already was: unlocked from any
          // device, relying on the admin's manual request review as the real gate. Rollback:
          // restore the removed `else { ... }` block (read access_requests?member_id=...&
          // select=device_id, reject with deviceMismatch:true if the calling device_id doesn't
          // match any row that has one).

          // checkpoint device_limit_atomic (2026-12-04) — unchanged: the 2-device check still
          // runs inside withProdMemberDeviceLock, closing the concurrent-request race.
          // checkpoint prod_pass_sessions_column (2026-12-07) — unchanged: the pass is generated
          // before the write so its hash rides along on the same sessions row this call writes.
          const _passToken = crypto.randomBytes(24).toString('hex');
          const _passExpiresAtMs = Date.now() + PROD_MEMBER_TOKEN_TTL_MS;
          const _passHash = _sha256Hex(_passToken);
          const _passExpiresAtIso = new Date(_passExpiresAtMs).toISOString();
          const _setupLimit = await withProdMemberDeviceLock(memberId, async () => {
            const allActive = await _prodFreshActiveSessions(memberId);
            if (allActive && allActive.length >= 2) return { ok: false, reason: 'limitReached' };

            // Atomic conditional write (ported from UAT's checkpoint pin_hash_setup_identity) —
            // exactly one caller can ever win this transition. A 0-row response means pin_hash
            // was already non-null (lost a race, or a PIN already exists) — this is now the ONE
            // place that decides "already set," replacing the old separate anyPinAnywhere read.
            const newHash = bcrypt.hashSync(pin, 10);
            const written = await sbFetch(`members?id=eq.${memberId}&pin_hash=is.null`, { method: 'PATCH', body: JSON.stringify({ pin_hash: newHash }) });
            if (!Array.isArray(written)) return { ok: false, reason: 'write_failed' };
            if (!written.length) return { ok: false, reason: 'pinExistsElsewhere' };

            // Session row no longer carries the PIN — it's purely the device/lockout/pass record.
            // Reactivate a pre-existing row for this exact device instead of inserting a
            // duplicate (mirrors UAT exactly).
            const existing = await sbFetch(`sessions?member_id=eq.${memberId}&device_id=eq.${deviceId}&select=id`);
            const existingRow = (existing && existing.length) ? existing[0] : null;
            if (existingRow) {
              // checkpoint device_type_refresh_fix (2026-12-10) — also write the freshly-detected
              // device_type on reactivation, not just on first insert (same gap, same fix, as
              // UAT's equivalent spots above — this is the Production side of it).
              await sbFetch(`sessions?id=eq.${existingRow.id}`, { method: 'PATCH', body: JSON.stringify({ is_active: true, last_active: nowIso, failed_attempts_today: 0, locked_until: null, session_token_hash: _passHash, session_token_expires_at: _passExpiresAtIso, device_type: deviceType }) });
            } else {
              await sbFetch('sessions', { method: 'POST', body: JSON.stringify({ member_id: memberId, device_id: deviceId, device_type: deviceType, device_name: 'Unknown', is_active: true, last_active: nowIso, session_token_hash: _passHash, session_token_expires_at: _passExpiresAtIso }) });
            }

            // Post-write recheck — defensive second check now that the lock above is the real fix.
            const recheck = await _prodFreshActiveSessions(memberId);
            if (recheck && recheck.length > 2) {
              await sbFetch(`sessions?member_id=eq.${memberId}&device_id=eq.${deviceId}&is_active=eq.true`, { method: 'PATCH', body: JSON.stringify({ is_active: false }), headers: { 'Prefer': 'return=minimal' } });
              return { ok: false, reason: 'limitReached' };
            }
            return { ok: true };
          });
          if (!_setupLimit.ok) {
            const _err = _setupLimit.reason === 'write_failed' ? { error: 'write_failed' } : { [_setupLimit.reason]: true };
            res.end(JSON.stringify({ success: false, ..._err })); return;
          }

          // Best-effort login-history record — this is the data the device-ownership check
          // above (and future setups/resets) relies on. Fire-and-forget, same as UAT.
          sbFetch('audit_log', { method: 'POST', body: JSON.stringify({ event_type: 'login_success', member_id: memberId, device_id: deviceId, device_type: deviceType, event_data: { tier: member.tier, via: 'setup' } }) }).catch(() => {});

          const _setupToken = _issueProdMemberToken(memberId, deviceId, member.tier, member.is_admin, member.free_access, _passToken, _passExpiresAtMs);
          _prodActivity.savePass(_setupToken, memberId, deviceId, PROD_MEMBER_TOKEN_TTL_MS).catch(e => console.error('[prod-activity] savePass', e.message));
          res.end(JSON.stringify({ success: true, sessionToken: _setupToken })); return;
        }

        // ── POST /verify-pin ──────────────────────────────────────────────
        // checkpoint piece1_pin_storage_migration (2026-12-09) — the real PIN now lives once on
        // members.pin_hash, read the same way no matter which device asks. `own` (this device's
        // sessions row) is now purely the device/lockout/pass record — it is NEVER the source of
        // the PIN to compare against, and no longer needs pin_hash in its select at all.
        const ownRows = await sbFetch(`sessions?member_id=eq.${memberId}&device_id=eq.${deviceId}&select=id,is_active,failed_attempts_today,locked_until`);
        const own = (ownRows && ownRows.length) ? ownRows[0] : null;

        if (own && own.locked_until && new Date(own.locked_until) > new Date()) {
          res.end(JSON.stringify({ success: false, locked: true, locked_until: own.locked_until })); return;
        }

        if (!member.pin_hash) { res.end(JSON.stringify({ success: false })); return; } // no PIN set yet for this member

        let isMatch = false;
        if (_pinIsBcrypt(member.pin_hash)) isMatch = bcrypt.compareSync(pin, member.pin_hash);
        else if (_pinIsLegacySha256(member.pin_hash)) isMatch = (_pinLegacyHash(pin) === member.pin_hash);
        // Any other stored format: isMatch stays false — fail closed, never silently authenticate.

        // isRegisteredDevice (ported from UAT exactly): this device already has a currently
        // ACTIVE row — a refresh, not a new registration, so it skips the 2-device check
        // entirely. A row that exists but is inactive (e.g. previously blocked/logged-out) is
        // reactivated below, inside the lock, instead of being ignored in favour of inserting a
        // duplicate — closes a gap the old cross-device-fallback design had (it only ever looked
        // at OTHER devices once this device's own row was unusable, never at reviving this one).
        const isRegisteredDevice = !!(own && own.is_active);

        if (isMatch) {
          if (_pinIsLegacySha256(member.pin_hash)) {
            sbFetch(`members?id=eq.${memberId}`, { method: 'PATCH', body: JSON.stringify({ pin_hash: bcrypt.hashSync(pin, 10) }) }).catch(() => {});
          }
          // checkpoint prod_pass_sessions_column (2026-12-07) — unchanged: the pass is created
          // here so its hash rides along on the same sessions write this route already makes.
          const _passToken = crypto.randomBytes(24).toString('hex');
          const _passExpiresAtMs = Date.now() + PROD_MEMBER_TOKEN_TTL_MS;
          const _passHash = _sha256Hex(_passToken);
          const _passExpiresAtIso = new Date(_passExpiresAtMs).toISOString();
          if (isRegisteredDevice) {
            // checkpoint device_type_refresh_fix (2026-12-10) — see note at Production
            // /setup-pin's reactivation above; same fix, same reason.
            await sbFetch(`sessions?id=eq.${own.id}`, { method: 'PATCH', body: JSON.stringify({ is_active: true, last_active: nowIso, failed_attempts_today: 0, locked_until: null, session_token_hash: _passHash, session_token_expires_at: _passExpiresAtIso, device_type: deviceType }) });
          } else {
            // checkpoint device_limit_atomic (2026-12-04) — same lock as /setup-pin above;
            // shared per-member queue, since both routes can register a new device.
            const _verifyLimit = await withProdMemberDeviceLock(memberId, async () => {
              const allActive = await _prodFreshActiveSessions(memberId);
              if (allActive && allActive.length >= 2) return { ok: false };
              if (own) {
                // checkpoint device_type_refresh_fix (2026-12-10) — see note at Production
                // /setup-pin's reactivation above; same fix, same reason.
                await sbFetch(`sessions?id=eq.${own.id}`, { method: 'PATCH', body: JSON.stringify({ is_active: true, last_active: nowIso, failed_attempts_today: 0, locked_until: null, session_token_hash: _passHash, session_token_expires_at: _passExpiresAtIso, device_type: deviceType }) });
              } else {
                await sbFetch('sessions', { method: 'POST', body: JSON.stringify({ member_id: memberId, device_id: deviceId, device_type: deviceType, device_name: 'Unknown', is_active: true, last_active: nowIso, session_token_hash: _passHash, session_token_expires_at: _passExpiresAtIso }) });
              }
              // Defensive recheck — same race guard as /setup-pin above.
              const recheck = await _prodFreshActiveSessions(memberId);
              if (recheck && recheck.length > 2) {
                await sbFetch(`sessions?member_id=eq.${memberId}&device_id=eq.${deviceId}&is_active=eq.true`, { method: 'PATCH', body: JSON.stringify({ is_active: false }), headers: { 'Prefer': 'return=minimal' } });
                return { ok: false };
              }
              return { ok: true };
            });
            if (!_verifyLimit.ok) { res.end(JSON.stringify({ success: false, limitReached: true })); return; }
          }
          // Best-effort login-history record — same as /setup-pin above.
          sbFetch('audit_log', { method: 'POST', body: JSON.stringify({ event_type: 'login_success', member_id: memberId, device_id: deviceId, device_type: deviceType, event_data: { tier: member.tier } }) }).catch(() => {});
          const _verifyToken = _issueProdMemberToken(memberId, deviceId, member.tier, member.is_admin, member.free_access, _passToken, _passExpiresAtMs);
          _prodActivity.savePass(_verifyToken, memberId, deviceId, PROD_MEMBER_TOKEN_TTL_MS).catch(e => console.error('[prod-activity] savePass', e.message));
          res.end(JSON.stringify({ success: true, sessionToken: _verifyToken })); return;
        }

        // Wrong PIN — count against THIS device's own row only (production's original,
        // previously-approved per-device scoping — unchanged by this revert).
        if (own) {
          const newCount = (own.failed_attempts_today || 0) + 1;
          if (newCount >= MAX_ATTEMPTS_PIN) {
            const lu = new Date(Date.now() + LOCK_MINUTES_PIN * 60000).toISOString();
            await sbFetch(`sessions?id=eq.${own.id}`, { method: 'PATCH', body: JSON.stringify({ failed_attempts_today: newCount, locked_until: lu }) }).catch(() => {});
            res.end(JSON.stringify({ success: false, locked: true, locked_until: lu })); return;
          }
          await sbFetch(`sessions?id=eq.${own.id}`, { method: 'PATCH', body: JSON.stringify({ failed_attempts_today: newCount }) }).catch(() => {});
          res.end(JSON.stringify({ success: false, attemptsRemaining: MAX_ATTEMPTS_PIN - newCount })); return;
        }
        // No row for this device at all yet (never attempted before) — matches production's
        // existing behaviour: nothing is recorded. Not a new gap, not something this task asks
        // to additionally harden (cross-device/cross-account fishing is explicitly out of scope).
        res.end(JSON.stringify({ success: false, attemptsRemaining: MAX_ATTEMPTS_PIN - 1 })); return;
      } catch (e) {
        res.end(JSON.stringify({ success: false, error: e.message }));
      }
    });
    return;
  }

  // ── PRODUCTION MEMBER DATA — POST /member-sb (checkpoint wp3_priority_a, 2026-11-28,
  // isolated candidate; scope: 'posts' table + one narrow sessions heartbeat PATCH) ────────────
  // Broader per-table member self-service (device management, etc.) is Priority B's scope —
  // NOT built here. Caller identity comes ONLY from a valid production member token (issued by
  // /verify-pin or /setup-pin above) — never from anything the client claims. A missing/invalid
  // token on a posts GET is treated as the most-restricted (anonymous/free) viewer, mirroring
  // UAT's /uat-member-sb posts behaviour exactly — NOT rejected outright, since production has
  // always allowed anonymous/free browsing of the posts feed.
  //
  // FIX 2026-11-29: member_index.html's own 5-minute "update my last_active" heartbeat used to
  // go through /prod-sb with the legacy static secret, PATCHing `sessions` directly with a
  // client-claimed member_id/device_id — now that /prod-sb blocks `sessions` for non-admin
  // callers (review item 2), this one exact, narrow, member-token-scoped pattern moves here:
  // ONLY `last_active`, ONLY the caller's OWN member_id+device_id (from their validated token,
  // never the client's claim), nothing else accepted.
  //
  // FIX 2026-11-29 (Tushar's acceptance-review decision): post_shares (like/unlike)/
  // push_subscriptions (push registration)/read_receipts (read tracking) move here too, for the
  // same reason and by the same pattern — every one of these is a member acting on their OWN
  // row(s) in member_index.html's real, current code (confirmed by reading it directly; neither
  // admin_index.html nor login.html touch any of these 3 tables at all). The filter/body is
  // always REBUILT from the token's own memberId/deviceId, never taken from what the client
  // sent, for every write; reads are REJECTED if the client's claimed member_id doesn't match
  // the token's own. The one pre-existing anonymous exception (the public "who liked these
  // posts" aggregate, no member filter) is NOT handled here — it still goes through /prod-sb
  // unauthenticated, exactly as before (see that route's own exemption).
  if (req.method === 'OPTIONS' && urlPath === '/member-sb') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' });
    res.end(); return;
  }
  if (req.method === 'POST' && urlPath === '/member-sb') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (!SB_KEY) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'SUPABASE_KEY not set on server' })); return;
    }
    let mBody = '';
    req.on('data', c => mBody += c);
    req.on('end', async () => {
      try {
        const { token, path, method = 'GET', body: reqBody = null } = JSON.parse(mBody || '{}');
        if (!path) { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'path required' })); return; }
        const table = _sbProxyTable(path);
        const m = String(method || 'GET').toUpperCase();

        const _fwdHeadersMemberSb = { 'apikey': SB_KEY, 'Authorization': `Bearer ${SB_KEY}`, 'Content-Type': 'application/json', 'Prefer': 'return=representation' };
        async function _memberSbForward(fwdPath, fwdMethod, fwdBody) {
          const sbRes = await fetch(`${SB_URL}/rest/v1/${fwdPath}`, { method: fwdMethod, headers: _fwdHeadersMemberSb, ...(fwdBody ? { body: fwdBody } : {}) });
          const text = await sbRes.text();
          res.writeHead(sbRes.ok ? 200 : sbRes.status, { 'Content-Type': 'application/json' });
          res.end(text || '[]');
        }

        // checkpoint piece2_manage_devices (2026-12-10) — lets a member list their own
        // active devices for the new "Manage Devices" card. Rebuild-and-match discipline
        // identical to every other branch in this route: the only path ever forwarded is
        // this exact one, with member_id always from the token, never client-claimed.
        if (table === 'sessions' && m === 'GET') {
          const entry = await _validateProdMemberToken(token);
          if (!entry) { res.writeHead(401, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Unauthorized' })); return; }
          const expectedListPath = `sessions?member_id=eq.${entry.memberId}&is_active=eq.true&select=id,device_id,device_type,last_active&order=last_active.desc`;
          if (path !== expectedListPath) { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return; }
          await _memberSbForward(path, 'GET', null);
          return;
        }

        if (table === 'sessions' && m === 'PATCH') {
          const entry = await _validateProdMemberToken(token);
          if (!entry) { res.writeHead(401, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Unauthorized' })); return; }
          const expectedPath = `sessions?member_id=eq.${entry.memberId}&device_id=eq.${entry.deviceId}&is_active=eq.true`;
          // checkpoint member_logout_sync (2026-12-08) — member's own Logout button previously
          // never told the server at all (pure client-side localStorage clear), so a logged-out
          // device's row stayed is_active=true forever (until its 24h age-out), silently keeping
          // the 2-device limit full. Ported from UAT's already-tested logout(), which PATCHes
          // this exact shape. Scoped to the EXACT single-key body — same discipline as the
          // existing heartbeat check just below, and as Gap 1's own exact-body-match check
          // (server.js, /prod-sb) — never a looser "has is_active" check that a crafted extra
          // field could ride along with.
          let parsedBody = null;
          try { parsedBody = JSON.parse(reqBody || '{}'); } catch { parsedBody = null; }
          const isHeartbeat = parsedBody && Object.keys(parsedBody).length === 1 && 'last_active' in parsedBody;
          const isSelfLogout = reqBody === JSON.stringify({ is_active: false });

          // checkpoint piece2_manage_devices (2026-12-10) — a SEPARATE shape: removing a
          // DIFFERENT device (not necessarily the caller's own — that's the whole point).
          // Ported from UAT's "remove_device" candidate (_UAT_MEMBER_AUTH_RULES.sessions.PATCH
          // / _uatmBuildWriteBody), matched exactly, including NOT forbidding the target
          // device_id from equalling the caller's own — UAT's own tested design doesn't
          // restrict that either; the member app's own screen just never offers the button
          // for that case (Tushar's explicit decision, 2026-12-10: match UAT exactly here).
          // member_id in the query is always the token's own; Supabase's own filter still
          // enforces it too, so a crafted id/device_id that isn't genuinely this member's
          // simply matches zero rows. The body is checked for the right KEYS only — the
          // real locked_until value is always regenerated here, fresh, 30 minutes from now,
          // never the client's claimed value (a client could otherwise claim a past
          // timestamp or null and defeat the lockout entirely — Codex-confirmed, checkpoint
          // piece2_manage_devices pre-review).
          const _rmMatch = /^sessions\?id=eq\.([0-9a-f-]{36})&member_id=eq\.([0-9a-f-]{36})&device_id=eq\.(dev_[0-9a-f]{24})$/i.exec(path);
          const _rmBodyOk = !!parsedBody && Object.keys(parsedBody).length === 3
            && parsedBody.is_active === false && parsedBody.failed_attempts_today === 0 && ('locked_until' in parsedBody);
          const isRemoveDevice = !!(_rmMatch && _rmMatch[2] === entry.memberId && _rmBodyOk);

          if (path !== expectedPath && !isRemoveDevice) { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return; }
          if (path === expectedPath && !(isHeartbeat || isSelfLogout)) { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return; }
          if (isHeartbeat) { await _memberSbForward(path, 'PATCH', reqBody); return; }
          // isSelfLogout or isRemoveDevice — inlined (not through _memberSbForward, which
          // other callers share) so the confirmed updated row can be checked before
          // revoking — same "only revoke what Supabase's own response confirms changed"
          // discipline every Gap 1 hook already uses, never on sbRes.ok alone or a client claim.
          const _finalBody = isRemoveDevice
            ? JSON.stringify({ is_active: false, locked_until: new Date(Date.now() + 30 * 60000).toISOString(), failed_attempts_today: 0 })
            : reqBody;
          const sbRes = await fetch(`${SB_URL}/rest/v1/${path}`, { method: 'PATCH', headers: _fwdHeadersMemberSb, body: _finalBody });
          const text = await sbRes.text();
          if (sbRes.ok) {
            try {
              const rows = JSON.parse(text);
              if (Array.isArray(rows) && rows.length && typeof rows[0].device_id === 'string') _revokeProdMemberDeviceToken(rows[0].device_id);
            } catch (e) { /* malformed/empty response — nothing confirmed updated, revoke nothing */ }
          }
          res.writeHead(sbRes.ok ? 200 : sbRes.status, { 'Content-Type': 'application/json' });
          res.end(text || '[]');
          return;
        }

        // ── members: own row only, exactly 4 safe fields (tier/is_admin/status/tour_completed),
        // read-only except the one tour_completed write. (member_index.html's own tier/status
        // lookups across several tabs + the onboarding-tour check/close — these used to go
        // through /prod-sb with the legacy secret, which now correctly requires a proven admin
        // token for `members` and no longer accepts them; this narrow, token-scoped door is the
        // member-owned replacement, same pattern as sessions/post_shares/push_subscriptions/
        // read_receipts above and below.) No wildcard select, no extra query parameter, no field
        // outside the allowlist, no id other than the caller's own — any of those is Forbidden.
        if (table === 'members') {
          const entry = await _validateProdMemberToken(token);
          if (!entry) { res.writeHead(401, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Unauthorized' })); return; }
          // CODEX FINDING (2026-12-05, round 1, BLOCKER): a first draft parsed the query with
          // URLSearchParams and checked only q.get('id')/q.get('select') — which reads just the
          // FIRST value of a repeated key — then forwarded the client's own raw `path` string,
          // so a crafted `select=tier&select=<other>` or a second `id=` could ride along
          // unvalidated. Fixed the same way `sessions` PATCH and `post_shares` DELETE above
          // already do it: rebuild the exact expected path from validated parts and require an
          // exact string match; forward only the rebuilt path, never the client's raw one.
          if (m === 'GET') {
            const q = new URLSearchParams(path.split('?')[1] || '');
            const _memberFieldAllowlist = ['tier', 'is_admin', 'status', 'tour_completed', 'free_access'];
            const selectFields = (q.get('select') || '').split(',').filter(Boolean);
            const fieldsOk = selectFields.length > 0 && selectFields.every(f => _memberFieldAllowlist.includes(f));
            const rebuiltPath = `members?id=eq.${entry.memberId}&select=${selectFields.join(',')}`;
            if (!fieldsOk || path !== rebuiltPath) { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return; }
            await _memberSbForward(rebuiltPath, 'GET', null);
            return;
          }
          if (m === 'PATCH') {
            let claimed; try { claimed = JSON.parse(reqBody || '{}'); } catch { claimed = null; }
            const bodyOk = !!claimed && Object.keys(claimed).length === 1 && claimed.tour_completed === true;
            const rebuiltPath = `members?id=eq.${entry.memberId}`;
            if (!bodyOk || path !== rebuiltPath) { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return; }
            await _memberSbForward(rebuiltPath, 'PATCH', JSON.stringify({ tour_completed: true }));
            return;
          }
          res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return;
        }

        // ── post_shares: like (POST) / unlike (DELETE) — own row only, body rebuilt from the
        // token, never the client's claimed member_id. (member_index.html toggleLike().)
        if (table === 'post_shares' && (m === 'POST' || m === 'DELETE')) {
          const entry = await _validateProdMemberToken(token);
          if (!entry) { res.writeHead(401, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Unauthorized' })); return; }
          if (m === 'POST') {
            let claimed; try { claimed = JSON.parse(reqBody || '{}'); } catch { claimed = null; }
            if (!claimed || claimed.platform !== '_like' || !claimed.post_id) { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return; }
            const rebuilt = JSON.stringify({ post_id: claimed.post_id, member_id: entry.memberId, platform: '_like', shared_at: new Date().toISOString() });
            await _memberSbForward('post_shares', 'POST', rebuilt);
            return;
          }
          // DELETE — identity lives in the query string, not a body; validate it matches the
          // token exactly rather than rebuilding (there is nothing to rebuild a query from here).
          const q = new URLSearchParams(path.split('?')[1] || '');
          const postId = (q.get('post_id') || '').replace(/^eq\./, '');
          const expected = `post_shares?post_id=eq.${postId}&member_id=eq.${entry.memberId}&platform=eq._like`;
          if (!postId || path !== expected) { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return; }
          await _memberSbForward(path, 'DELETE', null);
          return;
        }

        // ── push_subscriptions: own member_id AND own device_id only (from the token), for
        // every method. (member_index.html subscribeToPush().)
        if (table === 'push_subscriptions') {
          const entry = await _validateProdMemberToken(token);
          if (!entry) { res.writeHead(401, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Unauthorized' })); return; }
          if (m === 'GET' || m === 'DELETE') {
            const q = new URLSearchParams(path.split('?')[1] || '');
            const memberIdOk = q.get('member_id') === `eq.${entry.memberId}`;
            const deviceIdOk = q.get('device_id') === `eq.${encodeURIComponent(entry.deviceId)}` || q.get('device_id') === `eq.${entry.deviceId}`;
            if (!memberIdOk || !deviceIdOk) { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return; }
            await _memberSbForward(path, m, null);
            return;
          }
          if (m === 'POST') {
            let claimed; try { claimed = JSON.parse(reqBody || '{}'); } catch { claimed = null; }
            if (!claimed || !claimed.subscription_json) { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return; }
            const rebuilt = JSON.stringify({ member_id: entry.memberId, device_id: entry.deviceId, subscription_json: claimed.subscription_json, last_used: new Date().toISOString() });
            await _memberSbForward('push_subscriptions', 'POST', rebuilt);
            return;
          }
          res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return;
        }

        // ── read_receipts: own member_id only (from the token), for every method.
        // (member_index.html markPostRead() + the bulk unread-check in fetchUpdates().)
        if (table === 'read_receipts') {
          const entry = await _validateProdMemberToken(token);
          if (!entry) { res.writeHead(401, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Unauthorized' })); return; }
          if (m === 'GET') {
            const q = new URLSearchParams(path.split('?')[1] || '');
            if (q.get('member_id') !== `eq.${entry.memberId}`) { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return; }
            await _memberSbForward(path, 'GET', null);
            return;
          }
          if (m === 'POST') {
            let claimed; try { claimed = JSON.parse(reqBody || '{}'); } catch { claimed = null; }
            if (!claimed || !claimed.post_id) { res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return; }
            const rebuilt = JSON.stringify({ post_id: claimed.post_id, member_id: entry.memberId, delivered_at: claimed.delivered_at || new Date().toISOString(), opened_at: claimed.opened_at || new Date().toISOString(), device_id: claimed.device_id || entry.deviceId });
            await _memberSbForward('read_receipts', 'POST', rebuilt);
            return;
          }
          res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return;
        }

        // checkpoint piece6_request_access_port (2026-12-13) — lets the popup's "Request Free
        // Access" CTA know whether the admin's own on/off switch (fa-feature-toggle in the
        // admin app) is currently on, before deciding whether to show the button at all.
        // Read-only, no member data, no token required — mirrors UAT's own already-tested
        // _UAT_MEMBER_NOAUTH_RULES.feature_flags.GET exactly. Scoped to this one literal path.
        if (table === 'feature_flags' && m === 'GET') {
          if (path !== 'feature_flags?key=eq.free_access_requests_enabled&select=value') {
            res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return;
          }
          await _memberSbForward(path, 'GET', null);
          return;
        }

        // checkpoint piece7_block24h_port (2026-12-13) — lets a device ask "am I currently
        // blocked" before it's ever logged in. Read-only, no member data, no token required —
        // mirrors UAT's own already-tested _UAT_MEMBER_NOAUTH_RULES.device_blocks.GET exactly.
        // Scoped to exactly device_id (+ optional scope=app) on select=blocked_until only.
        if (table === 'device_blocks' && m === 'GET') {
          const _dbMatch = /^device_blocks\?device_id=eq\.([A-Za-z0-9_-]{1,100})(&scope=eq\.app)?&select=blocked_until$/.exec(path);
          if (!_dbMatch) {
            res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return;
          }
          await _memberSbForward(path, 'GET', null);
          return;
        }

        if (table !== 'posts' || m !== 'GET') {
          res.writeHead(403, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'Forbidden' })); return;
        }
        const entry = await _validateProdMemberToken(token);
        const fwdHeaders = { 'apikey': SB_KEY, 'Authorization': `Bearer ${SB_KEY}`, 'Content-Type': 'application/json', 'Prefer': 'return=representation' };
        const sbRes = await fetch(`${SB_URL}/rest/v1/${path}`, { method: m, headers: fwdHeaders });
        const text = await sbRes.text();
        if (!sbRes.ok) { res.writeHead(sbRes.status, { 'Content-Type': 'application/json' }); res.end(text || '[]'); return; }
        let rows; try { rows = text ? JSON.parse(text) : []; } catch { rows = []; }
        if (await _prodMemberIsUnlockedViewer(entry)) {
          res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(rows)); return;
        }
        const out = await _prodRedactPostsForFreeViewer(rows);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(out));
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: e.message }));
      }
    });
    return;
  }

  // ── DEPLOY AUTH GATE — POST /deploy-auth ─────────────────────────────────────
  if (req.method === 'POST' && urlPath === '/deploy-auth') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (!TOTP_DEPLOY_SEC) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'TOTP_DEPLOY_SECRET not configured on server' })); return;
    }
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const { totp } = JSON.parse(body || '{}');
        if (!totp) { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: false, error: 'totp required' })); return; }
        // Clean expired replay entries
        for (const [k, ts] of _usedTOTP) { if (Date.now() - ts > 120000) _usedTOTP.delete(k); }
        const replayKey = `${totp}-${Math.floor(Date.now() / 1000 / 30)}`;
        if (_usedTOTP.has(replayKey)) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Code already used — wait for next code' })); return;
        }
        if (!verifyTOTP(TOTP_DEPLOY_SEC, totp)) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Invalid code' })); return;
        }
        _usedTOTP.set(replayKey, Date.now());
        console.log(`[DEPLOY-AUTH] ✅ Approved at ${new Date().toISOString()}`);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      } catch(e) { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: false, error: e.message })); }
    });
    return;
  }

  if (req.method === 'POST') {
    const incomingSecret = req.headers['x-telegram-bot-api-secret-token'] || '';
    const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET || '';
    const secretOk = expectedSecret.length > 0
      && incomingSecret.length === expectedSecret.length
      && crypto.timingSafeEqual(Buffer.from(incomingSecret), Buffer.from(expectedSecret));

    if (!secretOk) {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('OK');
      return;
    }

    let rawBody = '';
    req.on('data', chunk => { rawBody += chunk.toString(); });
    req.on('end', async () => {
      // Respond immediately so Telegram doesn't retry
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('OK');

      let body;
      try { body = JSON.parse(rawBody); }
      catch { console.log('Bad JSON from Telegram (ignored)'); return; }

      try {
        maybeDailyReset();
        if (body.callback_query) {
          await handleCallback(body.callback_query);
          checkSLs().catch(e => tgAlert(`⚠️ SL check error: ${e.message}`));
          return;
        }
        const msg = body.message;
        if (!msg?.text) return;
        if (String(msg.chat.id) !== String(CHAT_ID)) {
          console.log(`Ignored message from chat ${msg.chat.id}`);
          return;
        }
        console.log(`MSG from ${msg.chat.id}: ${msg.text.slice(0,50)}`);
        await handleMessage(msg.text);
        checkSLs().catch(e => tgAlert(`⚠️ SL check error: ${e.message}`));
      } catch (e) {
        console.error('Handler error:', e);
        tgAlert(`🆘 <b>Bot Error:</b> ${e.message}`).catch(() => {});
      }
    });
    return;
  }

  res.writeHead(405); res.end('Method Not Allowed');
});

// ── START ─────────────────────────────────────────────────────────────────────
function isMarketHours() {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const h = now.getHours(), m = now.getMinutes(), day = now.getDay();
  return day >= 1 && day <= 5 && (h > 9 || (h === 9 && m >= 15)) && (h < 15 || (h === 15 && m <= 45));
}

// checkpoint market_close_timing_update (2026-12-22) — dedicated gate for the market-data
// scraper's OWN outer lifecycle only: runMarketScraper()'s "keep fetching index/equity prices"
// check, line ~4132. Deliberately kept separate from isMarketHours() above — that function is
// shared by SL-hit detection (checkSupabaseSLs), buy-trigger detection (checkSupabaseTriggers),
// the 30s SL/trigger poll loop, and other option-price/ops logic that must stay on the
// ORIGINAL 3:30/3:45 PM boundary per Tushar's explicit scope decision ("Our exit logic remains
// unchanged"). Using MARKET_SCRAPER_STOP_MINS here, not isMarketHours(), is what keeps this
// change isolated to market-data fetch/publish timing only.
function isMarketDataFetchHours() {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const mins = now.getHours() * 60 + now.getMinutes();
  const day = now.getDay();
  return day >= 1 && day <= 5 && mins >= 9 * 60 + 15 && mins <= MARKET_SCRAPER_STOP_MINS;
}

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err.message, err.stack);
  tgAlert(`🆘 <b>Uncaught exception:</b> ${err.message}`).catch(() => {});
});

process.on('unhandledRejection', (reason) => {
  const msg = reason instanceof Error ? reason.message : String(reason);
  console.error('Unhandled rejection:', msg);
  tgAlert(`🆘 <b>Unhandled rejection:</b> ${msg}`).catch(() => {});
});

loadState();
// Local market snapshot first — /market serves the VM's own latest copy from the first request (market_json_stale)
// _lastRealPriceTs seeded from the snapshot so a restart with every price source down keeps the true date (not "now")
{ const _snap = loadMarketSnapshotLocal(); if (_snap) { _latestMarketData = _snap; _lastRealPriceTs = Date.parse(_snap.lastUpdated) || 0; _idxLastGoodTs = { NIFTY: _lastRealPriceTs, SENSEX: _lastRealPriceTs, BANKNIFTY: _lastRealPriceTs }; } }
loadHolidayState();
loadPushSent();
loadNifty50Cache();
server.listen(PORT, () => console.log(`T2S bot v5.0 listening on port ${PORT}`));

// Periodic GitHub poll — refreshes _latestMarketData when Python scraper (market_scraper.py) is
// pushing to GitHub. Never overwrites with older/equal data; preserves in-memory option chain fields.
// checkpoint no_yahoo_source (2026-10-28) — gated to market hours: market_scraper.py has its own
// market-hours guard and auto-stop at 3:45pm IST (confirmed in Trading_Bot/market_scraper.py), so
// it never pushes anything new outside market hours either — nothing for this poll to find while
// closed. Consistent with Tushar's rule: no live-data API calls while the market is closed.
setInterval(async () => {
  if (!isMarketHours()) return;
  try {
    const r = await ft(`https://raw.githubusercontent.com/${GH_REPO}/main/market.json?t=${Date.now()}`, {}, 5000);
    if (!r.ok) return;
    const fresh = await r.json();
    const freshTs = fresh.lastUpdated || '';
    const memTs   = _latestMarketData?.lastUpdated || '';
    if (freshTs > memTs) {
      _latestMarketData = {
        ...fresh,
        optionLTPs:         _latestMarketData?.optionLTPs         || {},
        optionHighs:        _latestMarketData?.optionHighs        || {},
        optionHighsPostIds: _latestMarketData?.optionHighsPostIds || {},
        // checkpoint session_low_server_wiring_followup (2026-10-22) — this site was missed
        // in the original wiring (found live: optionLows was being wiped every ~10s by this
        // exact poll). Mirrors the optionHighs/optionHighsPostIds preservation immediately above.
        optionLows:         _latestMarketData?.optionLows         || {},
        optionLowsPostIds:  _latestMarketData?.optionLowsPostIds  || {},
        expiry:             _latestMarketData?.expiry
      };
      console.log('[market-poll] _latestMarketData updated from GitHub:', freshTs);
    }
  } catch { /* non-fatal */ }
}, 10_000);

// On startup: populate _latestMarketData from GitHub so /market works immediately
setTimeout(async () => {
  try {
    const r = await ft(`https://raw.githubusercontent.com/${GH_REPO}/main/market.json?t=${Date.now()}`, {}, 8000);
    if (r.ok) {
      // Newest wins — never replace the local snapshot with an older GitHub copy (market_json_stale)
      const gh = await r.json();
      const ghTs  = Date.parse(gh?.lastUpdated || '') || 0;
      const memTs = Date.parse(_latestMarketData?.lastUpdated || '') || 0;
      if (!_latestMarketData || ghTs > memTs) { _latestMarketData = gh; if (ghTs > _lastRealPriceTs) _lastRealPriceTs = ghTs; }
    }
  } catch(e) { console.log('Startup market.json fetch failed:', e.message); }
  // checkpoint market_data_manual_restore_20261115 — one-time, self-disarming; see definition above.
  await applyMarketDataManualRestoreIfNeeded().catch(e => console.error('[market] manual restore error:', e.message));
  // checkpoint market_data_wipro_strip_20261115 — one-time, content-based, self-disarming; see definition above.
  stripStaleWiproIfPresent();
  // If session was restored from state.json, re-download scrip master (it's in-memory only)
  if (session.token && session.baseUrl) {
    _scripMasterTs = 0; _scripMasterAttemptTs = 0;
    downloadScripMaster().catch(e => console.error('[scrip] startup download error:', e.message));
  }
  // checkpoint nifty50_manual_seed_20261115 — one-time, self-disarming; see definition above.
  applyNifty50ManualSeedIfNeeded();
  // getNifty50Symbols() now decides internally whether today is a scheduled refresh day (or a
  // pending retry) — calling it unconditionally here costs nothing on a non-scheduled day.
  getNifty50Symbols().catch(() => {}); // non-blocking; runs in background
  if (isMarketHours() && !marketScraperInterval) {
    startMarketScraper();
  }
  // checkpoint no_yahoo_source (2026-10-28) — removed: Yahoo closing-movers refresh, and the
  // forced runMarketScraper(true) live-fetch that used to run here when market is closed at
  // startup. Per Tushar's decision: no live-data API of any kind should be hit while the market
  // is closed, including at restart — the local snapshot already loaded above (loadMarketSnapshotLocal,
  // market_json_stale fix) already holds the correct last-fetched data, so no refetch is needed.
}, 5000);

// checkpoint market_data_add_missing_bse_20261115 — separate, later timeout (not inside the
// 5s one above) so downloadScripMaster() — fire-and-forget at the 5s mark — has real time to
// finish resolving BSE's token before this looks for it; see function definition above.
setTimeout(() => {
  addMissingBSEIfNeeded().catch(e => console.error('[market] BSE add error:', e.message));
}, 20000);

// ── SUPABASE TRADE SL MONITOR ─────────────────────────────────────────────────
// Extract option-price SL (< 5000) from reply text — ignores spot-level SLs
function extractOptSL(text) {
  const pats = [
    /(?:revised?|modif|moved?|shifted?|new|updated?)\s+sl\s+(?:to\s+)?(?:₹\s*)?(\d+(?:\.\d+)?)/i,
    /sl\s+(?:to|at|now|=)\s*(?:₹\s*)?(\d+(?:\.\d+)?)/i,
    /(?:sl|stop[\s-]?loss).{0,20}(?:revised?|changed|updated|moved)\s*(?:to\s*)?(?:₹\s*)?(\d+(?:\.\d+)?)/i,
    /\bsl\s+(?:₹\s*)?(\d+(?:\.\d+)?)\b/i,  // bare "SL 166" or "SL ₹166"
    /(\d+(?:\.\d+)?)\s+as\s+(?:my\s+|the\s+|a\s+)?(?:sl|stop[\s-]?loss)\b/i,  // "106 as SL" (mirrors client slPats[8])
    /modif[a-z]*\s+sl[^0-9]*to\s+(\d{3,6}(?:\.\d+)?)/i,  // "Modifying SL for remaining to 187"
    /\b(\d{2,4}(?:\.\d+)?)[^0-9\n]{0,25}?\bas\s+(?:(?:my|the|a|an)\s+)?(?:sl|stop[\s-]?loss|stoploss)\b/i  // "110 (day's low) as SL" (mirrors client isSLPhrasing L2589); \b prevents sub-digit match
  ];
  for (const p of pats) {
    const m = text.match(p);
    if (m) { const v = parseFloat(m[1]); if (v > 0 && v < 5000) return v; }
  }
  return null;
}

function sbTradeFullyExited(replies) {
  let cum = 0;
  let notHoldingDate = null;
  for (const r of [...replies].reverse()) { // oldest first
    const t = (r.content || '').toLowerCase();
    if (/\bsl\b.{0,20}(?:hit|triggered|gone)|stop[\s-]?loss.{0,10}(?:hit|triggered)|fully\s+exit|full\s+exit|exit(?:ed|ing)?\s+full|exit(?:ed|ing)?\s+all|\bfully\s+out\b/.test(t)) return true;
    const pm = t.match(/exit(?:ed|ing)?\s+(?:(?:another|remaining)\s+)?(\d+)\s*%/); if (pm) { cum += parseInt(pm[1]); if (cum >= 100) return true; }
    // Detect explicit intraday-only intent: "Will not hold overnight" / "won't hold tomorrow" etc.
    if (!notHoldingDate && /\b(?:not|won'?t|will\s+not|wont|don'?t|dont)\b.{0,25}\bhold(?:ing)?\b.{0,20}\b(?:overnight|next\s+day|tomorrow)\b/i.test(r.content||''))
      notHoldingDate = r.sent_at || r.created_at;
  }
  // If admin explicitly said "not holding overnight" and market has since closed, treat as exited
  if (notHoldingDate) {
    const tz = { timeZone: 'Asia/Kolkata' };
    const ist = new Date(new Date().toLocaleString('en-US', tz));
    const msgIST = new Date(new Date(notHoldingDate).toLocaleString('en-US', tz));
    if (ist.toDateString() !== msgIST.toDateString()) return true; // next day → fully exited
    if (ist.getHours() * 60 + ist.getMinutes() >= 15 * 60 + 30) return true; // same day, post-market
  }
  return false;
}

// Check Supabase trade posts against live Kotak option CMPs; auto-post SL hit follow-up
async function checkSupabaseSLs() {
  if (!isMarketHours() || !session.token) return;
  const ist = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const today = ist.toDateString();
  if (_sbAlertDate !== today) { _sbSlAlertedToday.clear(); _sbAlertDate = today; }
  if (_slMapsDate !== today) { _slMinPerPost = {}; _slLevelPerPost = {}; _slMapsDate = today; }
  let _slStateChanged = false; // persist SL level / min reset once per check (sl_restart_persist)
  try {
    const since = new Date(ist); since.setHours(0, 0, 0, 0);
    const _todayPosts = await sbFetch(
      `posts?post_type=eq.trade_alert&is_deleted=eq.false&parent_id=is.null&sent_at=gte.${encodeURIComponent(since.toISOString())}&select=id,content`,
      { method: 'GET' }
    );
    // + still-open trades from previous days (overnight/positional) — today's query above is unchanged (overnight_sl)
    const posts = [...(Array.isArray(_todayPosts) ? _todayPosts : []), ...await sbOvernightOpenPosts(since.toISOString())];
    if (!posts.length) return;
    const reps = await sbFetch(
      `posts?is_deleted=eq.false&parent_id=in.(${posts.map(p => `"${p.id}"`).join(',')})&order=sent_at.desc&select=id,parent_id,content`,
      { method: 'GET' }
    );
    const rMap = {};
    reps.forEach(r => { (rMap[r.parent_id] = rMap[r.parent_id] || []).push(r); });

    for (const post of posts) {
      if (_sbSlAlertedToday.has(post.id)) continue;
      const pr = rMap[post.id] || [];
      if (sbTradeFullyExited(pr)) continue;
      // T2S-SRV-20260721-001: detect trade direction — SELL uses cmp >= sl, BUY uses cmp <= sl
      const _postLo = (post.content || '').toLowerCase();
      const _isSellPost = /\bsell(?:ing)?\b/.test(_postLo);
      let sl = null;
      for (const r of pr) { const v = extractOptSL(r.content || ''); if (v) { sl = v; break; } }
      // "SL to cost / no loss" = entry price — resolve from original post
      if (!sl) {
        const hasCostSL = pr.some(r => /sl\s+(?:to|at|moved?\s+to|revised?\s+to)\s+cost|modif[a-z]*\s+sl[^0-9]*to\s+cost|no[\s-]?loss|breakeven|cost\s+sl/i.test(r.content || ''));
        if (hasCostSL) {
          const em = (post.content || '').match(/(?:buy(?:ing)?|sell(?:ing)?)[\s\S]*?\bat\s+₹?\s*(\d+(?:\.\d+)?)/i);
          if (em) sl = parseFloat(em[1]);
        }
      }
      if (!sl) continue;
      const t = (post.content || '').toUpperCase();
      const im = t.match(/\b(NIFTY|BANKNIFTY|SENSEX|MIDCAP)\b/); if (!im) continue;
      const am = t.slice(t.indexOf(im[1]) + im[1].length).match(/\b(\d{4,6})\b/); if (!am) continue;
      const tm = t.match(/\b(CE|PE)\b/); if (!tm) continue;
      const key = `${im[1]}-${am[1]}-${tm[1]}`;
      const cmp = _optionChain[key];
      // S2 (BUY only): evaluate old-SL breach BEFORE resetting minimum on SL change (RCA_20260923 Q2)
      if (!_isSellPost) {
        const _oldSL = _slLevelPerPost[post.id];
        if (_oldSL !== undefined && sl !== _oldSL
            && _slMinPerPost[post.id] != null && _slMinPerPost[post.id] <= _oldSL) {
          // Min LTP breached under the old SL — fire breach at old SL level (R2), skip normal check
          _sbSlAlertedToday.add(post.id);
          const ep = Math.round(_oldSL * 100) / 100;
          await sbFetch('posts', {
            method: 'POST',
            body: JSON.stringify({
              content: `🔴 SL hit\nExiting at ₹${ep}\nCMP ₹${ep}`,
              post_type: 'follow_up', audience: 'all',
              allow_sharing: false, is_deleted: false,
              parent_id: post.id, sent_at: new Date().toISOString()
            })
          });
          await tgSend(`🔴 <b>SL HIT (auto, old SL)</b>\n<b>${key}</b>\nMin ₹${_slMinPerPost[post.id]} ≤ old SL ₹${_oldSL}\nFollow-up posted to PWA.`);
          continue;
        } else if (sl !== _oldSL) {
          // SL changed or first appearance — reset min so pre-SL LTP dips don't retroactively breach
          // Guard: only store a valid positive finite CMP; undefined/null/NaN/0 would be unsafe via Math.min
          _slMinPerPost[post.id] = (cmp > 0 && isFinite(cmp)) ? cmp : undefined;
          _slStateChanged = true;
        }
        if (_slLevelPerPost[post.id] !== sl) _slStateChanged = true;
        _slLevelPerPost[post.id] = sl;
      }
      // For BUY: use lowest CMP seen this session (persists even if CMP recovered above SL)
      // For SELL: use current CMP (highs already tracked via _optionHighs for [HIGH:X])
      const _minEver = _slMinPerPost[post.id];
      const effectiveCmp = (!_isSellPost && _minEver !== undefined)
        ? Math.min(cmp || Infinity, _minEver)
        : cmp;
      if (!effectiveCmp || effectiveCmp === Infinity) continue;
      // Direction-aware SL check: SELL hits SL when premium RISES above sl; BUY when it falls below
      if (_isSellPost ? (effectiveCmp >= sl) : (effectiveCmp <= sl)) {
        _sbSlAlertedToday.add(post.id);
        // R2: exit price = SL level in force at breach (not effectiveCmp which is the historical min LTP)
        const ep = Math.round(sl * 100) / 100;
        await sbFetch('posts', {
          method: 'POST',
          body: JSON.stringify({
            content: `🔴 SL hit\nExiting at ₹${ep}\nCMP ₹${ep}`,
            post_type: 'follow_up', audience: 'all',
            allow_sharing: false, is_deleted: false,
            parent_id: post.id, sent_at: new Date().toISOString()
          })
        });
        const _dir = _isSellPost ? '≥' : '≤';
        await tgSend(`🔴 <b>SL HIT (auto)</b>\n<b>${key}</b>\nCMP ₹${cmp} ${_dir} SL ₹${sl}\nFollow-up posted to PWA.`);
      }
    }
    if (_slStateChanged) saveState().catch(() => {}); // persist SL memory (sl_restart_persist)
  } catch(e) { console.error('[sb-sl]', e.message); }
}

// Auto-post "✅ Buying triggered" when live CMP first reaches the entry price
async function checkSupabaseTriggers() {
  if (!isMarketHours() || !session.token) return;
  const ist = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const today = ist.toDateString();
  if (_sbTrigAlertDate !== today) { _sbTrigAlertedToday.clear(); _sbTrigAlertDate = today; }
  if (_trigMapsDate !== today) { _trigMaxPerPost = {}; _trigMinPerPost = {}; _trigMapsDate = today; }
  try {
    const since = new Date(ist); since.setHours(0, 0, 0, 0);
    const posts = await sbFetch(
      `posts?post_type=eq.trade_alert&is_deleted=eq.false&parent_id=is.null&sent_at=gte.${encodeURIComponent(since.toISOString())}&select=id,content`,
      { method: 'GET' }
    );
    if (!posts.length) return;
    const reps = await sbFetch(
      `posts?is_deleted=eq.false&parent_id=in.(${posts.map(p => `"${p.id}"`).join(',')})&order=sent_at.desc&select=id,parent_id,content`,
      { method: 'GET' }
    );
    const rMap = {};
    reps.forEach(r => { (rMap[r.parent_id] = rMap[r.parent_id] || []).push(r); });
    const STATUS_ONLY = /^(yet\s+to\s+trigger|not\s+triggered|watching|waiting|will\s+update|update\s+later|let.*see|tracking|monitoring|on\s+watch|avoid\s+(?:now|this|trade)|skip\s+(?:now|this|trade)|don['']?t\s+(?:take|enter))/i;

    for (const post of posts) {
      if (_sbTrigAlertedToday.has(post.id)) continue;
      const pr = rMap[post.id] || [];
      if (sbTradeFullyExited(pr)) { _sbTrigAlertedToday.add(post.id); continue; }
      // Skip if follow-ups already confirm trigger (non-status-only reply exists)
      const validReplies = pr.filter(r => !STATUS_ONLY.test((r.content||'').trim()) && !(r.content||'').includes('[T2S_UNLOCK]'));
      if (validReplies.length > 0) { _sbTrigAlertedToday.add(post.id); continue; }
      // Extract entry price — format: "I am buying Nifty 24200 CE at 110"
      const em = (post.content||'').match(/(?:buy(?:ing)?|sell(?:ing)?)[\s\S]*?\bat\s+₹?\s*(\d+(?:\.\d+)?)/i);
      if (!em) continue;
      const entry = parseFloat(em[1]);
      if (entry <= 0 || entry >= 5000) continue;
      // Build option chain key
      const t = (post.content||'').toUpperCase();
      const im = t.match(/\b(NIFTY|BANKNIFTY|SENSEX|MIDCAP)\b/); if (!im) continue;
      const am = t.slice(t.indexOf(im[1]) + im[1].length).match(/\b(\d{4,6})\b/); if (!am) continue;
      const tm = t.match(/\b(CE|PE)\b/); if (!tm) continue;
      const key = `${im[1]}-${am[1]}-${tm[1]}`;
      const cmp = _optionChain[key];
      if (!cmp) continue;
      const isSell = /\bsell(?:ing)?\b/i.test(post.content||'');
      // Per-postId session extremum — immune to the key-level refreshActiveContracts()
      // reset race (Finding-001). Mirrors _slMinPerPost (T2S-PROD-20260917-001).
      const _extreme = isSell ? _trigMinPerPost[post.id] : _trigMaxPerPost[post.id];
      const effectiveCmp = (_extreme !== undefined)
        ? (isSell ? Math.min(cmp, _extreme) : Math.max(cmp, _extreme))
        : cmp;
      const triggered = isSell ? (effectiveCmp <= entry) : (effectiveCmp >= entry);
      if (triggered) {
        _sbTrigAlertedToday.add(post.id);
        const ep = Math.round(cmp * 100) / 100;
        await sbFetch('posts', {
          method: 'POST',
          body: JSON.stringify({
            content: `✅ Buying triggered at ₹${entry}`,
            post_type: 'follow_up', audience: 'all',
            allow_sharing: false, is_deleted: false,
            parent_id: post.id, sent_at: new Date().toISOString()
          })
        });
        console.log(`[trigger-auto] ${key} triggered at ₹${ep} (entry ₹${entry})`);
      }
    }
  } catch(e) { console.error('[sb-trigger]', e.message); }
}

// 3:20 PM alert: unresolved positions where SL was not auto-triggered
async function checkResolveAlert() {
  const ist = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const mins = ist.getHours() * 60 + ist.getMinutes();
  if (mins < 15 * 60 + 20 || mins > 15 * 60 + 30) return;
  const todayStr = ist.toDateString();
  if (_resolveAlertSentDate === todayStr) return;
  _resolveAlertSentDate = todayStr;
  try {
    const since = new Date(ist); since.setHours(0, 0, 0, 0);
    const posts = await sbFetch(
      `posts?post_type=eq.trade_alert&is_deleted=eq.false&parent_id=is.null&sent_at=gte.${encodeURIComponent(since.toISOString())}&select=id,content`,
      { method: 'GET' }
    );
    if (!posts.length) return;
    const reps = await sbFetch(
      `posts?is_deleted=eq.false&parent_id=in.(${posts.map(p => `"${p.id}"`).join(',')})&order=sent_at.desc&select=id,parent_id,content`,
      { method: 'GET' }
    );
    const rMap = {};
    reps.forEach(r => { (rMap[r.parent_id] = rMap[r.parent_id] || []).push(r); });
    const unresolved = [];
    for (const post of posts) {
      const pr = rMap[post.id] || [];
      if (sbTradeFullyExited(pr)) continue;
      let cum = 0;
      for (const r of [...pr].reverse()) { const pm = (r.content || '').match(/exit(?:ed|ing)?\s+(?:(?:another|remaining)\s+)?(\d+)\s*%/i); if (pm) cum += parseInt(pm[1]); }
      let sl = null;
      for (const r of pr) { const v = extractOptSL(r.content || ''); if (v) { sl = v; break; } }
      const t = (post.content || '').toUpperCase();
      const im = t.match(/\b(NIFTY|BANKNIFTY|SENSEX|MIDCAP)\b/);
      const am = im ? t.slice(t.indexOf(im[1]) + im[1].length).match(/\b(\d{4,6})\b/) : null;
      const tm = t.match(/\b(CE|PE)\b/);
      const key = (im && am && tm) ? `${im[1]}-${am[1]}-${tm[1]}` : null;
      const cmp = key ? (_optionChain[key] || null) : null;
      unresolved.push({ label: key || 'Trade', cum, sl, cmp });
    }
    if (!unresolved.length) return;
    let msg = `⏰ <b>3:20 PM — Unresolved Positions</b>\n\n`;
    for (const u of unresolved) {
      msg += `• <b>${u.label}</b>`;
      if (u.cum > 0) msg += ` — ${u.cum}% exited, ${100 - u.cum}% remaining`;
      else msg += ` — full position open`;
      if (u.sl) msg += ` | SL ₹${u.sl}`;
      if (u.cmp) msg += ` | CMP ₹${u.cmp}`;
      msg += '\n';
    }
    msg += `\n❓ SL not hit yet. Did you exit? Please update the PWA.`;
    await tgSend(msg);
  } catch(e) { console.error('[resolve-alert]', e.message); }
}

// Daily morning health check — runs at 9:30 AM IST on weekdays (VM-side, no Mac needed)
async function checkMorning() {
  const ist = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const day = ist.getDay();
  if (day === 0 || day === 6) return; // skip weekends
  const mins = ist.getHours() * 60 + ist.getMinutes();
  if (mins < 8 * 60 + 30 || mins > 8 * 60 + 45) return; // fire any time in 8:30–8:45 AM window (survives VM restart)
  const todayStr = ist.toDateString();
  if (_morningCheckDone === todayStr) return;
  _morningCheckDone = todayStr;

  const dateStr = ist.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', weekday: 'short' });

  // ── MESSAGE 1: System health ─────────────────────────────────────────────
  const kotakOk   = isSessionValid();
  const ltpCount  = Object.keys(_optionChain).length;
  const scraperOn = !!marketScraperInterval;
  const remMins   = session.lastLogin ? Math.round((SESSION_MAX_AGE_MS - (Date.now() - session.lastLogin)) / 60000) : null;

  const kotakLine  = kotakOk
    ? `✅ Kotak: Connected (${remMins}m remaining)`
    : `❌ Kotak: Not logged in — enter TOTP now`;
  const ltpLine    = ltpCount > 0
    ? `✅ CMP tracking: ${ltpCount} contract${ltpCount > 1 ? 's' : ''} live`
    : `⚠️ CMP tracking: No LTPs yet${kotakOk ? ' (populates after first trade)' : ''}`;
  const scraperLine = scraperOn ? `✅ Scraper: Running` : `❌ Scraper: Not running${kotakOk ? ' — will auto-start at 9:15' : ''}`;
  const allOk = kotakOk && scraperOn;

  await tgSend(
    `🌅 <b>Morning Check — ${dateStr}</b>\n\n${kotakLine}\n${ltpLine}\n${scraperLine}\n\n` +
    (allOk ? `All systems ready 👍` : `⚠️ Open Admin PWA → Setup → Enter TOTP`)
  );

  // ── MESSAGE 2: Open positions performance ────────────────────────────────
  try {
    const since = new Date(ist); since.setDate(since.getDate() - 30); // last 30 days
    const posts = await sbFetch(
      `posts?post_type=eq.trade_alert&is_deleted=eq.false&parent_id=is.null&sent_at=gte.${encodeURIComponent(since.toISOString())}&select=id,content,sent_at&order=sent_at.desc`,
      { method: 'GET' }
    );
    if (!posts.length) { await tgSend(`📊 <b>Open Positions</b>\n\nNo trade alerts in the last 30 days.`); return; }

    const reps = await sbFetch(
      `posts?is_deleted=eq.false&parent_id=in.(${posts.map(p => `"${p.id}"`).join(',')})&order=sent_at.asc&select=id,parent_id,content`,
      { method: 'GET' }
    );
    const rMap = {};
    reps.forEach(r => { (rMap[r.parent_id] = rMap[r.parent_id] || []).push(r); });

    const openLines = [], closedLines = [];
    for (const post of posts) {
      const t = (post.content || '').toUpperCase();
      const im = t.match(/\b(NIFTY|BANKNIFTY|SENSEX|MIDCAP)\b/);
      const sm = t.match(/\b(\d{4,6})\b/);
      const om = t.match(/\b(CE|PE)\b/);
      const em = (post.content || '').match(/(?:entry|buy(?:ing)?|at)\s*[₹@]?\s*(\d+(?:\.\d+)?)/i);
      const label = (im ? im[1] : '?') + (sm ? ' ' + sm[1] : '') + (om ? ' ' + om[1] : '');
      const entry = em ? parseFloat(em[1]) : null;
      const replies = rMap[post.id] || [];
      const exited  = sbTradeFullyExited(replies);
      let cum = 0;
      for (const r of replies) { const pm = (r.content || '').match(/exit(?:ed|ing)?\s+(?:(?:another|remaining)\s+)?(\d+)\s*%/i); if (pm) cum += parseInt(pm[1]); }
      const key = (im && sm && om) ? `${im[1]}-${sm[1]}-${om[1]}` : null;
      const cmp = key ? (_optionChain[key] || null) : null;
      const lot  = im ? ((_kotakLotSizes && _kotakLotSizes[im[1]]) || LOT_SIZES[im[1]] || 65) : 65;
      const postDate = new Date(post.sent_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });

      if (exited || cum >= 100) {
        closedLines.push(`• <b>${label}</b> — Closed (${postDate})`);
      } else {
        let line = `• <b>${label}</b> @₹${entry || '?'}`;
        if (cum > 0) line += ` — ${cum}% exited`;
        if (cmp && entry) {
          const pts = om && om[1] === 'PE' ? entry - cmp : cmp - entry;
          const pnl = Math.round(pts * lot * (1 - cum / 100));
          line += ` | CMP ₹${cmp} | P&L ${pts >= 0 ? '+' : ''}${pts.toFixed(0)}pts (${pnl >= 0 ? '+' : ''}₹${Math.abs(pnl)})`;
        }
        openLines.push(line);
      }
    }

    let msg = `📊 <b>Open Positions — ${dateStr}</b>\n\n`;
    if (openLines.length) {
      msg += openLines.join('\n');
    } else {
      msg += `No open positions going into today.`;
    }
    if (closedLines.length) {
      msg += `\n\n<i>Recently closed:</i>\n` + closedLines.slice(0, 3).join('\n');
    }
    await tgSend(msg);
  } catch(e) { console.error('[morning-perf]', e.message); }
}

// Periodic check every 30s: SL monitor + market scraper auto-start/stop
setInterval(() => {
  if (isMarketHours()) {
    checkSLs().catch(e => tgAlert(`⚠️ SL poll: ${e.message}`));
    checkSupabaseSLs().catch(e => console.error('[sb-sl]', e.message));
    checkSupabaseTriggers().catch(e => console.error('[sb-trigger]', e.message));
    if (!marketScraperInterval) {
      const _todayIST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })).toDateString();
      const _isFirstStartToday = _scraperRanTodayIST !== _todayIST;
      startMarketScraper();
      if (_isFirstStartToday) {
        // Normal daily 9:15 auto-start — calm confirmation, not an alarm
        tgAlert('📊 <b>Market scraper started</b> (9:15 IST)\nFetching NIFTY / SENSEX / BANKNIFTY every 15s\nAuto-stops at 3:55 PM IST').catch(()=>{});
      } else if (!_scraperStopAlerted) {
        // Was already running today and died mid-session — this is a real problem
        _scraperStopAlerted = true;
        tgAlert('⚠️ Market scraper stopped unexpectedly during market hours — auto-restarted.').catch(()=>{});
      }
    }
    if (session.token && session.baseUrl && !_kotakLtpInterval) {
      startKotakLtpInterval();
      console.warn('[ltp] RC-7: _kotakLtpInterval was null during market hours — restarted');
    }
  } else {
    _scraperStopAlerted = false; // reset so alert fires again next session if needed
  }
  checkResolveAlert().catch(e => console.error('[resolve-alert]', e.message));
  checkMorning().catch(e => console.error('[morning-check]', e.message));
}, 30_000);

// ── TUESDAY EXPIRY-DAY SCRIP MASTER REFRESH ──────────────────────────────────
// NIFTY expires every Tuesday. If a new trade is posted before the morning TOTP
// login, the scrip master cached from yesterday won't have the new weekly contract.
// This scheduler fires every Tuesday at 9:10 AM IST to pre-emptively refresh so
// fresh tokens are always available when trading begins.
function scheduleExpiryDayRefresh() {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const day  = now.getDay(); // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
  const h    = now.getHours();
  const m    = now.getMinutes();

  // Days until next Tuesday (day 2)
  let daysUntil = (2 - day + 7) % 7;
  // If today IS Tuesday and we haven't yet hit 9:10 AM → fire today; else next Tuesday (7 days)
  if (day === 2 && (h > 9 || (h === 9 && m >= 10))) daysUntil = 7;

  const target = new Date(now);
  target.setDate(target.getDate() + daysUntil);
  target.setHours(9, 10, 0, 0); // 9:10 AM IST

  const msUntil = target.getTime() - now.getTime();
  console.log(`[scrip] Next expiry-day refresh scheduled in ${Math.round(msUntil / 60000)} min (Tue 9:10 AM IST)`);

  setTimeout(async () => {
    console.log('[scrip] Tuesday expiry-day refresh — downloading fresh scrip master');
    _scripMasterTs = 0;          // force bypass of 22h cache
    _scripMasterAttemptTs = 0;   // reset retry rate-limit
    await downloadScripMaster().catch(e => console.error('[scrip] Tuesday refresh error:', e.message));
    scheduleExpiryDayRefresh();  // reschedule for next Tuesday
  }, msUntil);
}
scheduleExpiryDayRefresh();

// ── FREE ACCESS INACTIVITY MONITOR ───────────────────────────────────────────
const _warnedInactivity24h = new Set();
const _warnedInactivity4h  = new Set();

async function checkFreeAccessInactivity() {
  try {
    const members = await sbFetch('members?free_access=eq.true&free_access_blocked=eq.false&select=id,mobile,last_seen', { method: 'GET' });
    if (!members || !members.length) return;
    const now = Date.now();
    for (const m of members) {
      if (!m.last_seen) continue;
      const hoursInactive = (now - new Date(m.last_seen).getTime()) / 3_600_000;
      if (hoursInactive >= 72) {
        await sbFetch(`members?id=eq.${m.id}`, { method: 'PATCH', body: JSON.stringify({ free_access: false }) });
        await sbFetch(`access_requests?member_id=eq.${m.id}&status=eq.approved`, { method: 'PATCH', body: JSON.stringify({ status: 'blocked', block_reason: 'inactivity', reviewed_at: new Date().toISOString() }) });
        _warnedInactivity24h.delete(m.id);
        _warnedInactivity4h.delete(m.id);
        console.log(`[free-access] Inactivity auto-revoke: ${m.mobile} (${Math.round(hoursInactive)}h inactive)`);
      } else if (hoursInactive >= 68 && !_warnedInactivity4h.has(m.id)) {
        _warnedInactivity4h.add(m.id);
        sendPushToMember(m.id, { title: '⏰ Free Access Expiring Soon', body: 'You have ~4 hours left. Open Trade2Spend now to stay active and keep your access.', url: 'https://app.trade2spend.com/#updates' }).catch(() => {});
      } else if (hoursInactive >= 48 && !_warnedInactivity24h.has(m.id)) {
        _warnedInactivity24h.add(m.id);
        sendPushToMember(m.id, { title: '⚠️ Free Access Warning', body: "You haven't opened Trade2Spend in 2 days. Open now to keep your free access.", url: 'https://app.trade2spend.com/#updates' }).catch(() => {});
      }
    }
  } catch (e) { console.error('[free-access] Inactivity check error:', e.message); }
}
// RETIRED (Full-Scope candidate, 2026-12-02 — owner-approved full replacement, confirmed
// explicitly this date): this 72h/last_seen-based mechanism is superseded by the Production
// Activity sweep below (market-day-based, matches UAT's already-accepted design). The
// function itself is kept defined, unscheduled, for a trivial one-line rollback (re-add the
// setInterval below) if ever needed — nothing else in this file calls it.
// setInterval(checkFreeAccessInactivity, 30 * 60 * 1000);

// ── PRODUCTION ACTIVITY NIGHTLY (Full-Scope candidate, 2026-12-02) — mirrors the UAT
// nightly job exactly, on Production's own DB via _prodActivity.
let _prodActivityNightlyDay = '';
setInterval(() => {
  const ist = new Date(Date.now() + 5.5 * 3600000);
  const day = ist.toISOString().slice(0, 10);
  if (ist.getUTCHours() !== 4 || ist.getUTCMinutes() < 30 || _prodActivityNightlyDay === day) return;
  _prodActivityNightlyDay = day;
  _prodActivity.nightly().then(r => console.log('[prod-activity] nightly', JSON.stringify(r))).catch(e => console.error('[prod-activity] nightly', e.message));
}, 5 * 60 * 1000);

// ── PRODUCTION INACTIVITY CHECK (Full-Scope candidate, 2026-12-02) — mirrors the UAT
// inactivity sweep exactly, on Production's own DB via _prodActivity. This REPLACES
// checkFreeAccessInactivity above as the sole inactivity-removal mechanism for Production.
// HELD, checkpoint release1_sweep_hold (2026-12-04): Codex's review of the Release 1
// deployment plan found this setInterval was still live and unconditional, contradicting
// the plan's assumption that it was already dormant. Verified directly: activity_clock_start
// only sets member_activity_state.clock_start_at ONCE per member (first login after
// approval, never reset by later logins — "login itself is never counted as activity," per
// savePass's own comment), and last_activity_at only ever advances via a genuine engagement
// event through /prod-track-event — which no client code calls yet (Release 2's own,
// not-yet-built member-facing instrumentation). Left live, this sweep would remove every
// free member exactly inactivity_remove_days after their first login regardless of real
// ongoing use. Held OFF for Release 1, same "keep the function, drop only the schedule"
// pattern as checkFreeAccessInactivity's own retirement above. Trivial one-line rollback:
// delete the /* and */ below once Release 2's engagement tracking is live, or if Tushar
// decides otherwise.
/*
let _prodSweepAt = 0, _prodSweepBusy = false;
setInterval(async () => {
  if (_prodSweepBusy) return;
  _prodSweepBusy = true;
  try {
    const mins = await _prodActivity.checkMinutes();
    if (Date.now() - _prodSweepAt >= mins * 60000) {
      _prodSweepAt = Date.now();
      const r = await _prodActivity.sweep();
      if (r && (r.removed || r.clocks_cleared || r.paused)) console.log('[prod-activity] inactivity check', JSON.stringify(r));
    }
  } catch (e) { console.error('[prod-activity] inactivity check', e.message); }
  try { const h = await _prodActivity.holidayTick(); if (h) console.log('[prod-activity] holidays', JSON.stringify(h)); }
  catch (e) { console.error('[prod-activity] holidays', e.message); }
  finally { _prodSweepBusy = false; }
}, 60 * 1000);
*/

// ── UAT ACTIVITY NIGHTLY (checkpoint activity_stage2) — UAT private key only, UAT DB only.
// Rolls finished days into summaries and deletes old details (periods are DB settings).
let _uatActivityNightlyDay = '';
setInterval(() => {
  if (!_uatActivity) return;
  const ist = new Date(Date.now() + 5.5 * 3600000);
  const day = ist.toISOString().slice(0, 10);
  if (ist.getUTCHours() !== 4 || ist.getUTCMinutes() < 30 || _uatActivityNightlyDay === day) return;
  _uatActivityNightlyDay = day;
  _uatActivity.nightly().then(r => console.log('[uat-activity] nightly', JSON.stringify(r))).catch(e => console.error('[uat-activity] nightly', e.message));
}, 5 * 60 * 1000);

// ── UAT INACTIVITY CHECK (checkpoint activity_stage3) — UAT private key only, UAT DB only.
// Every inactivity_check_minutes (DB setting, default 15): one DB call removes approved free
// members with no real action for inactivity_remove_days FULL market days (weekends + NSE holidays
// skipped). Also: once-a-day NSE holiday list check (December for next year). The DB function re-checks everything
// and is safe to run twice; a missed run (restart) just runs at the next tick.
let _uatSweepAt = 0, _uatSweepBusy = false;
setInterval(async () => {
  if (!_uatActivity || _uatSweepBusy) return;
  _uatSweepBusy = true;
  try {
    const mins = await _uatActivity.checkMinutes();
    if (Date.now() - _uatSweepAt >= mins * 60000) {
      _uatSweepAt = Date.now();
      const r = await _uatActivity.sweep();
      if (r && (r.removed || r.clocks_cleared || r.paused)) console.log('[uat-activity] inactivity check', JSON.stringify(r));
    }
  } catch (e) { console.error('[uat-activity] inactivity check', e.message); }
  try { const h = await _uatActivity.holidayTick(); if (h) console.log('[uat-activity] holidays', JSON.stringify(h)); }
  catch (e) { console.error('[uat-activity] holidays', e.message); }
  finally { _uatSweepBusy = false; }
}, 60 * 1000);

// ── ANALYTICS ARCHIVAL (daily 4 AM IST) ──────────────────────────────────────
async function archiveOldAnalytics() {
  try {
    const countRes = await fetch(`${SB_URL}/rest/v1/analytics_events?select=count`, {
      headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, Prefer: 'count=exact' }
    });
    const totalRows = parseInt(countRes.headers.get('content-range')?.split('/')[1] || '0');
    if (totalRows > 100000) {
      const cutoff = new Date(Date.now() - 7 * 24 * 3_600_000).toISOString();
      await sbFetch(`analytics_events?created_at=lt.${cutoff}`, { method: 'DELETE', headers: { 'Prefer': 'return=minimal' } });
      console.log(`[analytics] Archived events older than 7 days (was ${totalRows} rows)`);
    }
  } catch (e) { console.error('[analytics] Archive error:', e.message); }
}
function scheduleAnalyticsArchival() {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const target = new Date(now);
  if (now.getHours() >= 4) target.setDate(target.getDate() + 1);
  target.setHours(4, 0, 0, 0);
  setTimeout(() => { archiveOldAnalytics().catch(() => {}); setInterval(archiveOldAnalytics, 24 * 60 * 60 * 1000); }, target.getTime() - now.getTime());
}
scheduleAnalyticsArchival();

// ── UAT STALE PIN-LOCK CLEANUP (checkpoint pin_hash_consolidated, 2026-10-18) ─
// Daily, 4:30 AM IST. Deletes `sessions` rows for devices that got locked while
// trying (and failing) to guess a PIN but never once logged in successfully
// (is_active stays false for such rows for their whole life — see /uat-verify-pin
// above), once their lock is more than 15 days old. The real audit trail
// (audit_log: login_fail / account_locked / device_locked) is never touched and
// has no expiry — only this bookkeeping row is pruned. A row that ever logs in
// successfully flips is_active:true first and can never match this condition
// (Tushar's decision, 2026-10-18: 15 days, audit_log kept permanently).
async function cleanupStalePinLocks() {
  try {
    const cutoff = new Date(Date.now() - 15 * 24 * 3_600_000).toISOString();
    await sbFetchUat(`sessions?is_active=eq.false&locked_until=lt.${encodeURIComponent(cutoff)}`, { method: 'DELETE', headers: { 'Prefer': 'return=minimal' } });
  } catch (e) { console.error('[uat-pin-cleanup] error:', e.message); }
}
function scheduleStalePinLockCleanup() {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const target = new Date(now);
  if (now.getHours() >= 4 && now.getMinutes() >= 30) target.setDate(target.getDate() + 1);
  target.setHours(4, 30, 0, 0);
  setTimeout(() => { cleanupStalePinLocks().catch(() => {}); setInterval(cleanupStalePinLocks, 24 * 60 * 60 * 1000); }, target.getTime() - now.getTime());
}
scheduleStalePinLockCleanup();

tgAlert(`🟢 <b>Trade2Spend Bot v5.0 started</b>\nServer: api.trade2spend.com\nLoaded: ${Object.keys(state.trades).length} trades`).catch(() => {});
