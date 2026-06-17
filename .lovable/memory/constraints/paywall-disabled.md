---
name: Paywall temporarily disabled
description: HardPaywall and PaywallModal/ProTeaserModal are gated behind PAYWALL_ENABLED=false in src/routes/_authenticated.tsx. Re-enable by flipping the flag.
type: constraint
---
Paywall UI is OFF for now per user request.

To re-enable:
- src/routes/_authenticated.tsx → set `const PAYWALL_ENABLED = true;`
- This restores: HardPaywall gate (forces subscription), <PaywallModal />, <ProTeaserModal />.

Do NOT delete HardPaywall.tsx, PaywallModal.tsx, ProTeaserModal.tsx, UpgradeBanner.tsx or subscription.functions.ts — they must remain intact for quick re-enable.
