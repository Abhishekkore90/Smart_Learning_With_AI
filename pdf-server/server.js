const express = require("express");
const cors = require("cors");
const { chromium } = require("playwright");
const { PDFDocument } = require("pdf-lib");

const app = express();
const PORT = process.env.PORT || 8080;

let mupdfPromise = null;
function getMuPdf() {
  if (!mupdfPromise) {
    mupdfPromise = import("mupdf");
  }
  return mupdfPromise;
}

/**
 * Converts a vector PDF buffer into a rasterized image-only PDF so that
 * text cannot be selected, copied, or extracted in any PDF viewer while
 * preserving 100% of the exact Chromium layout and page dimensions.
 */
async function convertPdfToNonCopyableImagePdf(pdfBuffer) {
  const mupdf = await getMuPdf();
  const srcDoc = mupdf.Document.openDocument(pdfBuffer, "application/pdf");
  const outDoc = await PDFDocument.create();
  try {
    const totalPages = srcDoc.countPages();
    const scaleMatrix = mupdf.Matrix.scale(2, 2);
    for (let i = 0; i < totalPages; i++) {
      const page = srcDoc.loadPage(i);
      try {
        const [x0, y0, x1, y1] = page.getBounds();
        const width = Math.max(1, x1 - x0);
        const height = Math.max(1, y1 - y0);
        const pix = page.toPixmap(scaleMatrix, mupdf.ColorSpace.DeviceRGB, false, true);
        try {
          const jpgBytes = pix.asJPEG(88);
          const embeddedImg = await outDoc.embedJpg(jpgBytes);
          const outPage = outDoc.addPage([width, height]);
          outPage.drawImage(embeddedImg, { x: 0, y: 0, width, height });
        } finally {
          pix.destroy();
        }
      } finally {
        page.destroy();
      }
    }
    const saved = await outDoc.save();
    return Buffer.from(saved);
  } finally {
    srcDoc.destroy();
  }
}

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
    const vectorPdfBuffer = await page.pdf({
      format: "A4",
      landscape: Boolean(landscape),
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: m, right: m, bottom: m, left: m },
    });

    const finalPdfBuffer = await convertPdfToNonCopyableImagePdf(vectorPdfBuffer);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${encodeURIComponent(filename)}"`
    );
    res.send(finalPdfBuffer);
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
