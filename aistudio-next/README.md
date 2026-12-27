# L2 Mail Draft Creator

Create and edit L2 customer replies in a browser or the Windows desktop app. The built-in English corrector uses a bundled dictionary, grammar rules and examples you save. It requires no API key or paid AI service. It cannot reliably rewrite every sentence. Review the result before sending.

## Use the website

The Mail screen creates one of four reply formats. Enter a customer query and contact details where requested, then create, edit and copy the draft. Add your own solution or a help link if needed. Query Corrector checks text and highlights changes. Use **Save example** after editing the correction to teach a recurring phrase. **Teach & Settings** manages examples and words, including export and import between devices. Saved examples remain in the current browser or app.

## Run locally

Install Node.js 22.12 or newer. In this folder run:

```powershell
npm ci
npm run dev
```

Open the address shown in the terminal. To run the production web build:

```powershell
npm run build
npm start
```

For Render, set the root directory to `aistudio-next`, build command to `npm ci && npm run build` and start command to `npm start`. No Gemini environment variables are required. The server uses the host's PORT variable.

## Windows app

Run `npm ci` followed by `npm run desktop:dev` to open the desktop app. Run `npm run desktop:build` on Windows to create an installer and portable executable in `release/`. The GitHub Actions **Windows app** workflow also builds these files and uploads them as an artifact. Open the workflow run in the repository's Actions tab and download the artifact. The builds are unsigned, so Windows may display a publisher warning.

## Optional local AI

For more flexible sentence rewriting and suggested steps, install [Ollama for Windows](https://docs.ollama.com/windows). In PowerShell run `ollama pull qwen2.5:3b` to download a model. This model needs about 1.9 GB of download space and additional memory to run. Smaller machines can choose another installed model. Open the Windows app, select **L2 → Teach & Settings**, choose **Check local AI**, select the installed model and enable **Use local AI**. The app connects to Ollama at 127.0.0.1:11434. No paid API key is needed. If it cannot connect, the app falls back to the built-in corrector. Review suggested steps against your Tally version.

The website uses the built-in corrector. Local AI integration is available in the Windows app. Saving examples teaches phrase substitutions and accepted words. It does not retrain a language model.

