import { AZTObfuscator } from "./engine/index.js";

const DEFAULT_MAX_BYTES = 500 * 1024;

function corsHeaders(origin, allowedOrigin) {
  const permitted = allowedOrigin === "*" ? "*" : allowedOrigin;
  return {
    "Access-Control-Allow-Origin": permitted,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function json(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...cors,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function authorized(request, env) {
  // If API_TOKEN is not configured, the endpoint is public.
  if (!env.API_TOKEN) return true;
  const header = request.headers.get("Authorization") || "";
  return header === `Bearer ${env.API_TOKEN}`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const allowedOrigin = env.ALLOWED_ORIGIN || "*";
    const cors = corsHeaders(request.headers.get("Origin"), allowedOrigin);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    if (url.pathname === "/" && request.method === "GET") {
      return json({
        name: "Encrypt X API",
        status: "online",
        version: "1.0.0",
        endpoints: {
          status: "GET /",
          obfuscate: "POST /obfuscate"
        }
      }, 200, cors);
    }

    if (url.pathname !== "/obfuscate") {
      return json({ success: false, error: "Endpoint not found." }, 404, cors);
    }

    if (request.method !== "POST") {
      return json({ success: false, error: "Method not allowed. Use POST." }, 405, cors);
    }

    if (!authorized(request, env)) {
      return json({ success: false, error: "Unauthorized. Check your API token." }, 401, cors);
    }

    const contentLength = Number(request.headers.get("Content-Length") || 0);
    const maxBytes = Number(env.MAX_SCRIPT_BYTES || DEFAULT_MAX_BYTES);
    if (contentLength > maxBytes) {
      return json({ success: false, error: `Request exceeds the ${maxBytes}-byte limit.` }, 413, cors);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ success: false, error: "Request body must be valid JSON." }, 400, cors);
    }

    if (!body || typeof body.script !== "string" || !body.script.trim()) {
      return json({ success: false, error: 'Provide a non-empty "script" string.' }, 400, cors);
    }

    const byteLength = new TextEncoder().encode(body.script).byteLength;
    if (byteLength > maxBytes) {
      return json({ success: false, error: `Script exceeds the ${maxBytes}-byte limit.` }, 413, cors);
    }

    const options = {
      enableAntiTamper: body.options?.enableAntiTamper !== false,
      enableAntiHook: body.options?.enableAntiHook !== false,
      enableAntiDump: body.options?.enableAntiDump !== false,
      enableLazyConstants: body.options?.enableLazyConstants !== false,
      enableChecksum512: body.options?.enableChecksum512 !== false,
      enableAstRCRuntime: body.options?.enableAstRCRuntime !== false,
      minifyOutput: body.options?.minifyOutput !== false
    };

    try {
      const result = AZTObfuscator.obfuscate(body.script, options);
      return json({
        success: true,
        code: result.code,
        elapsedMs: Number(result.elapsedMs.toFixed(2)),
        stats: result.stats
      }, 200, cors);
    } catch (error) {
      // Avoid returning internal stack traces or source details to API clients.
      return json({
        success: false,
        error: "Obfuscation failed. Check that the input is valid Luau.",
        detail: env.DEBUG_ERRORS === "true" ? String(error?.message || error) : undefined
      }, 422, cors);
    }
  }
};
