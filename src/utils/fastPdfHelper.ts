export interface ServerPdfOptions {
  filename?: string;
  landscape?: boolean;
  pageBreakPerElement?: boolean;
  extraCss?: string;
  marginMm?: number;
}

/**
 * Option A: Optimal canvas scale for client-side html2canvas fallback.
 * Uses 1.35 on mobile / Android WebView and caps desktop at 1.5–1.6
 * instead of slow 2.2–3.0 scales, cutting rendered pixels by 55–75%.
 */
export function getOptimalCanvasScale(desktopScale: number = 1.5): number {
  if (typeof window === "undefined") return desktopScale;
  const win = window as any;
  const isWebViewOrMobile =
    window.innerWidth <= 768 ||
    Boolean(win.Android) ||
    Boolean(win.AndroidBridge) ||
    /wv|Android|iPhone|iPad/i.test(navigator.userAgent || "");
  return isWebViewOrMobile ? 1.35 : Math.min(desktopScale, 1.6);
}

/**
 * Triggers a PDF Blob download across both Android WebView native bridges and standard browsers.
 */
export async function triggerPdfBlobDownload(blob: Blob, filename: string): Promise<void> {
  const win = window as any;
  if (
    typeof win.Android?.downloadBase64Pdf === "function" ||
    typeof win.AndroidBridge?.downloadBase64Pdf === "function"
  ) {
    const dataUri = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Failed to read PDF blob"));
      reader.readAsDataURL(blob);
    });
    if (typeof win.Android?.downloadBase64Pdf === "function") {
      win.Android.downloadBase64Pdf(dataUri, filename);
      return;
    }
    if (typeof win.AndroidBridge?.downloadBase64Pdf === "function") {
      win.AndroidBridge.downloadBase64Pdf(dataUri, filename);
      return;
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function collectHeadStyles(): string {
  if (typeof document === "undefined") return "";
  const nodes = Array.from(
    document.head.querySelectorAll('style, link[rel="stylesheet"]')
  );
  return nodes
    .map((node) => {
      if (node.tagName === "LINK") {
        const href = (node as HTMLLinkElement).href;
        return href ? `<link rel="stylesheet" href="${href}" />` : "";
      }
      return `<style>${node.textContent || ""}</style>`;
    })
    .join("\n");
}

function cloneElementForServerPdf(el: HTMLElement): string {
  const clone = el.cloneNode(true) as HTMLElement;
  clone.classList.add("pdf-export-clone");

  // Convert any live <canvas> elements inside el into <img> data URLs
  const origCanvases = Array.from(el.querySelectorAll("canvas"));
  const cloneCanvases = Array.from(clone.querySelectorAll("canvas"));
  origCanvases.forEach((origCanvas, idx) => {
    const targetCanvas = cloneCanvases[idx];
    if (!targetCanvas || !targetCanvas.parentNode) return;
    try {
      const img = document.createElement("img");
      img.src = origCanvas.toDataURL("image/png");
      img.style.cssText = targetCanvas.style.cssText;
      img.className = targetCanvas.className;
      targetCanvas.parentNode.replaceChild(img, targetCanvas);
    } catch {
      // ignore tainted canvas
    }
  });

  // Remove interactive/no-print elements
  clone
    .querySelectorAll(".no-print, [data-html2canvas-ignore='true']")
    .forEach((n) => n.remove());

  clone.style.zoom = "1";
  clone.style.transform = "none";
  clone.style.margin = "0 auto";

  return clone.outerHTML;
}

/**
 * Option B: Sends exact print-ready HTML + CSS to the external Playwright/Chromium PDF server
 * when `VITE_PDF_SERVER_URL` is configured. Returns `null` if unconfigured or unreachable
 * so the caller automatically falls back to Option A client-side generation.
 */
export async function tryGenerateServerPdfBlob(
  elements: HTMLElement | HTMLElement[],
  options: ServerPdfOptions = {}
): Promise<Blob | null> {
  if (typeof window === "undefined") return null;
  const serverUrl = (import.meta as any).env?.VITE_PDF_SERVER_URL?.trim();
  if (!serverUrl) return null;

  const list = Array.isArray(elements) ? elements : [elements];
  if (list.length === 0) return null;

  try {
    const {
      filename = "document.pdf",
      landscape = false,
      pageBreakPerElement = false,
      extraCss = "",
      marginMm = 0,
    } = options;

    const headStyles = collectHeadStyles();
    const pagesHtml = list
      .map((el, idx) => {
        const html = cloneElementForServerPdf(el);
        if (!pageBreakPerElement) return html;
        const isLast = idx === list.length - 1;
        return `<div style="${isLast ? "" : "page-break-after: always; break-after: page;"} break-inside: avoid;">${html}</div>`;
      })
      .join("\n");

    const fullHtml = `<!DOCTYPE html>
<html lang="mr">
<head>
  <meta charset="utf-8" />
  <base href="${window.location.origin}/" />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700;800;900&family=Kalam:wght@400;700&family=Inter:wght@400;500;600;700;800&display=swap" />
  ${headStyles}
  <style>
    @page {
      size: A4 ${landscape ? "landscape" : "portrait"};
      margin: ${Number(marginMm) || 0}mm;
    }
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      background: #ffffff !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    ${extraCss}
  </style>
</head>
<body>
  ${pagesHtml}
</body>
</html>`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    const endpoint = `${serverUrl.replace(/\/+$/, "")}/generate-pdf`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ html: fullHtml, landscape, filename, marginMm }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob || blob.size < 500) return null;
    return blob;
  } catch (err) {
    console.warn("Server PDF unavailable, using fast client fallback:", err);
    return null;
  }
}

/**
 * Convenience wrapper for Option B: attempts server-side Chromium PDF generation and
 * immediately triggers download if successful. Returns `true` if handled, `false` to fall back.
 */
export async function tryDownloadServerPdf(
  elements: HTMLElement | HTMLElement[],
  options: ServerPdfOptions & { filename: string }
): Promise<boolean> {
  const blob = await tryGenerateServerPdfBlob(elements, options);
  if (!blob) return false;
  await triggerPdfBlobDownload(blob, options.filename);
  return true;
}

export interface CanvasPdfFitOptions {
  orientation?: "portrait" | "landscape";
  isFirstPage?: boolean;
  marginXMm?: number;
  marginYMm?: number;
  imageFormat?: "JPEG" | "PNG";
  quality?: number;
  verticalAlign?: "center" | "top";
}

/**
 * Adds a rendered html2canvas bitmap to a jsPDF document using proportional aspect-fit
 * within the A4 printable area so top/bottom headers and signatures are never clipped.
 */
export function addCanvasToPdfAspectFit(
  pdf: any,
  canvas: HTMLCanvasElement,
  options: CanvasPdfFitOptions = {}
): void {
  const {
    orientation = "portrait",
    isFirstPage = true,
    marginXMm = 7,
    marginYMm = 7,
    imageFormat = "JPEG",
    quality = 0.9,
    verticalAlign = "center",
  } = options;

  if (!isFirstPage) {
    pdf.addPage("a4", orientation);
  }

  const pdfWidth = pdf.internal.pageSize.getWidth();
  const pdfHeight = pdf.internal.pageSize.getHeight();
  const availWidth = pdfWidth - marginXMm * 2;
  const availHeight = pdfHeight - marginYMm * 2;

  const canvasAspect = canvas.width / (canvas.height || 1);
  let renderWidth = availWidth;
  let renderHeight = renderWidth / canvasAspect;

  if (renderHeight > availHeight) {
    renderHeight = availHeight;
    renderWidth = renderHeight * canvasAspect;
  }

  const offsetX = (pdfWidth - renderWidth) / 2;
  const offsetY =
    verticalAlign === "top" ? marginYMm : (pdfHeight - renderHeight) / 2;

  const mime = imageFormat === "PNG" ? "image/png" : "image/jpeg";
  const imgData = canvas.toDataURL(mime, quality);
  pdf.addImage(
    imgData,
    imageFormat,
    offsetX,
    offsetY,
    renderWidth,
    renderHeight,
    undefined,
    "FAST"
  );
}
