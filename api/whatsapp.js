/**
 * Vercel Serverless Function & Vite Dev Handler: /api/whatsapp
 *
 * Keeps ITPL Connect X-API-Key strictly on the server.
 * Supports template sending, status lookup, template sync, conversations, and webhooks.
 */

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

function getQueryParam(req, key) {
  if (req.query && req.query[key] !== undefined) {
    const val = req.query[key];
    return Array.isArray(val) ? val[0] : String(val);
  }
  try {
    const urlObj = new URL(req.url || "/", "http://localhost");
    return urlObj.searchParams.get(key) || "";
  } catch {
    return "";
  }
}

async function readJsonBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === "string") {
      return req.body ? JSON.parse(req.body) : {};
    }
    return req.body;
  }

  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
    });
    req.on("end", () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

export function normalizeWhatsAppPhone(rawPhone) {
  let digits = String(rawPhone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  if (digits.length === 10) {
    digits = `91${digits}`;
  }
  if (digits.length < 10 || digits.length > 15) {
    return "";
  }
  return digits;
}

async function forwardToItpl(path, options = {}) {
  const baseUrl = (process.env.ITPL_WHATSAPP_BASE_URL || "https://app.itplconnect.com/api/v1").replace(/\/+$/, "");
  const apiKey = process.env.ITPL_WHATSAPP_API_KEY || "";

  if (!apiKey) {
    return {
      ok: false,
      status: 500,
      data: {
        success: false,
        message: "Server configuration error: Missing ITPL_WHATSAPP_API_KEY",
      },
    };
  }

  const upstreamRes = await fetch(`${baseUrl}${path}`, {
    method: options.method || "GET",
    headers: {
      "X-API-Key": apiKey,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });

  const text = await upstreamRes.text().catch(() => "");
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { success: upstreamRes.ok, raw: text };
  }

  return {
    ok: upstreamRes.ok,
    status: upstreamRes.status,
    data,
  };
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.statusCode = 200;
    return res.end();
  }

  try {
    if (req.method === "GET") {
      const action = getQueryParam(req, "action") || "verify";

      if (action === "verify") {
        const result = await forwardToItpl("/me");
        return sendJson(res, result.status, result.data);
      }

      if (action === "templates") {
        const status = getQueryParam(req, "status");
        const params = new URLSearchParams();
        if (status) params.set("status", status);
        const qs = params.toString() ? `?${params.toString()}` : "";
        const result = await forwardToItpl(`/templates${qs}`);
        return sendJson(res, result.status, result.data);
      }

      if (action === "status") {
        const messageId = getQueryParam(req, "messageId");
        if (!messageId) {
          return sendJson(res, 400, { success: false, message: "Missing messageId" });
        }
        const result = await forwardToItpl(`/messages/${encodeURIComponent(messageId)}`);
        return sendJson(res, result.status, result.data);
      }

      if (action === "conversations") {
        const limit = getQueryParam(req, "limit") || "50";
        const result = await forwardToItpl(`/conversations?limit=${encodeURIComponent(limit)}`);
        return sendJson(res, result.status, result.data);
      }

      if (action === "messages") {
        const conversationId = getQueryParam(req, "conversationId");
        if (!conversationId) {
          return sendJson(res, 400, { success: false, message: "Missing conversationId" });
        }
        const limit = getQueryParam(req, "limit") || "50";
        const result = await forwardToItpl(
          `/messages?conversation_id=${encodeURIComponent(conversationId)}&limit=${encodeURIComponent(limit)}`
        );
        return sendJson(res, result.status, result.data);
      }

      if (action === "webhooks") {
        const result = await forwardToItpl("/webhooks");
        return sendJson(res, result.status, result.data);
      }

      return sendJson(res, 400, { success: false, message: `Unsupported GET action: ${action}` });
    }

    if (req.method === "POST") {
      let body;
      try {
        body = await readJsonBody(req);
      } catch {
        return sendJson(res, 400, { success: false, message: "Invalid JSON request body" });
      }

      const action = String(body.action || "send_template");

      if (action === "send_template") {
        const phone = normalizeWhatsAppPhone(body.phone);
        if (!phone) {
          return sendJson(res, 400, {
            success: false,
            message: "Invalid or missing phone number (must be 10-15 digits with country code).",
          });
        }

        const templateName = String(body.templateName || body.template_name || "").trim();
        if (!templateName) {
          return sendJson(res, 400, { success: false, message: "Missing templateName" });
        }

        const language = String(body.language || "mr").trim();
        const rawVars = Array.isArray(body.variables) ? body.variables : [];
        const variables = rawVars.map((v) => {
          const str = v === null || v === undefined ? "" : String(v).trim();
          return str || "-";
        });

        const payload = {
          phone,
          template_name: templateName,
          language,
          variables,
        };

        if (Array.isArray(body.header_variables) && body.header_variables.length > 0) {
          payload.header_variables = body.header_variables.map((v) => String(v || "-"));
        }
        if (Array.isArray(body.button_variables) && body.button_variables.length > 0) {
          payload.button_variables = body.button_variables;
        }
        if (body.header_media && typeof body.header_media === "object") {
          payload.header_media = body.header_media;
        }

        const result = await forwardToItpl("/messages/template", {
          method: "POST",
          body: payload,
        });
        return sendJson(res, result.status, result.data);
      }

      if (action === "send_text") {
        const phone = normalizeWhatsAppPhone(body.phone);
        const message = String(body.message || "").trim();
        if (!phone || !message) {
          return sendJson(res, 400, {
            success: false,
            message: "Both valid phone and non-empty message are required.",
          });
        }

        const result = await forwardToItpl("/messages/send", {
          method: "POST",
          body: { phone, message },
        });
        return sendJson(res, result.status, result.data);
      }

      if (action === "register_webhook") {
        const url = String(body.url || "").trim();
        if (!url.startsWith("https://")) {
          return sendJson(res, 400, {
            success: false,
            message: "Webhook URL must be a public https:// URL.",
          });
        }
        const events = Array.isArray(body.events) && body.events.length > 0
          ? body.events
          : ["message.received", "message.status"];

        const result = await forwardToItpl("/webhooks", {
          method: "POST",
          body: { url, events },
        });
        return sendJson(res, result.status, result.data);
      }

      if (action === "delete_webhook") {
        const webhookId = String(body.webhookId || "").trim();
        if (!webhookId) {
          return sendJson(res, 400, { success: false, message: "Missing webhookId" });
        }
        const result = await forwardToItpl(`/webhooks/${encodeURIComponent(webhookId)}`, {
          method: "DELETE",
        });
        return sendJson(res, result.status, result.data);
      }

      return sendJson(res, 400, { success: false, message: `Unsupported POST action: ${action}` });
    }

    return sendJson(res, 405, { success: false, message: "Method Not Allowed" });
  } catch (err) {
    console.error("[api/whatsapp] Error:", err);
    return sendJson(res, 500, {
      success: false,
      message: err?.message || "Internal server error in WhatsApp proxy",
    });
  }
}
