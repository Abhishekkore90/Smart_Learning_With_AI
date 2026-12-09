/**
 * Vercel Serverless Function: /api/generate-pdf
 *
 * Converts print-ready HTML (with embedded CSS, Marathi fonts, and base URL)
 * into a crisp vector A4 PDF using Headless Chromium (puppeteer-core + @sparticuz/chromium).
 * Uses `screen` media emulation + `printBackground: true` so the visual layout
 * matches the exact on-screen/html2canvas structure without layout shifts.
 */

import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

export const config = {
  maxDuration: 30,
};

function getLocalExecutablePath() {
  if (process.platform === "win32") {
    return "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
  }
  if (process.platform === "darwin") {
    return "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  }
  return null;
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const {
    html,
    filename = "document.pdf",
    landscape = false,
    format = "A4",
    scale = 1,
    preferCSSPageSize = false,
    margin = { top: "0mm", right: "0mm", bottom: "0mm", left: "0mm" },
  } = req.body || {};

  if (!html || typeof html !== "string") {
    return res.status(400).json({ error: "Missing 'html' string in request body" });
  }

  let browser = null;
  try {
    const isLocal = !process.env.AWS_LAMBDA_FUNCTION_VERSION && !process.env.VERCEL;
    const localExec = isLocal ? getLocalExecutablePath() : null;
    const executablePath = localExec || (await chromium.executablePath());

    browser = await puppeteer.launch({
      args: isLocal
        ? ["--no-sandbox", "--disable-setuid-sandbox"]
        : [...chromium.args, "--hide-scrollbars", "--disable-web-security"],
      defaultViewport: { width: landscape ? 1123 : 794, height: landscape ? 794 : 1123, deviceScaleFactor: 1 },
      executablePath,
      headless: isLocal ? true : chromium.headless,
    });

    const page = await browser.newPage();
    await page.setRequestInterception(false);

    // Match screen media so Tailwind/inline styles render identically to the browser preview
    await page.emulateMediaType("screen");

    await page.setContent(html, {
      waitUntil: ["load", "networkidle2"],
      timeout: 22000,
    });

    // Ensure all Devanagari/Marathi fonts are loaded before PDF generation
    await page.evaluate(async () => {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
    });

    const pdfBuffer = await page.pdf({
      format,
      landscape: Boolean(landscape),
      printBackground: true,
      preferCSSPageSize: Boolean(preferCSSPageSize),
      scale: Number(scale) || 1,
      margin,
    });

    const safeName = String(filename || "document.pdf").replace(/[^\w.\-()\u0900-\u097F ]+/g, "_");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(safeName)}"`);
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).send(Buffer.from(pdfBuffer));
  } catch (err) {
    console.error("[/api/generate-pdf] Error:", err);
    return res.status(500).json({
      error: "PDF generation failed",
      message: err?.message || String(err),
    });
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}
