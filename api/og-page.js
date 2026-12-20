import fs from "fs";
import path from "path";

const SITE_URL = "https://sgkbrainova.com";
const SITE_NAME = "SGK BRAINOVA";

const MARATHI_CLASSES = {
  "1": "१ ली", "1st": "१ ली",
  "2": "२ री", "2nd": "२ री",
  "3": "३ री", "3rd": "३ री",
  "4": "४ थी", "4th": "४ थी",
  "5": "५ वी", "5th": "५ वी",
  "6": "६ वी", "6th": "६ वी",
  "7": "७ वी", "7th": "७ वी",
  "8": "८ वी", "8th": "८ वी",
};

const MARATHI_MONTHS = [
  "जानेवारी", "फेब्रुवारी", "मार्च", "एप्रिल", "मे", "जून",
  "जुलै", "ऑगस्ट", "सप्टेंबर", "ऑक्टोबर", "नोव्हेंबर", "डिसेंबर",
];

const DEVANAGARI_DIGITS = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];
function toMarathiDigits(numStr) {
  return String(numStr).replace(/[0-9]/g, (d) => DEVANAGARI_DIGITS[Number(d)] || d);
}

function formatMarathiDateLabel(dateStr) {
  const m = String(dateStr || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return "";
  const year = toMarathiDigits(m[1]);
  const monthIdx = parseInt(m[2], 10) - 1;
  const day = toMarathiDigits(parseInt(m[3], 10));
  const monthName = MARATHI_MONTHS[monthIdx];
  if (!monthName) return "";
  return `${day} ${monthName} ${year}`;
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const OG_SECTIONS = {
  "teaching-record": {
    title: "✍️ दैनिक पाठ टाचण – इयत्ता १ ली ते ८ वी | SGK BRAINOVA",
    description:
      "सखोल अभ्यास करून, तपासून तयार केलेले दैनिक पाठ टाचण. मराठी व सेमी इंग्रजी माध्यम. बघून लिहिण्यासाठी मोफत!",
    image: `${SITE_URL}/og/og-path-tachan.jpg`,
  },
  "special-day": {
    title: "🌅 दैनिक परिपाठ – रोज नवीन, रोज अपडेट | SGK BRAINOVA",
    description:
      "शाळेच्या दिवसाची सुंदर सुरुवात. प्रत्येक परिपाठ तपासूनच. दैनिक परिपाठ मोफत!",
    image: `${SITE_URL}/og/og-paripath.jpg`,
  },
  homework: {
    title: "🏠 घरचा अभ्यास – इयत्तेनुसार, नियोजनबद्ध | SGK BRAINOVA",
    description:
      "अनेक वेळा तपासून तयार केलेला रोजचा घरचा अभ्यास. शिक्षकांचा वेळ वाचतो, विद्यार्थ्यांचा सराव वाढतो. टॅब पूर्णपणे मोफत!",
    image: `${SITE_URL}/og/og-gharcha-abhyas.jpg`,
  },
  mcq: {
    title: "🧠 MCQ स्वाध्याय चाचणी – इयत्ता १ ली ते ८ वी | SGK BRAINOVA",
    description:
      "बुद्धिमत्तेला चालना देणारे प्रश्न. मराठी व सेमी इंग्रजी माध्यम. सोडवल्यानंतर गुणवत्ता प्रमाणपत्र. शिक्षकांसाठी मोफत!",
    image: `${SITE_URL}/og/og-mcq-swadhyay.jpg`,
  },
  mdm: {
    title: "🍲 मध्यान्ह भोजन (MDM) – रोजची नोंद व अहवाल | SGK BRAINOVA",
    description:
      "तांदूळ व धान्यादी मालाची मागणी, मासिक अहवाल, साठा नोंदवही व वार्षिक उपयोगिता अहवाल एकाच ठिकाणी!",
    image: `${SITE_URL}/og/og-mdm.jpg`,
  },
  planning: {
    title: "📚 वार्षिक व मासिक नियोजन, प्रश्नपेढी – इयत्ता १ ली ते ८ वी | SGK BRAINOVA",
    description:
      "मराठी व सेमी इंग्रजी माध्यमासाठी आदर्श वार्षिक नियोजन, संपूर्ण मासिक नियोजन आणि अध्ययन निष्पत्तीसह प्रश्नपेढी!",
    image: `${SITE_URL}/og/og-planning.jpg`,
  },
  meeting: {
    title: "🤝 मासिक सभा – सर्व समित्यांचे इतिवृत्त तयार | SGK BRAINOVA",
    description:
      "निमंत्रण पत्रासह अहवाल व इतिवृत्त, शाळा व्यवस्थापन समिती, सखी सावित्री, इको क्लब व इतर सर्व समित्यांचे अहवाल!",
    image: `${SITE_URL}/og/og-masik-sabha.jpg`,
  },
  hpc: {
    title: "🪪 HPC कार्ड – इयत्ता १ ली ते ८ वी तीनही स्तर | SGK BRAINOVA",
    description:
      "माहिती पुन्हा भरायची गरज नाही! CCE मधील माहिती आपोआप घेऊन तीनही स्तरांचे HPC कार्ड काही मिनिटांत तयार करा.",
    image: `${SITE_URL}/og/og-hpc.jpg`,
  },
  result: {
    title: "📊 CCE निकाल – संपूर्ण निकाल काही मिनिटांत | SGK BRAINOVA",
    description:
      "मूल्यमापन नोंदवही, गुणपत्रक, प्रगती पत्रक, श्रेणीनुसार निकाल व HPC कार्डमध्ये माहिती आपोआप!",
    image: `${SITE_URL}/og/og-cce-result.jpg`,
  },
  mulyamapan: {
    title: "📝 आकारिक व संकलित मूल्यमापन – इयत्ता १ ली ते ८ वी | SGK BRAINOVA",
    description:
      "दोन्ही सत्रांचे मूल्यमापन तयार! तोंडी काम, प्रात्यक्षिक, प्रकल्प, चाचणी, स्वाध्याय व सत्र परीक्षा. टॅब पूर्णपणे मोफत!",
    image: `${SITE_URL}/og/og-mulyamapan.jpg`,
  },
  templates: {
    title: "🎨 Templates – विद्यार्थ्यांच्या नाव-फोटोसह शुभेच्छा | SGK BRAINOVA",
    description:
      "वाढदिवस, प्रवेश स्वागत, निकाल, क्रीडा दिन, स्नेहसंमेलन शुभेच्छा थेट WhatsApp वर पाठवा. Templates मोफत!",
    image: `${SITE_URL}/og/og-templates.jpg`,
  },
  "stats-student": {
    title: "🎒 विद्यार्थी संचिका – वर्गाची संपूर्ण संचिका सहज तयार | SGK BRAINOVA",
    description:
      "विद्यार्थ्यांची सर्व माहिती, हवा तो बदल व शाळा-शिक्षकाच्या नावासह प्रिंट. विद्यार्थी संचिका मोफत!",
    image: `${SITE_URL}/og/og-vidyarthi-sanchika.jpg`,
  },
  sqaaf: {
    title: "🏫 SQAAF मूल्यमापन – पुराव्यांसह अचूक अहवाल | SGK BRAINOVA",
    description:
      "स्तरानुसार प्रतिसाद व पुरावे, स्वयं व बाह्य मूल्यांकन अहवाल आणि शाळेच्या श्रेणीसह एकत्रित गुण!",
    image: `${SITE_URL}/og/og-sqaaf.jpg`,
  },
  "stats-teacher": {
    title: "📁 शिक्षक संचिका – तपासणीसाठी नेहमी तयार | SGK BRAINOVA",
    description:
      "शिक्षकांची सर्व माहिती एकाच ठिकाणी, एडिट करा व मुख्याध्यापकांच्या नावासह प्रिंट काढा. शिक्षक संचिका मोफत!",
    image: `${SITE_URL}/og/og-shikshak-sanchika.jpg`,
  },
  timetable: {
    title: "📅 वेळापत्रक – इयत्ता १ ली ते ८ वी दैनिक व साप्ताहिक | SGK BRAINOVA",
    description:
      "वेळापत्रक बनवण्याची डोकेदुखी संपली! दैनिक व साप्ताहिक वेळापत्रक एडिट करून शाळा व मुख्याध्यापकांच्या नावासह प्रिंट करा. मोफत!",
    image: `${SITE_URL}/og/og-velapatrak.jpg`,
  },
};

function resolveOgMeta(pathname, query) {
  const cleanPath = (pathname || "/").split("?")[0].replace(/\/+$/, "") || "/";
  const typeParam = String(query.type || "").toLowerCase();
  const hasMcqCode = Boolean(query.c || query.paper || query.id);

  let sectionKey = "homework";
  if (cleanPath === "/mcq") {
    sectionKey = "mcq";
  } else if (cleanPath.startsWith("/teacher/teaching-record") || cleanPath.startsWith("/student/teaching-record")) {
    sectionKey = "teaching-record";
  } else if (
    cleanPath === "/teacher/modules/special-day" ||
    cleanPath === "/teacher/modules/daily-assembly"
  ) {
    sectionKey = "special-day";
  } else if (cleanPath.startsWith("/teacher/homework") || cleanPath.startsWith("/student/homework")) {
    sectionKey = typeParam === "mcq" || hasMcqCode ? "mcq" : "homework";
  } else if (cleanPath.startsWith("/teacher/mdm")) {
    sectionKey = "mdm";
  } else if (
    cleanPath === "/teacher/modules/annual-monthly-planning" ||
    cleanPath.startsWith("/teacher/planning")
  ) {
    sectionKey = "planning";
  } else if (cleanPath.startsWith("/teacher/meeting")) {
    sectionKey = "meeting";
  } else if (cleanPath.startsWith("/teacher/hpc")) {
    sectionKey = "hpc";
  } else if (cleanPath.startsWith("/teacher/result") || cleanPath.startsWith("/student/result")) {
    sectionKey = "result";
  } else if (
    cleanPath.startsWith("/teacher/question-paper") ||
    cleanPath.startsWith("/teacher/question-bank")
  ) {
    sectionKey = "mulyamapan";
  } else if (cleanPath.startsWith("/teacher/templates")) {
    sectionKey = "templates";
  } else if (cleanPath.startsWith("/teacher/stats-student")) {
    sectionKey = "stats-student";
  } else if (cleanPath.startsWith("/teacher/sqaaf") || cleanPath.startsWith("/teacher/sqaf")) {
    sectionKey = "sqaaf";
  } else if (cleanPath.startsWith("/teacher/stats-teacher")) {
    sectionKey = "stats-teacher";
  } else if (cleanPath.startsWith("/teacher/timetable") || cleanPath.startsWith("/student/timetable")) {
    sectionKey = "timetable";
  }

  const base = OG_SECTIONS[sectionKey] || OG_SECTIONS.homework;
  let title = base.title;

  const classRaw = String(query.class || "").trim().toLowerCase();
  const classLabel = MARATHI_CLASSES[classRaw];
  const dateLabel = formatMarathiDateLabel(query.date);

  if (classLabel || dateLabel) {
    const baseName = base.title.split("|")[0].trim();
    const parts = [baseName];
    if (classLabel) parts.push(`इयत्ता ${classLabel}`);
    if (dateLabel) parts.push(dateLabel);
    title = `${parts.join(" – ")} | ${SITE_NAME}`;
  }

  return {
    title,
    description: base.description,
    image: base.image,
  };
}

let cachedIndexHtml = null;
let cachedIndexHtmlTs = 0;

async function loadIndexHtml(req) {
  const candidates = [
    path.join(process.cwd(), "dist", "index.html"),
    path.join(process.cwd(), "index.html"),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        return fs.readFileSync(p, "utf-8");
      }
    } catch {}
  }

  const now = Date.now();
  if (cachedIndexHtml && now - cachedIndexHtmlTs < 10 * 60 * 1000) {
    return cachedIndexHtml;
  }

  const host = req.headers["x-forwarded-host"] || req.headers.host || "sgkbrainova.com";
  const proto = req.headers["x-forwarded-proto"] || "https";
  const resp = await fetch(`${proto}://${host}/index.html`);
  const html = await resp.text();
  cachedIndexHtml = html;
  cachedIndexHtmlTs = now;
  return html;
}

function injectOgTags(html, meta, canonicalUrl) {
  let cleaned = html
    .replace(/<title>[\s\S]*?<\/title>/gi, "")
    .replace(/<meta[^>]+name=["']description["'][^>]*>/gi, "")
    .replace(/<meta[^>]+property=["']og:[^"']+["'][^>]*>/gi, "")
    .replace(/<meta[^>]+name=["']twitter:[^"']+["'][^>]*>/gi, "");

  const tags = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}"/>`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}"/>`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}"/>`,
    `<meta property="og:image" content="${escapeHtml(meta.image)}"/>`,
    `<meta property="og:image:secure_url" content="${escapeHtml(meta.image)}"/>`,
    `<meta property="og:image:width" content="1200"/>`,
    `<meta property="og:image:height" content="630"/>`,
    `<meta property="og:image:type" content="image/jpeg"/>`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}"/>`,
    `<meta property="og:type" content="website"/>`,
    `<meta property="og:site_name" content="${SITE_NAME}"/>`,
    `<meta name="twitter:card" content="summary_large_image"/>`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}"/>`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}"/>`,
    `<meta name="twitter:image" content="${escapeHtml(meta.image)}"/>`,
  ].join("");

  return cleaned.replace("</head>", `${tags}</head>`);
}

export default async function handler(req, res) {
  try {
    const query = req.query || {};
    const ogPath = query.__ogPath ? String(query.__ogPath) : (req.url || "/").split("?")[0];

    const cleanParams = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => {
      if (k === "__ogPath" || v === undefined || v === null) return;
      cleanParams.set(k, Array.isArray(v) ? String(v[0]) : String(v));
    });
    const qs = cleanParams.toString();
    const canonicalUrl = `${SITE_URL}${ogPath.startsWith("/") ? ogPath : `/${ogPath}`}${qs ? `?${qs}` : ""}`;

    const meta = resolveOgMeta(ogPath, query);
    const baseHtml = await loadIndexHtml(req);
    const finalHtml = injectOgTags(baseHtml, meta, canonicalUrl);

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
    return res.status(200).send(finalHtml);
  } catch (err) {
    console.error("OG page handler error:", err);
    return res.redirect(302, "/index.html");
  }
}
