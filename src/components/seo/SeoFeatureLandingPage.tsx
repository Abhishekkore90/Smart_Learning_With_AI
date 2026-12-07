import { Link, useNavigate } from "@tanstack/react-router";
import {
  CheckCircle2,
  Download,
  LogIn,
  HelpCircle,
  ArrowRight,
  Sparkles,
  Home,
  PlayCircle,
  Image as ImageIcon,
  Award,
  BookOpen,
} from "lucide-react";
import { Footer } from "@/components/Footer";
import { PathTachanLivePreview } from "@/components/seo/PathTachanLivePreview";
import { SeoModuleDemoSection } from "@/components/seo/SeoModuleDemoSection";
import { TEACHER_MODULE_DEMOS } from "@/data/teacherDemosData";
import {
  PLAY_STORE_URL,
  SEO_PAGES,
  SEO_PAGES_BY_SLUG,
} from "@/data/seoPagesData";

const SEO_SLUG_TO_DEMO_ID: Record<string, string> = {
  velapatrak: "timetable",
  templates: "templates",
  paripath: "special-day",
  "masik-sabha": "meeting-register",
  "mdm-madhyanha-bhojan": "mdm-register",
  sqaaf: "sqaf-register",
  "cce-nikal": "cce-result",
  "hpc-card": "hpc-card",
  "shikshak-sanchika": "stats-teacher",
  "varshik-masik-niyojan": "annual-monthly-planning",
  "path-tachan": "teaching-record",
  "vidyarthi-sanchika": "stats-student",
  gruhpath: "homework",
  prashnapatrika: "question-paper",
};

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

  const scripts: { type: string; children: string }[] = [
    { type: "application/ld+json", children: JSON.stringify(faqSchema) },
    { type: "application/ld+json", children: JSON.stringify(softwareSchema) },
  ];

  if (page.youtubeId) {
    const videoSchema = {
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: page.h1,
      description: page.description,
      thumbnailUrl: `https://img.youtube.com/vi/${page.youtubeId}/hqdefault.jpg`,
      embedUrl: `https://www.youtube.com/embed/${page.youtubeId}`,
      contentUrl: `https://www.youtube.com/watch?v=${page.youtubeId}`,
      inLanguage: "mr",
    };
    scripts.push({
      type: "application/ld+json",
      children: JSON.stringify(videoSchema),
    });
  }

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
    scripts,
  };
}

export function SeoFeatureLandingPage({ slug }: { slug: string }) {
  const navigate = useNavigate();
  const page = SEO_PAGES_BY_SLUG[slug];
  if (!page) return null;

  const otherPages = SEO_PAGES.filter((p) => p.slug !== slug);
  const demoId = SEO_SLUG_TO_DEMO_ID[slug];
  const moduleDemo = demoId ? TEACHER_MODULE_DEMOS[demoId] : undefined;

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

        {/* Detailed Overview */}
        {page.detailedOverview && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <BookOpen className="size-5 text-orange-600" />
              <h2 className="text-xl font-black text-slate-900 dark:text-white">
                सविस्तर माहिती — {page.label}
              </h2>
            </div>
            <div className="space-y-3 text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {page.detailedOverview}
            </div>
          </section>
        )}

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

        {/* Benefits */}
        {page.benefits && page.benefits.length > 0 && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Award className="size-5 text-emerald-600" />
              <h2 className="text-xl font-black text-slate-900 dark:text-white">
                शिक्षक व शाळेसाठी फायदे
              </h2>
            </div>
            <ul className="space-y-3">
              {page.benefits.map((benefit, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm sm:text-base text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="size-5 text-orange-500 shrink-0 mt-0.5" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Interactive Module Demo (PDF / Section-wise) */}
        {moduleDemo && (
          <SeoModuleDemoSection
            demo={moduleDemo}
            onEnterSection={() =>
              navigate({ to: (page.loginPath || "/teacher/login") as any })
            }
          />
        )}

        {/* App Screenshot / Live Sample Preview */}
        {(page.slug === "path-tachan" || (!moduleDemo && page.screenshotUrl)) && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <ImageIcon className="size-5 text-orange-600" />
              <h2 className="text-xl font-black text-slate-900 dark:text-white">
                {page.slug === "path-tachan"
                  ? "अॅपमधील थेट नमुना (Live Sample Preview)"
                  : "अॅपमधील दृश्य (Screenshot)"}
              </h2>
            </div>
            {page.slug === "path-tachan" ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-3 sm:p-5">
                <PathTachanLivePreview />
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                <img
                  src={page.screenshotUrl}
                  alt={page.screenshotAlt}
                  loading="lazy"
                  className="w-full h-auto max-h-[520px] object-contain mx-auto"
                />
              </div>
            )}
          </section>
        )}

        {/* YouTube Video Demo or Channel Link */}
        {page.youtubeId ? (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <PlayCircle className="size-5 text-red-600" />
                <h2 className="text-xl font-black text-slate-900 dark:text-white">
                  व्हिडिओ मार्गदर्शन (YouTube Demo)
                </h2>
              </div>
              <a
                href="https://www.youtube.com/@SGKBrainova"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-extrabold text-red-600 hover:underline"
              >
                @SGKBrainova YouTube चॅनेल पहा →
              </a>
            </div>
            <div className="relative w-full aspect-video rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-black">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${page.youtubeId}`}
                title={`${page.label} - SGK Brainova Video Guide`}
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="absolute inset-0 w-full h-full"
              />
            </div>
          </section>
        ) : (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <PlayCircle className="size-5 text-red-600" />
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  व्हिडिओ मार्गदर्शन पहा (YouTube)
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                {page.label} आणि SGK Brainova ॲपच्या सर्व टॅब्सचे डेमो व्हिडिओ आमच्या YouTube चॅनेलवर पहा.
              </p>
            </div>
            <a
              href="https://www.youtube.com/@SGKBrainova"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-black shadow-sm shrink-0 transition-colors"
            >
              <PlayCircle className="size-4" />
              <span>@SGKBrainova पहा</span>
            </a>
          </section>
        )}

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

        {/* Bottom Play Store CTA */}
        <section className="bg-gradient-to-r from-emerald-600 to-green-700 text-white rounded-3xl p-6 sm:p-8 shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-black">
              आजच SGK Brainova ॲप वापरून पहा!
            </h2>
            <p className="text-xs sm:text-sm text-emerald-50">
              Google Play Store वरून मोफत डाउनलोड करा आणि {page.label} टॅबचा वापर सुरू करा.
            </p>
          </div>
          <a
            href={PLAY_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white text-emerald-700 hover:bg-emerald-50 text-sm font-black shadow-sm shrink-0 transition-all active:scale-95"
          >
            <Download className="size-4" />
            <span>Play Store वरून डाउनलोड करा</span>
          </a>
        </section>

        {/* Internal Links to Other Features */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-lg font-black text-slate-900 dark:text-white">
              SGK Brainova मधील इतर शिक्षक विभाग पहा
            </h2>
            <Link
              to={"/blog" as any}
              className="text-xs font-extrabold text-orange-600 hover:underline inline-flex items-center gap-1"
            >
              <span>शिक्षकांसाठी उपयुक्त लेख (Blog)</span>
              <ArrowRight className="size-3" />
            </Link>
          </div>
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
