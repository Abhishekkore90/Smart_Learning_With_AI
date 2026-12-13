/**
 * Vercel Serverless Function & Vite Dev Handler: /api/whatsapp-webhook
 *
 * Receives inbound ITPL Connect webhook events:
 * - message.received
 * - message.status
 * - contact.created
 */

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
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

async function persistWebhookEventToFirestore(payload) {
  const projectId = process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID;
  const apiKey = process.env.VITE_FIREBASE_API_KEY || process.env.FIREBASE_API_KEY;
  if (!projectId || !apiKey) return;

  const eventType = String(payload?.event || payload?.type || "unknown");
  const docBody = {
    fields: {
      event: { stringValue: eventType },
      payloadJson: { stringValue: JSON.stringify(payload || {}).slice(0, 15000) },
      receivedAt: { stringValue: new Date().toISOString() },
    },
  };

  await fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/whatsapp_webhook_events?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(docBody),
    }
  ).catch(() => {});
}

export default async function handler(req, res) {
  if (req.method === "GET") {
    return sendJson(res, 200, {
      success: true,
      message: "SGK Brainova WhatsApp webhook endpoint is active.",
    });
  }

  if (req.method !== "POST") {
    return sendJson(res, 405, { success: false, message: "Method Not Allowed" });
  }

  try {
    const payload = await readJsonBody(req).catch(() => ({}));
    console.log("[whatsapp-webhook] Event received:", payload?.event || payload?.type || "event");
    await persistWebhookEventToFirestore(payload);
    return sendJson(res, 200, { success: true, received: true });
  } catch (err) {
    console.error("[whatsapp-webhook] Error:", err);
    return sendJson(res, 200, { success: true, received: true });
  }
}
