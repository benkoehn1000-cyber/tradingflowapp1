## Startup
- Keep browser/app presentation in AppPlatformGate: ordinary browsers see app information, Despia renders app screens, and legal/share/OAuth return URLs stay public; user-agent checks never replace account authentication or server subscription authorization.
- Never paint a splash screen, loading animation or placeholder while access is being verified: the layout renders nothing until the account-scoped decision is known, and that decision is read synchronously from the device cache (keyed by the account in the persisted session) so ordinary launches decide instantly. Never flash a paywall or render protected content while access is unknown. Resume the last page on ordinary launches.
- Retain the bounded OAuth session grace period only for callback URLs, not ordinary signed-out launches, so sign-in remains reliable without an artificial startup delay.

## Purchases
- Subscription fields and chat membership privileges are server-managed and enforced by database triggers; browser caches only guide presentation, never authorize sensitive server work.
- Outbound push requests must use the browser push service allowlist and reject redirects to prevent user-controlled destinations reaching internal services.
- Route Apple purchases through the detected native wrapper: Despia uses documented despia-native direct-product schemes with externally configured product IDs; Capacitor uses its RevenueCat SDK and current Offering packages. Never use a web SDK for native billing, because the bridges are incompatible.
- Load despia-native dynamically only in client purchase flows; treat callbacks as signals and bound missing callbacks without unlocking, because Despia has no documented direct-purchase cancellation or price-fetch API.
- Keep RevenueCat configuration external, and grant subscription access only after server verification of the configured entitlement; verify latest subscriber state for webhooks to tolerate delayed or reordered events.
- Keep required subscription gating and its pending/content/paywall decision in the shared access module; show the unchanged paywall only after unpaid access is confirmed, preventing reload bypasses and purchase-screen flashes.

## Checklist presentation
- Imported checklist streak baselines live in account profile metadata and affect only the header; preserve completion and lost-streak history, and expire the baseline after a missed weekday.

## Community security
- Trade share URLs use separate random tokens created atomically by an owner-authenticated RPC only on explicit sharing; public reads use a narrow token RPC without admin credentials so unshared trades and private memos stay private.
- Redeem private invitations only through the authenticated database function, which locks the invitation and checks bans, expiry, usage limits and server-managed subscription status; clients must never authorize private membership or increment invitation usage.