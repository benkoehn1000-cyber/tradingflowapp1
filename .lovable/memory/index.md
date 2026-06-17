# Project Memory

## Core
Share-Trade cards in Journal and Chat must look identical: portrait 9:13, blurred chart bg, @username watermark, transparent app logo, App Store CTA strip (no QR code).
Paywall is currently DISABLED via PAYWALL_ENABLED flag in src/routes/_authenticated.tsx — do not remove HardPaywall/PaywallModal/ProTeaserModal files; user wants quick re-enable.
Apple sign-in is currently HIDDEN on the login page via APPLE_AUTH_ENABLED flag in src/routes/login.tsx — keep the button/handler code for quick re-enable.

## Memories
- [Share trade card styling](mem://design/share-trade-card) — Bybit-style portrait share card with blurred chart background, watermark username, transparent logo, and App Store CTA
- [Paywall disabled](mem://constraints/paywall-disabled) — How to re-enable HardPaywall and paywall modals
- [Apple sign-in hidden](mem://constraints/apple-auth-disabled) — How to re-enable Continue with Apple button
