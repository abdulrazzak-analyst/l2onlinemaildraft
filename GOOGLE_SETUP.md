# Gmail sign-in setup

The mail screen uses Google Identity Services in the browser and sends mail through the Gmail API. It needs a **Web OAuth Client ID**. It does not need an API key or a client secret in the website.

## 1. Create a Google Cloud project

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Create a project or select one you own.
3. In **APIs & Services → Library**, find **Gmail API** and enable it.

## 2. Configure the OAuth consent screen

1. Open **Google Auth Platform → Branding** and set the app name to **L2 Online Mail Draft Creator**. Add a support email and developer contact email.
2. Set the audience to **External** if people outside your organization need to connect.
3. Add the app home page https://abdulrazzak-analyst.github.io/l2onlinemaildraft/ and privacy policy https://abdulrazzak-analyst.github.io/l2onlinemaildraft/privacy.html.
4. In **Data Access**, add openid, email, and https://www.googleapis.com/auth/gmail.send.
5. While testing, leave the app in **Testing** and add your Google account under **Test users**. Only listed test users can connect in this mode.

The gmail.send scope is sensitive. For access by any Gmail user, Google requires the app to be published for external users and may require sensitive-scope verification. Google also requires verified ownership of domains used by a production app. Because GitHub Pages uses the shared github.io domain, Google may require a custom domain you control for production verification.

## 3. Create the Web OAuth Client ID

1. Open **Google Auth Platform → Clients** (or **APIs & Services → Credentials**) and choose **Create client**.
2. Select **Web application**.
3. Under **Authorized JavaScript origins**, add exactly:

   https://abdulrazzak-analyst.github.io

   For local testing, add http://localhost and the specific local port you use, such as http://localhost:5500.
4. This site uses Google's popup token flow, so it does not need an OAuth redirect URL.
5. Copy the **Client ID** ending in .apps.googleusercontent.com.

## 4. Add the Client ID to the website

In index.html, find this line:

    const GOOGLE_CLIENT_ID="PASTE_YOUR_WEB_CLIENT_ID_HERE";

Replace only the placeholder with your Web Client ID, for example:

    const GOOGLE_CLIENT_ID="123456789-example.apps.googleusercontent.com";

Commit the change to the main branch and wait for GitHub Pages to redeploy. The Client ID is designed to appear in browser code. **Never add the OAuth client secret or a private API key to this file or any front-end code.** This implementation does not require an API key.

## 5. Try it and publish

1. Visit the site and open **Mail**.
2. Click **Sign in with Gmail** using an account you added as a test user.
3. Generate a draft, click **Share on Mail**, enter a recipient, review the message, and click **Send**.
4. When ready for public access, switch the consent screen to production and complete any Google verification requested for the gmail.send scope and app domain.

Google setup references: [Create a web client ID](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid), [Gmail send method](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/send), and [Gmail API scopes](https://developers.google.com/workspace/gmail/api/auth/scopes).
