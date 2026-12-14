# Website setup notes

The current version of **L2 Online Mail Draft Creator** works as a static website and does not connect to Gmail.

- No Google Client ID is needed.
- No Google API key or OAuth client secret is needed.
- The app does not sign in to Google, read inboxes, or send email.
- Draft creation and spelling/grammar correction run in the browser.
- Use **Copy email** to paste the finished draft into the mail app you choose.

To change the website, edit `index.html` and publish the update to the repository's `main` branch. GitHub Pages will publish the site automatically. The privacy details are in [privacy.html](privacy.html).
