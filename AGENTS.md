## Startup
- Show authenticated page content as soon as the persisted session is hydrated; resolve profile/onboarding and disabled-paywall subscription checks in the background to avoid blank launches.
- Retain the bounded OAuth session grace period only for callback URLs, not ordinary signed-out launches, so sign-in remains reliable without an artificial startup delay.

## Purchases
- Use the native RevenueCat Capacitor SDK for Apple purchases; select the current Offering's monthly/annual packages rather than inventing product IDs.
- Keep RevenueCat configuration external, and grant subscription access only after server verification of the configured entitlement; verify latest subscriber state for webhooks to tolerate delayed or reordered events.
- Keep required subscription gating in the shared access module and render the existing paywall while verification is pending; this prevents reload bypasses without black loading screens.