const fs = require("fs");
const path = require("path");

const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.spark.sgkbrainova";

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function parseSeoPagesFromTs() {
  const tsPath = path.resolve(__dirname, "src", "data", "seoPagesData.ts");
  const raw = fs.readFileSync(tsPath, "utf-8");
  const match = raw.match(/export const SEO_PAGES:\s*SeoPageConfig\[\]\s*=\s*(\[[\s\S]*?\n\]);/);
  if (!match) {
    throw new Error("Could not parse SEO_PAGES from src/data/seoPagesData.ts");
  }
  // Evaluate the array literal safely in a clean function scope
  return new Function(`return ${match[1]};`)();
}

function buildPrerenderedHtml(baseHtml, page) {
  const canonicalUrl = `https://sgkbrainova.com/${page.slug}`;
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: (page.faqs || []).map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };
  const softwareSchema = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: `SGK Brainova - ${page.label}`,
    operatingSystem: "Android, Web",
    applicationCategory: "EducationalApplication",
    url: canonicalUrl,
    downloadUrl: PLAY_STORE_URL,
    inLanguage: "mr",
    description: page.description,
  };

  let html = baseHtml
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(page.title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${escapeHtml(page.description)}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${escapeHtml(page.title)}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${escapeHtml(page.description)}" />`
    );

  const headInject = `\n<link rel="canonical" href="${canonicalUrl}" />\n<script type="application/ld+json">${JSON.stringify(faqSchema)}</script>\n<script type="application/ld+json">${JSON.stringify(softwareSchema)}</script>\n`;
  html = html.replace(/<\/head>/i, `${headInject}</head>`);

  const featuresHtml = (page.features || [])
    .map((f) => `<li>${escapeHtml(f)}</li>`)
    .join("");
  const howToHtml = (page.howToUse || [])
    .map((s) => `<li>${escapeHtml(s)}</li>`)
    .join("");
  const faqsHtml = (page.faqs || [])
    .map(
      (f) =>
        `<div><h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p></div>`
    )
    .join("");

  const seoBody = `
<div id="seo-prerender" style="max-width:860px;margin:80px auto;padding:24px;font-family:sans-serif;line-height:1.7;">
  <h1>${escapeHtml(page.h1)}</h1>
  <p>${escapeHtml(page.intro)}</p>
  <p><a href="${PLAY_STORE_URL}">ॲप डाउनलोड करा</a> | <a href="${escapeHtml(page.loginPath || "/teacher/login")}">लॉगिन करा</a></p>
  <h2>तुम्हाला काय मिळते</h2>
  <ul>${featuresHtml}</ul>
  <h2>कसे वापरायचे</h2>
  <ol>${howToHtml}</ol>
  <p>${escapeHtml(page.note)}</p>
  <h2>प्रश्नोत्तरे (FAQ)</h2>
  ${faqsHtml}
</div>`;

  html = html.replace(/<body([^>]*)>/i, `<body$1>${seoBody}`);
  return html;
}

function generateSeoPrerenderFiles(targetDir) {
  const indexPath = path.join(targetDir, "index.html");
  if (!fs.existsSync(indexPath)) return;

  const baseHtml = fs.readFileSync(indexPath, "utf-8");
  const pages = parseSeoPagesFromTs();

  for (const page of pages) {
    const pageDir = path.join(targetDir, page.slug);
    fs.mkdirSync(pageDir, { recursive: true });
    const rendered = buildPrerenderedHtml(baseHtml, page);
    fs.writeFileSync(path.join(pageDir, "index.html"), rendered, "utf-8");
  }

  // Generate 404.html with noindex for invalid URLs
  const notFoundHtml = baseHtml.replace(
    /<\/head>/i,
    `<meta name="robots" content="noindex" />\n</head>`
  );
  fs.writeFileSync(path.join(targetDir, "404.html"), notFoundHtml, "utf-8");

  console.log(`Post-build SEO: Generated ${pages.length} pre-rendered pages + 404.html in ${targetDir}`);
}

module.exports = { generateSeoPrerenderFiles };
