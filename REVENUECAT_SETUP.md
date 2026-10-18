# Trading Flow Apple subscription setup

## Supported flow
This is a TanStack web app with an existing RevenueCat Capacitor integration. Apple subscriptions run only in an iOS Capacitor build with the purchases plugin installed. A plain browser or a different wrapper without the Capacitor bridge cannot run these purchases. No RevenueCat web SDK was added. The existing paywall layout is unchanged, and required subscription gating is enabled.

## Required configuration
Set these in Lovable's secure configuration form:
- `REVENUECAT_IOS_PUBLIC_KEY`: RevenueCat → Project settings → API keys → public Apple/iOS SDK key (`appl_…`). This is intentionally returned to the native SDK.
- `REVENUECAT_ENTITLEMENT_ID`: RevenueCat → Product catalog → Entitlements → copy your actual entitlement identifier. No default is assumed.
- `REVENUECAT_SECRET_API_KEY`: RevenueCat → Project settings → API keys → create a secret key that can read subscriber/customer information via the v1 API. Never put it in browser configuration.
- `REVENUECAT_MONTHLY_PRODUCT_ID` and `REVENUECAT_YEARLY_PRODUCT_ID`: copy actual App Store product identifiers. These label the verified subscription in the account; checkout uses the Offering packages, not these IDs.
- `REVENUECAT_WEBHOOK_SECRET`: shared authorization value, entered identically in Lovable and RevenueCat's webhook Authorization header.

## Apple and RevenueCat
1. In App Store Connect, use the actual iOS app's bundle ID and create your monthly and yearly auto-renewable subscriptions. Set your desired prices there; the native paywall loads localized Apple prices.
2. In RevenueCat, configure the corresponding iOS app and Apple credentials, import those two products and attach them to your actual premium entitlement.
3. Create or select an Offering, mark it Current, and attach the products to the standard Monthly and Annual package slots. No Offering name is hardcoded.
   Live configuration check on 2026-10-18: Current is `default`, which has no packages. `default2` contains `$rc_monthly` → `tf_pro_monthly` and `$rc_annual` → `tf_pro_yearly`. Mark `default2` Current in RevenueCat, or attach those packages to the current Offering; the app intentionally does not choose a different Offering behind your back.
4. Ensure your iOS wrapper is Capacitor, includes `@revenuecat/purchases-capacitor`, and has synced the plugin into Xcode. The checked-in Capacitor config currently names a different app from the Apple-login bundle mentioned previously; confirm the production bundle ID before generating a native build. Apple login being available does not prove the purchase plugin is installed.
5. Publish the webhook before configuring it in RevenueCat: `https://tradingflow.store/api/public/hooks/revenuecat`. Set its Authorization header to the shared value and send a TEST event. No automatic publishing was performed.
6. Test on an iPhone using StoreKit sandbox/TestFlight: monthly purchase, yearly purchase, cancellation, restore, expiry and account switching. Confirm the app reads back premium access. Real payments have not been verified here.

## Access verification
The SDK identifies customers with the signed-in app user ID. Purchase and restore require an active configured entitlement and a server-side RevenueCat verification before reporting success. Webhooks reread current subscriber state rather than trusting event order or inventing expiry dates. The private API key never reaches the client. Subscription refreshes fail closed on all platforms if verification is unavailable. The existing paywall is shown while checks are pending; failed purchases, dismissed messages and reloads do not expose authenticated app content.
