## Startup
- Show authenticated page content as soon as the persisted session is hydrated; resolve profile/onboarding and disabled-paywall subscription checks in the background to avoid blank launches.
- Retain the bounded OAuth session grace period only for callback URLs, not ordinary signed-out launches, so sign-in remains reliable without an artificial startup delay.

## Purchases
- Route Apple purchases through the detected native wrapper: Despia uses documented despia-native direct-product schemes with externally configured product IDs; Capacitor uses its RevenueCat SDK and current Offering packages. Never use a web SDK for native billing, because the bridges are incompatible.
- Load despia-native dynamically only in client purchase flows; treat callbacks as signals and bound missing callbacks without unlocking, because Despia has no documented direct-purchase cancellation or price-fetch API.
- Keep RevenueCat configuration external, and grant subscription access only after server verification of the configured entitlement; verify latest subscriber state for webhooks to tolerate delayed or reordered events.
- Keep required subscription gating in the shared access module and render the existing paywall while verification is pending; this prevents reload bypasses without black loading screens.