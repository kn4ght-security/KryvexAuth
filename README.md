# Encrypt X API — Cloudflare Workers

This project wraps the supplied AZT Luau obfuscator source in a Cloudflare Worker API.

## Endpoints

- `GET /` — API status and endpoint list
- `POST /obfuscate` — obfuscate a Luau source string
- `OPTIONS` — CORS preflight

## Deploy

1. Install Node.js and npm.
2. In this project folder run:

   ```bash
   npm install
   npx wrangler login
   npx wrangler deploy
   ```

3. Wrangler prints your deployed `workers.dev` URL.

## Request

```http
POST https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev/obfuscate
Content-Type: application/json
```

```json
{
  "script": "print('Hello from Luau')",
  "options": {
    "enableAntiTamper": true,
    "enableAntiHook": true,
    "enableAntiDump": true
  }
}
```

## Response

```json
{
  "success": true,
  "code": "-- generated Luau output...",
  "elapsedMs": 12.34,
  "stats": {}
}
```

## Optional API token

For a private API, set a Worker secret:

```bash
npx wrangler secret put API_TOKEN
```

Then send:

```http
Authorization: Bearer YOUR_TOKEN
```

Do not put this token in public frontend JavaScript. A browser-visible token is not secret. If a public website needs protected access, add a server-side session/auth flow or keep the endpoint public with rate limiting and abuse controls.

## CORS

`ALLOWED_ORIGIN` is currently `*` for easy initial testing. Before production, change it in `wrangler.toml` to the exact origin of your website, for example:

```toml
ALLOWED_ORIGIN = "https://your-site.pages.dev"
```

## Important compatibility note

The supplied AZT project is Node.js-oriented. This Worker package includes the VM template in the bundle and replaces its `process.hrtime` timing call. It enables Cloudflare's `nodejs_compat` compatibility mode for the remaining Node APIs used by the engine. Run `npx wrangler dev` and test representative Luau scripts before publishing. If Cloudflare reports an unsupported Node API during bundling or execution, that engine dependency must be ported before the Worker can run reliably.

The API returns JSON with the generated output in `code`; update your frontend to read `data.code` rather than expecting the response body to be plain Lua text.
