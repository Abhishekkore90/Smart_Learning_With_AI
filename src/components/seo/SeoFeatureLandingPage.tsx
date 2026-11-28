import { Link } from "@tanstack/react-router";
import {
  CheckCircle2,
  Download,
  LogIn,
  HelpCircle,
  ArrowRight,
  Sparkles,
  Home,
} from "lucide-react";
import { Footer } from "@/components/Footer";
import {
  PLAY_STORE_URL,
  SEO_PAGES,
  SEO_PAGES_BY_SLUG,
} from "@/data/seoPagesData";

export function buildSeoHead(slug: string) {
  const page = SEO_PAGES_BY_SLUG[slug];
  if (!page) return {};

  const canonicalUrl = `https://sgkbrainova.com/${page.slug}`;
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: page.faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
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

  return {
    meta: [
      { title: page.title },
      { name: "description", content: page.description },
      { property: "og:title", content: page.title },
      { property: "og:description", content: page.description },
      { property: "og:url", content: canonicalUrl },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: canonicalUrl }],
    scripts: [
      { type: "application/ld+json", children: JSON.stringify(faqSchema) },
      { type: "application/ld+json", children: JSON.stringify(softwareSchema) },
    ],
  };
}

export function SeoFeatureLandingPage({ slug }: { slug: string }) {
  const page = SEO_PAGES_BY_SLUG[slug];
  if (!page) return null;

  const otherPages = SEO_PAGES.filter((p) => p.slug !== slug);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <main className="flex-1 pt-24 pb-16 px-4 sm:px-6 max-w-4xl mx-auto w-full space-y-10">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-bold text-slate-500">
          <Link to="/" className="inline-flex items-center gap-1 hover:text-orange-600 transition-colors">
            <Home className="size-3.5" />
            <span>मुख्य पान</span>
          </Link>
          <span>/</span>
          <span className="text-orange-600">{page.label}</span>
        </nav>

        {/* Hero Section */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-10 shadow-sm space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-50 dark:bg-orange-950/50 border border-orange-200 dark:border-orange-800 text-orange-700 dark:text-orange-300 text-xs font-extrabold">
            <Sparkles className="size-3.5" />
            <span>SGK Brainova • {page.label}</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white leading-tight">
            {page.h1}
          </h1>

          <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
            {page.intro}
          </p>

          {/* Primary CTA Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href={PLAY_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white text-sm font-black shadow-md transition-all active:scale-95"
            >
              <Download className="size-4" />
              <span>ॲप डाउनलोड करा</span>
            </a>
            <Link
              to={(page.loginPath || "/teacher/login") as any}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-sm font-black shadow-md transition-all active:scale-95"
            >
              <LogIn className="size-4" />
              <span>लॉगिन करा</span>
            </Link>
          </div>
        </section>

        {/* What You Get */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
          <h2 className="text-xl font-black text-slate-900 dark:text-white">
            तुम्हाला काय मिळते
          </h2>
          <ul className="space-y-3">
            {page.features.map((feat, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm sm:text-base text-slate-700 dark:text-slate-300">
                <CheckCircle2 className="size-5 text-emerald-600 shrink-0 mt-0.5" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* How to Use */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
          <h2 className="text-xl font-black text-slate-900 dark:text-white">
            कसे वापरायचे
          </h2>
          <ol className="space-y-3 list-decimal list-inside text-sm sm:text-base text-slate-700 dark:text-slate-300">
            {page.howToUse.map((step, idx) => (
              <li key={idx} className="leading-relaxed">
                {step}
              </li>
            ))}
          </ol>
          <p className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700">
            {page.note}
          </p>
        </section>

        {/* FAQ */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex items-center gap-2">
            <HelpCircle className="size-5 text-orange-600" />
            <h2 className="text-xl font-black text-slate-900 dark:text-white">
              प्रश्नोत्तरे (FAQ)
            </h2>
          </div>
          <div className="space-y-4">
            {page.faqs.map((faq, idx) => (
              <div key={idx} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 space-y-1.5">
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  प्रश्न: {faq.question}
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  उत्तर: {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Internal Links to Other Features */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
          <h2 className="text-lg font-black text-slate-900 dark:text-white">
            SGK Brainova मधील इतर शिक्षक विभाग पहा
          </h2>
          <div className="flex flex-wrap gap-2">
            {otherPages.map((p) => (
              <Link
                key={p.slug}
                to={`/${p.slug}` as any}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-orange-50 dark:hover:bg-orange-950/50 text-slate-700 dark:text-slate-200 hover:text-orange-700 border border-slate-200 dark:border-slate-700 text-xs font-bold transition-colors"
              >
                <span>{p.label}</span>
                <ArrowRight className="size-3" />
              </Link>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
