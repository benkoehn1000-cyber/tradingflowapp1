---
name: Apple sign-in hidden
description: Continue with Apple button is hidden on login but code is preserved for quick re-enable
type: constraint
---
Apple sign-in is temporarily hidden from the login page.

To re-enable it:
1. Open `src/routes/login.tsx`
2. Change `const APPLE_AUTH_ENABLED = false;` to `const APPLE_AUTH_ENABLED = true;`

The Apple button, SVG, and handler (`handleApple`) remain in the file; only the render is gated by the flag.
