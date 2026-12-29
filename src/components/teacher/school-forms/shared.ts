export interface SchoolDetails {
  schoolName: string;
  kendra?: string;
  taluka: string;
  district: string;
  pinCode: string;
  schoolCode: string;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDateDDMMYYYY(isoDate: string): string {
  if (!isoDate) return "";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts;
  if (!y || !m || !d) return "";
  return `${d}-${m}-${y}`;
}

export function formatDobInWords(isoDate: string): string {
  if (!isoDate) return "";
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return "";
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const day = parsed.getDate();
  const month = months[parsed.getMonth()];
  const year = parsed.getFullYear();
  return `${day} ${month} ${year}`;
}

export function getSavedSchoolDetails(profile: any): SchoolDetails {
  let savedSettings: Record<string, any> = {};
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem("teacher_settings");
      if (raw) savedSettings = JSON.parse(raw);
    } catch {
      // ignore storage parse errors
    }
  }

  return {
    schoolName: profile?.schoolName || savedSettings.schoolName || "",
    kendra: profile?.kendra || savedSettings.kendra || "",
    taluka: profile?.taluka || savedSettings.taluka || "",
    district: profile?.district || savedSettings.district || "",
    pinCode: profile?.pinCode || savedSettings.pinCode || "",
    schoolCode: profile?.udise || savedSettings.udise || "",
  };
}

export async function downloadElementsAsPdf(
  elements: HTMLElement[],
  options: {
    prefix: string;
    nameSuffix?: string;
    orientation: "portrait" | "landscape";
    targetWidthPx: number;
    targetMinHeightPx: number;
  }
) {
  if (elements.length === 0) return;

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas-pro"),
    import("jspdf"),
  ]);

  const { prefix, nameSuffix = "", orientation, targetWidthPx, targetMinHeightPx } = options;

  const pdf = new jsPDF({
    orientation,
    unit: "mm",
    format: "a4",
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 8;
  const maxWidth = pageWidth - margin * 2;
  const maxHeight = pageHeight - margin * 2;

  for (let i = 0; i < elements.length; i++) {
    const el = elements[i];
    if (i > 0) pdf.addPage();

    const canvas = await html2canvas(el, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: "#ffffff",
      windowWidth: targetWidthPx,
      scrollX: 0,
      scrollY: 0,
      onclone: (clonedDoc: Document, clonedEl: HTMLElement) => {
        let parent = clonedEl.parentElement;
        while (parent && parent !== clonedDoc.body) {
          parent.style.transform = "none";
          (parent.style as any).zoom = "1";
          parent.style.width = "auto";
          parent.style.maxWidth = "none";
          parent.style.minWidth = "auto";
          parent.style.overflow = "visible";
          parent = parent.parentElement;
        }
        clonedEl.style.width = `${targetWidthPx}px`;
        clonedEl.style.minWidth = `${targetWidthPx}px`;
        clonedEl.style.maxWidth = `${targetWidthPx}px`;
        clonedEl.style.minHeight = `${targetMinHeightPx}px`;
        clonedEl.style.display = "flex";
        clonedEl.style.flexDirection = "column";
        clonedEl.style.justifyContent = "space-between";
        clonedEl.style.margin = "0";
        clonedEl.style.boxShadow = "none";
        clonedEl.style.backgroundColor = "#ffffff";
        clonedEl.style.fontFamily = '"Noto Sans Devanagari", "Segoe UI", Arial, sans-serif';
        clonedEl.style.letterSpacing = "0px";
        clonedEl.style.wordSpacing = "1px";
      },
    });

    const imgData = canvas.toDataURL("image/png");
    const ratio = Math.min(maxWidth / canvas.width, maxHeight / canvas.height);
    const renderWidth = canvas.width * ratio;
    const renderHeight = canvas.height * ratio;
    const offsetX = (pageWidth - renderWidth) / 2;
    const offsetY = margin;

    pdf.addImage(imgData, "PNG", offsetX, offsetY, renderWidth, renderHeight);
  }

  const safeSuffix = nameSuffix
    .trim()
    .replace(/[^a-zA-Z0-9\u0900-\u097F_-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  const fileName = safeSuffix ? `${prefix}_${safeSuffix}.pdf` : `${prefix}.pdf`;

  pdf.save(fileName);
}
