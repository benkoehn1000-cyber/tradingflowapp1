# Trading Flow Apple subscription setup

## Supported flow
The installed TestFlight app is confirmed to use **Despia**. The web app now detects Despia iOS and uses its documented native RevenueCat bridge for the existing custom purchase buttons. Capacitor builds retain their separate RevenueCat SDK integration. Browser purchases remain unavailable. No web purchase SDK or replacement paywall was added.

## Required Despia steps
1. Open **Despia Editor → App → Settings → Integrations → RevenueCat** and enable RevenueCat.
2. Enter the **iOS Public SDK Key** from the same RevenueCat iOS app used by this project. The key saved in Lovable does not configure the SDK embedded in Despia. Never enter the RevenueCat secret key in Despia's public SDK key field.
3. Confirm the Despia bundle identifier matches the RevenueCat iOS app and the App Store subscriptions.
4. **Create a fresh Despia build and upload/install it through TestFlight.** Despia explicitly requires a rebuild to compile RevenueCat into the native binary. Website changes alone cannot add that native SDK.
5. Publish these website changes before testing a Despia app that loads the published website. Publishing has not been performed automatically.

Custom buttons use the externally configured actual monthly/yearly product identifiers with `revenuecat://purchase?external_id=…&product=…`. Despia's documented bridge cannot fetch current Offering packages or localized prices, so the existing price fallbacks remain; confirm they match App Store Connect prices. Apple shows the actual charge in its purchase sheet. Despia purchases do not use the Capacitor Offering-package API.

Restore opens Despia's RevenueCat Customer Center for the signed-in account and queries purchase history after restore/dismissal. Only the authenticated server's verification of that account grants access. A purchase callback alone, a native history payload, a timeout, or cancellation never grants access. Despia documents no direct-purchase error/cancellation callback, so an unconfirmed flow stops after 90 seconds with an explanation, rather than inventing a native outcome.

Official references: https://setup.despia.com/payments/revenuecat/introduction and https://setup.despia.com/payments/revenuecat/reference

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
   The user reports selecting the populated `default2` Offering as Current. This is used by the Capacitor path; Despia custom buttons purchase the configured product directly.
4. Ensure your iOS wrapper is Capacitor, includes `@revenuecat/purchases-capacitor`, and has synced the plugin into Xcode. The checked-in Capacitor config currently names a different app from the Apple-login bundle mentioned previously; confirm the production bundle ID before generating a native build. Apple login being available does not prove the purchase plugin is installed.
5. Publish the webhook before configuring it in RevenueCat: `https://tradingflow.store/api/public/hooks/revenuecat`. Set its Authorization header to the shared value and send a TEST event. No automatic publishing was performed.
6. Test on an iPhone using StoreKit sandbox/TestFlight: monthly purchase, yearly purchase, cancellation, restore, expiry and account switching. Confirm the app reads back premium access. Real payments have not been verified here.

## Access verification
The SDK identifies customers with the signed-in app user ID. Purchase and restore require an active configured entitlement and a server-side RevenueCat verification before reporting success. Webhooks reread current subscriber state rather than trusting event order or inventing expiry dates. The private API key never reaches the client. Subscription refreshes fail closed on all platforms if verification is unavailable. The existing paywall is shown while checks are pending; failed purchases, dismissed messages and reloads do not expose authenticated app content.
