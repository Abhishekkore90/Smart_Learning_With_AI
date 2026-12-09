/**
 * Shared client helper for fast server-side vector PDF generation via `/api/generate-pdf`
 * (Headless Chromium), with automatic fallback to client-side `html2canvas` + `jsPDF`.
 */

export interface ServerPdfOptions {
  filename: string;
  landscape?: boolean;
  format?: "A4" | "Letter";
  scale?: number;
  pageBreakPerElement?: boolean;
  margin?: { top: string; right: string; bottom: string; left: string };
  extraCss?: string;
}

const FONT_LINK_FALLBACK =
  "https://fonts.googleapis.com/css2?family=Baloo+2:wght@400;500;600;700;800&family=Inter:wght@400;500;600;700;800;900&family=Kalam:wght@400;700&family=Noto+Sans+Devanagari:wght@400;500;600;700;800;900&family=Tiro+Devanagari+Marathi&display=swap";

/**
 * Returns optimal html2canvas scale for fallback client-side rendering:
 * lighter on mobile / Android WebView to avoid slowdowns and RAM spikes.
 */
export function getOptimalCanvasScale(): number {
  if (typeof window === "undefined") return 2;
  const ua = navigator.userAgent || "";
  const isWebViewOrMobile =
    /Android|iPhone|iPad|iPod|wv/i.test(ua) ||
    Boolean((window as any).Android || (window as any).AndroidBridge) ||
    window.innerWidth <= 768;
  return isWebViewOrMobile ? 1.35 : 2;
}

function collectHeadStylesHtml(): string {
  if (typeof document === "undefined") return "";
  const origin = window.location.origin;
  const parts: string[] = [`<link rel="stylesheet" href="${FONT_LINK_FALLBACK}" />`];

  const nodes = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'));
  for (const node of nodes) {
    if (node.tagName === "STYLE") {
      parts.push(`<style>${node.textContent || ""}</style>`);
    } else if (node.tagName === "LINK") {
      const href = (node as HTMLLinkElement).getAttribute("href");
      if (!href) continue;
      const absHref = href.startsWith("http")
        ? href
        : `${origin}${href.startsWith("/") ? "" : "/"}${href}`;
      parts.push(`<link rel="stylesheet" href="${absHref}" />`);
    }
  }
  return parts.join("\n");
}

function cloneAndPrepareElement(el: HTMLElement): HTMLElement {
  const clone = el.cloneNode(true) as HTMLElement;

  // Strip UI-only / ignored elements
  clone
    .querySelectorAll('[data-html2canvas-ignore="true"], .no-print, .print\\:hidden')
    .forEach((n) => n.remove());

  // Sync live form control values into the cloned DOM
  const origInputs = Array.from(el.querySelectorAll("input, textarea, select"));
  const cloneInputs = Array.from(clone.querySelectorAll("input, textarea, select"));
  origInputs.forEach((orig, idx) => {
    const target = cloneInputs[idx];
    if (!target) return;
    if (orig instanceof HTMLInputElement && target instanceof HTMLInputElement) {
      if (orig.type === "checkbox" || orig.type === "radio") {
        if (orig.checked) target.setAttribute("checked", "checked");
        else target.removeAttribute("checked");
      } else {
        target.setAttribute("value", orig.value);
      }
    } else if (orig instanceof HTMLTextAreaElement && target instanceof HTMLTextAreaElement) {
      target.textContent = orig.value;
    } else if (orig instanceof HTMLSelectElement && target instanceof HTMLSelectElement) {
      target.value = orig.value;
    }
  });

  // Rasterize any dynamic <canvas> tags into <img> so they survive HTML serialization
  const origCanvases = Array.from(el.querySelectorAll("canvas"));
  const cloneCanvases = Array.from(clone.querySelectorAll("canvas"));
  origCanvases.forEach((origCanvas, idx) => {
    const targetCanvas = cloneCanvases[idx];
    if (!targetCanvas || !targetCanvas.parentNode) return;
    try {
      const dataUrl = origCanvas.toDataURL("image/png");
      const img = document.createElement("img");
      img.src = dataUrl;
      img.style.width = targetCanvas.style.width || `${origCanvas.width}px`;
      img.style.height = targetCanvas.style.height || "auto";
      img.className = targetCanvas.className;
      targetCanvas.parentNode.replaceChild(img, targetCanvas);
    } catch {
      // ignore tainted canvas
    }
  });

  // Reset mobile zoom/scale wrappers so Chromium renders true A4 width
  clone.style.zoom = "1";
  clone.style.transform = "none";
  clone.querySelectorAll<HTMLElement>("[style*='zoom'], [style*='scale']").forEach((node) => {
    if (node.style.zoom) node.style.zoom = "1";
  });

  return clone;
}

/**
 * Builds a complete, self-contained HTML document from one or more DOM elements.
 */
export function buildPrintableHtmlFromElements(
  elements: HTMLElement[],
  options: ServerPdfOptions
): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://sgkbrainova.com";
  const stylesHtml = collectHeadStylesHtml();
  const isLandscape = Boolean(options.landscape);
  const pageBreak = options.pageBreakPerElement !== false;

  const bodyChunks = elements.map((el, idx) => {
    const prepared = cloneAndPrepareElement(el);
    const isLast = idx === elements.length - 1;
    const breakStyle =
      pageBreak && !isLast
        ? "page-break-after: always; break-after: page; break-inside: avoid;"
        : "";
    return `<div class="server-pdf-page-unit" style="${breakStyle}">${prepared.outerHTML}</div>`;
  });

  return `<!DOCTYPE html>
<html lang="mr">
<head>
  <meta charset="UTF-8" />
  <base href="${origin}/" />
  ${stylesHtml}
  <style>
    @page {
      size: A4 ${isLandscape ? "landscape" : "portrait"};
      margin: 0;
    }
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      background: #ffffff !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .no-print, .print\\:hidden {
      display: none !important;
    }
    .server-pdf-page-unit {
      width: 100%;
      box-sizing: border-box;
    }
    ${options.extraCss || ""}
  </style>
</head>
<body>
  ${bodyChunks.join("\n")}
</body>
</html>`;
}

/**
 * Attempts to generate a PDF Blob via `/api/generate-pdf`.
 * Returns `null` if the endpoint is unreachable/unavailable so callers can fall back seamlessly.
 */
export async function tryGenerateServerPdfBlob(
  elements: HTMLElement[],
  options: ServerPdfOptions
): Promise<Blob | null> {
  if (typeof window === "undefined" || elements.length === 0) return null;

  const endpoint =
    (import.meta as any).env?.VITE_PDF_API_URL || "/api/generate-pdf";

  try {
    const html = buildPrintableHtmlFromElements(elements, options);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 24000);

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        html,
        filename: options.filename,
        landscape: Boolean(options.landscape),
        format: options.format || "A4",
        scale: options.scale ?? 1,
        margin: options.margin || { top: "0mm", right: "0mm", bottom: "0mm", left: "0mm" },
      }),
      signal: controller.signal,
    });

    window.clearTimeout(timeoutId);

    const contentType = response.headers.get("content-type") || "";
    if (!response.ok || !contentType.includes("application/pdf")) {
      return null;
    }

    const blob = await response.blob();
    if (!blob || blob.size < 400) return null;
    return blob;
  } catch (err) {
    console.warn("[serverPdfHelper] Falling back to client PDF:", err);
    return null;
  }
}

/**
 * Downloads a PDF Blob cleanly on both Android WebView (`Android.downloadBase64Pdf`)
 * and standard desktop/mobile web browsers.
 */
export async function triggerPdfBlobDownload(blob: Blob, filename: string): Promise<void> {
  const win = window as any;
  if (
    typeof win.Android?.downloadBase64Pdf === "function" ||
    typeof win.AndroidBridge?.downloadBase64Pdf === "function"
  ) {
    const base64DataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Failed to read PDF blob"));
      reader.readAsDataURL(blob);
    });
    if (typeof win.Android?.downloadBase64Pdf === "function") {
      win.Android.downloadBase64Pdf(base64DataUrl, filename);
    } else {
      win.AndroidBridge.downloadBase64Pdf(base64DataUrl, filename);
    }
    return;
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
