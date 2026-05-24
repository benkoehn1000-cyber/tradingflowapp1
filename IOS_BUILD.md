# Building the iOS app (Capacitor)

The web app is fully optimized for iPhone & iPad in Safari (PWA-installable, safe-area aware, haptics, gestures, Apple HIG styling). For a real **App Store** build with native Push Notifications, Face ID / Touch ID and Keychain, wrap it with Capacitor.

## Prerequisites
- macOS with **Xcode 15+**
- An **Apple Developer account** (paid, $99/yr) for App Store submission
- CocoaPods (`sudo gem install cocoapods`)

## One-time setup
```bash
# 1. Install native plugins
bun add @capacitor/core @capacitor/cli @capacitor/ios \
        @capacitor/haptics @capacitor/status-bar \
        @capacitor/push-notifications @capacitor/preferences \
        @capacitor-community/biometric-auth

# 2. Build the web app
bun run build

# 3. Add the iOS platform (creates ./ios folder)
npx cap add ios

# 4. Sync web build → native project
npx cap sync ios

# 5. Open Xcode
npx cap open ios
```

In Xcode:
- Set your **Team** under *Signing & Capabilities*
- Add capabilities: **Push Notifications**, **Sign in with Apple**, **Face ID** (in `Info.plist` → `NSFaceIDUsageDescription`)
- Set the App icon set from `public/apple-touch-icon.png`

## After every code change
```bash
bun run build && npx cap sync ios
```

## Submit to App Store
- In Xcode: *Product → Archive → Distribute App → App Store Connect*
- Then complete the listing on https://appstoreconnect.apple.com

## Face ID / Touch ID
Use the `@capacitor-community/biometric-auth` plugin — the same `useHaptics()` pattern: detect `window.Capacitor.isNativePlatform()` and gracefully fall back to **WebAuthn / Passkeys** in pure Safari.

## Push Notifications
Requires an APNs key in your Apple Developer account. Wire `@capacitor/push-notifications` after login to register the device token with your backend.
