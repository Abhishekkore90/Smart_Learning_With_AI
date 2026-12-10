const express = require("express");
const cors = require("cors");
const { chromium } = require("playwright");

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors({ origin: true }));
app.use(express.json({ limit: "50mb" }));

let browserPromise = null;

async function getBrowser() {
  if (!browserPromise) {
    browserPromise = chromium.launch({
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--font-render-hinting=none",
      ],
    });
  }
  const browser = await browserPromise;
  if (!browser.isConnected()) {
    browserPromise = null;
    return getBrowser();
  }
  return browser;
}

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "sgk-brainova-pdf-server" });
});

app.post("/generate-pdf", async (req, res) => {
  const { html, landscape = false, filename = "document.pdf", marginMm = 0 } = req.body || {};
  if (!html || typeof html !== "string") {
    return res.status(400).json({ error: "Missing html payload" });
  }

  let context = null;
  try {
    const browser = await getBrowser();
    context = await browser.newContext({
      viewport: {
        width: landscape ? 1123 : 794,
        height: landscape ? 794 : 1123,
      },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    await page.setContent(html, { waitUntil: "load", timeout: 60000 });
    await page.evaluate(async () => {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
    });

    const m = `${Number(marginMm) || 0}mm`;
    const pdfBuffer = await page.pdf({
      format: "A4",
      landscape: Boolean(landscape),
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: m, right: m, bottom: m, left: m },
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${encodeURIComponent(filename)}"`
    );
    res.send(pdfBuffer);
  } catch (err) {
    console.error("PDF generation failed:", err);
    res.status(500).json({ error: "Failed to generate PDF" });
  } finally {
    if (context) {
      await context.close().catch(() => {});
    }
  }
});

app.listen(PORT, () => {
  console.log(`SGK Brainova PDF server running on port ${PORT}`);
});
