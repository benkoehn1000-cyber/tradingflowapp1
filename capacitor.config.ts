import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Capacitor config for wrapping the Lovable web app as a native iOS app.
 *
 * Local build steps (must be run on macOS with Xcode installed):
 *
 *   bun add @capacitor/core @capacitor/cli @capacitor/ios @capacitor/haptics \
 *           @capacitor/status-bar @capacitor/push-notifications @capacitor/preferences
 *   bun run build
 *   npx cap add ios
 *   npx cap sync ios
 *   npx cap open ios
 *
 * Then archive & upload via Xcode → App Store Connect.
 *
 * For live-reload during dev against the Lovable preview, uncomment `server.url`
 * below and point it at your preview URL.
 */
const config: CapacitorConfig = {
  appId: "app.lovable.tradejourney",
  appName: "TradeJourney",
  webDir: ".output/public",
  ios: {
    contentInset: "always",
    backgroundColor: "#0a0a0f",
    limitsNavigationsToAppBoundDomains: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 600,
      backgroundColor: "#0a0a0f",
      showSpinner: false,
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#0a0a0f",
      overlaysWebView: true,
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
  },
  // server: {
  //   url: "https://id-preview--e879e232-513e-4302-beaf-232875a9b404.lovable.app",
  //   cleartext: false,
  // },
};

export default config;
