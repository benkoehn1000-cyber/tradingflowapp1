Plan:

1. Make notification setup happen earlier
- Add a small first-run notification prompt inside the signed-in app instead of hiding it only in Settings.
- When the user accepts, register the device for push and save all notification preferences as enabled by default: daily, weekly, goal reminders, and the existing local notification toggles.
- Respect browser rules: iOS still requires the Home Screen app, and the browser must show the native permission dialog from a user action.

2. Make Settings reflect “everything on” clearly
- Keep all notification toggles default-on.
- Add an “Enable all notifications” action that registers push and updates the backend subscription with all supported push types enabled.
- When a user turns a toggle back on, ensure the push subscription is recreated if missing.

3. Fix immediate goal-completed push
- Update the goal completion flow so the backend push is called right after the goal is marked completed, not after query refresh/state timing can interfere.
- Use the server function through the correct client call pattern and surface/log failures instead of silently swallowing them.
- Add a fallback local/service-worker notification after successful completion so the user sees feedback within seconds on the same device even if remote push delivery is delayed.

4. Verify backend push prerequisites
- Check the project secrets for the private VAPID key without exposing it.
- If the private key is missing, add clear in-app/server error handling and tell you exactly that push sending cannot work until the secret exists.

5. Confirm scheduled notifications
- Keep the midnight daily/weekly/goal reminder route intact.
- Verify it still uses enabled backend subscriptions and does not skip users who only have goal reminders enabled.