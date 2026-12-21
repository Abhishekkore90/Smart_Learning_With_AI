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

function parseTsArrayExport(relPath, constName, typeName) {
  const tsPath = path.resolve(__dirname, relPath);
  const raw = fs.readFileSync(tsPath, "utf-8");
  const regex = new RegExp(
    `export const ${constName}:\\s*${typeName}\\[\\]\\s*=\\s*(\\[[\\s\\S]*?\\n\\]);`
  );
  const match = raw.match(regex);
  if (!match) {
    throw new Error(`Could not parse ${constName} from ${relPath}`);
  }
  return new Function(`return ${match[1]};`)();
}

function replaceHeadMeta(baseHtml, { title, description, canonicalUrl, ogType = "website", schemas = [] }) {
  let html = baseHtml
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${escapeHtml(description)}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${escapeHtml(title)}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${escapeHtml(description)}" />`
    )
    .replace(
      /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:type" content="${escapeHtml(ogType)}" />`
    );

  const schemaScripts = schemas
    .map((s) => `<script type="application/ld+json">${JSON.stringify(s)}</script>`)
    .join("\n");

  const seoHideForJs = `<script>document.documentElement.classList.add("js");</script><style>.js #seo-prerender,.js #seo-prerender-home{display:none!important;}</style>`;
  const headInject = `\n<link rel="canonical" href="${canonicalUrl}" />\n${seoHideForJs}\n${schemaScripts}\n`;
  return html.replace(/<\/head>/i, `${headInject}</head>`);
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

  const schemas = [faqSchema, softwareSchema];
  if (page.youtubeId) {
    schemas.push({
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: page.h1,
      description: page.description,
      thumbnailUrl: `https://img.youtube.com/vi/${page.youtubeId}/hqdefault.jpg`,
      embedUrl: `https://www.youtube.com/embed/${page.youtubeId}`,
      contentUrl: `https://www.youtube.com/watch?v=${page.youtubeId}`,
      inLanguage: "mr",
    });
  }

  const html = replaceHeadMeta(baseHtml, {
    title: page.title,
    description: page.description,
    canonicalUrl,
    schemas,
  });

  const featuresHtml = (page.features || [])
    .map((f) => `<li>${escapeHtml(f)}</li>`)
    .join("");
  const benefitsHtml = (page.benefits || [])
    .map((b) => `<li>${escapeHtml(b)}</li>`)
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

  const overviewHtml = page.detailedOverview
    ? `<h2>सविस्तर माहिती — ${escapeHtml(page.label)}</h2><p>${escapeHtml(page.detailedOverview).replace(/\n+/g, "</p><p>")}</p>`
    : "";
  const benefitsSection = benefitsHtml
    ? `<h2>शिक्षक व शाळेसाठी फायदे</h2><ul>${benefitsHtml}</ul>`
    : "";
  const screenshotHtml = page.screenshotUrl
    ? `<h2>ॲपमधील दृश्य</h2><img src="${escapeHtml(page.screenshotUrl)}" alt="${escapeHtml(page.screenshotAlt)}" />`
    : "";
  const videoHtml = page.youtubeId
    ? `<h2>व्हिडिओ मार्गदर्शन</h2><p><a href="https://www.youtube.com/watch?v=${escapeHtml(page.youtubeId)}">YouTube वर डेमो व्हिडिओ पहा</a> | <a href="https://www.youtube.com/@SGKBrainova">@SGKBrainova चॅनेल</a></p>`
    : `<h2>व्हिडिओ मार्गदर्शन</h2><p><a href="https://www.youtube.com/@SGKBrainova">SGK Brainova YouTube चॅनेलवर डेमो व्हिडिओ पहा</a></p>`;

  const seoBody = `
<div id="seo-prerender" style="max-width:860px;margin:80px auto;padding:24px;font-family:sans-serif;line-height:1.7;">
  <h1>${escapeHtml(page.h1)}</h1>
  <p>${escapeHtml(page.intro)}</p>
  <p><a href="${PLAY_STORE_URL}">ॲप डाउनलोड करा</a> | <a href="${escapeHtml(page.loginPath || "/teacher/login")}">लॉगिन करा</a></p>
  ${overviewHtml}
  <h2>तुम्हाला काय मिळते</h2>
  <ul>${featuresHtml}</ul>
  ${benefitsSection}
  ${screenshotHtml}
  ${videoHtml}
  <h2>कसे वापरायचे</h2>
  <ol>${howToHtml}</ol>
  <p>${escapeHtml(page.note)}</p>
  <h2>प्रश्नोत्तरे (FAQ)</h2>
  ${faqsHtml}
  <p><a href="${PLAY_STORE_URL}">Google Play Store वरून SGK Brainova डाउनलोड करा</a> | <a href="/blog">ब्लॉग व लेख पहा</a></p>
</div>`;

  return html.replace(/<body([^>]*)>/i, `<body$1>${seoBody}`);
}

function buildBlogIndexHtml(baseHtml, posts) {
  const html = replaceHeadMeta(baseHtml, {
    title: "शिक्षकांसाठी उपयुक्त लेख व मार्गदर्शन (Blog) | SGK Brainova",
    description:
      "मासिक सभा इतिवृत्त, SQAAF 128 मानके, CCE निकाल, पाठ टाचण आणि शाळा व्यवस्थापनावर आधारित मराठी मार्गदर्शनपर लेख.",
    canonicalUrl: "https://sgkbrainova.com/blog",
  });

  const listHtml = posts
    .map(
      (p) =>
        `<article><h2><a href="/blog/${escapeHtml(p.slug)}">${escapeHtml(p.h1)}</a></h2><p>${escapeHtml(p.summary)}</p></article>`
    )
    .join("");

  const seoBody = `
<div id="seo-prerender" style="max-width:860px;margin:80px auto;padding:24px;font-family:sans-serif;line-height:1.7;">
  <h1>शिक्षक व शाळांसाठी उपयुक्त मार्गदर्शनपर लेख</h1>
  ${listHtml}
</div>`;

  return html.replace(/<body([^>]*)>/i, `<body$1>${seoBody}`);
}

function buildBlogPostHtml(baseHtml, post) {
  const canonicalUrl = `https://sgkbrainova.com/blog/${post.slug}`;
  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.h1,
    description: post.description,
    datePublished: post.publishedDate,
    inLanguage: "mr",
    mainEntityOfPage: canonicalUrl,
  };

  const html = replaceHeadMeta(baseHtml, {
    title: post.title,
    description: post.description,
    canonicalUrl,
    ogType: "article",
    schemas: [articleSchema],
  });

  const sectionsHtml = (post.sections || [])
    .map((sec) => {
      const pHtml = (sec.paragraphs || []).map((p) => `<p>${escapeHtml(p)}</p>`).join("");
      const bHtml = (sec.bullets || []).length
        ? `<ul>${sec.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>`
        : "";
      return `<section><h2>${escapeHtml(sec.heading)}</h2>${pHtml}${bHtml}</section>`;
    })
    .join("");

  const seoBody = `
<div id="seo-prerender" style="max-width:860px;margin:80px auto;padding:24px;font-family:sans-serif;line-height:1.7;">
  <h1>${escapeHtml(post.h1)}</h1>
  <p>${escapeHtml(post.summary)}</p>
  ${sectionsHtml}
  <p><a href="/${escapeHtml(post.relatedFeatureSlug)}">${escapeHtml(post.relatedFeatureLabel)}</a> | <a href="${PLAY_STORE_URL}">ॲप डाउनलोड करा</a></p>
</div>`;

  return html.replace(/<body([^>]*)>/i, `<body$1>${seoBody}`);
}

function buildHomePrerenderedHtml(baseHtml, pages, posts) {
  const title = "SGK Brainova Smart Learning With AI — शिक्षकांचा विश्वासू डिजिटल साथीदार २०२६–२७";
  const description =
    "इयत्ता १ ली ते ८ वी मराठी व सेमी इंग्रजी माध्यमासाठी दैनिक पाठ टाचण, दैनिक परिपाठ, घरचा अभ्यास, MCQ स्वाध्याय, वेळापत्रक, CCE निकाल, HPC कार्ड व MDM अहवाल एका क्लिकवर!";
  let html = replaceHeadMeta(baseHtml, {
    title,
    description,
    canonicalUrl: "https://sgkbrainova.com/",
  });

  const featureLinks = pages
    .map((p) => `<li><a href="/${escapeHtml(p.slug)}">${escapeHtml(p.h1)}</a> — ${escapeHtml(p.shortDesc || p.metaDescription || "")}</li>`)
    .join("");
  const blogLinks = posts
    .map((b) => `<li><a href="/blog/${escapeHtml(b.slug)}">${escapeHtml(b.h1)}</a></li>`)
    .join("");

  const homeSeoBody = `
<main id="seo-prerender-home" style="max-width:960px;margin:80px auto;padding:24px;font-family:'Noto Sans Devanagari',sans-serif;line-height:1.7;">
  <h1>SGK BRAINOVA — शिक्षकांचा विश्वासू डिजिटल साथीदार २०२६–२७</h1>
  <p>इयत्ता १ ली ते ८ वी • मराठी व सेमी इंग्रजी माध्यम • १,४७०+ शिक्षक जोडलेले</p>
  <p>${escapeHtml(description)}</p>
  <p>
    <a href="/teacher/teaching-record">दैनिक पाठ टाचण</a> |
    <a href="/teacher/modules/special-day">दैनिक परिपाठ</a> |
    <a href="/teacher/homework">घरचा अभ्यास व MCQ स्वाध्याय</a> |
    <a href="/teacher/timetable">वेळापत्रक</a> |
    <a href="/teacher/result">CCE निकाल</a> |
    <a href="/teacher/hpc">HPC कार्ड</a> |
    <a href="/blog">ब्लॉग व लेख</a> |
    <a href="${PLAY_STORE_URL}">Play Store वरून डाउनलोड करा</a>
  </p>
  <section>
    <h2>प्रमुख शिक्षक व विद्यार्थी सुविधा</h2>
    <ul>${featureLinks}</ul>
  </section>
  <section>
    <h2>ताजे शैक्षणिक लेख (Blog)</h2>
    <ul>${blogLinks}</ul>
  </section>
  <section>
    <h2>संपर्क व सहाय्य</h2>
    <p>फोन: <a href="tel:+919730784233">9730784233</a> | <a href="https://wa.me/919730784233">WhatsApp वर विचारा</a> | ईमेल: sgkbrainova@gmail.com</p>
  </section>
</main>`;

  return html.replace(/<body([^>]*)>/i, `<body$1>${homeSeoBody}`);
}

function generateSeoPrerenderFiles(targetDir) {
  const indexPath = path.join(targetDir, "index.html");
  if (!fs.existsSync(indexPath)) return;

  const baseHtml = fs.readFileSync(indexPath, "utf-8");
  const pages = parseTsArrayExport("src/data/seoPagesData.ts", "SEO_PAGES", "SeoPageConfig");
  const posts = parseTsArrayExport("src/data/blogPostsData.ts", "BLOG_POSTS", "BlogPostConfig");

  // Write SEO pre-rendered static HTML to root index.html so crawlers see full Marathi content without JS
  fs.writeFileSync(indexPath, buildHomePrerenderedHtml(baseHtml, pages, posts), "utf-8");

  for (const page of pages) {
    const pageDir = path.join(targetDir, page.slug);
    fs.mkdirSync(pageDir, { recursive: true });
    const rendered = buildPrerenderedHtml(baseHtml, page);
    fs.writeFileSync(path.join(pageDir, "index.html"), rendered, "utf-8");
  }

  const blogDir = path.join(targetDir, "blog");
  fs.mkdirSync(blogDir, { recursive: true });
  fs.writeFileSync(path.join(blogDir, "index.html"), buildBlogIndexHtml(baseHtml, posts), "utf-8");

  for (const post of posts) {
    const postDir = path.join(blogDir, post.slug);
    fs.mkdirSync(postDir, { recursive: true });
    fs.writeFileSync(path.join(postDir, "index.html"), buildBlogPostHtml(baseHtml, post), "utf-8");
  }

  // Generate 404.html with noindex for invalid URLs
  const notFoundHtml = baseHtml.replace(
    /<\/head>/i,
    `<meta name="robots" content="noindex" />\n</head>`
  );
  fs.writeFileSync(path.join(targetDir, "404.html"), notFoundHtml, "utf-8");

  console.log(
    `Post-build SEO: Generated ${pages.length} feature pages + ${posts.length + 1} blog pages + 404.html in ${targetDir}`
  );
}

module.exports = { generateSeoPrerenderFiles };
