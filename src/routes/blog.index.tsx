import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Calendar, Clock, Download, Home } from "lucide-react";
import { Footer } from "@/components/Footer";
import { BLOG_POSTS } from "@/data/blogPostsData";
import { PLAY_STORE_URL } from "@/data/seoPagesData";

export const Route = createFileRoute("/blog/")({
  head: () => ({
    meta: [
      {
        title: "शिक्षकांसाठी उपयुक्त लेख व मार्गदर्शन (Blog) | SGK Brainova",
      },
      {
        name: "description",
        content:
          "मासिक सभा इतिवृत्त, SQAAF 128 मानके, CCE निकाल, पाठ टाचण आणि शाळा व्यवस्थापनावर आधारित मराठी मार्गदर्शनपर लेख.",
      },
      {
        property: "og:title",
        content: "शिक्षकांसाठी उपयुक्त लेख व मार्गदर्शन (Blog) | SGK Brainova",
      },
      {
        property: "og:url",
        content: "https://sgkbrainova.com/blog",
      },
    ],
    links: [{ rel: "canonical", href: "https://sgkbrainova.com/blog" }],
  }),
  component: BlogIndexPage,
});

function BlogIndexPage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <main className="flex-1 pt-24 pb-16 px-4 sm:px-6 max-w-4xl mx-auto w-full space-y-8">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-bold text-slate-500">
          <Link to="/" className="inline-flex items-center gap-1 hover:text-orange-600 transition-colors">
            <Home className="size-3.5" />
            <span>मुख्य पान</span>
          </Link>
          <span>/</span>
          <span className="text-orange-600">ब्लॉग व लेख</span>
        </nav>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-10 shadow-sm space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-50 dark:bg-orange-950/50 border border-orange-200 dark:border-orange-800 text-orange-700 dark:text-orange-300 text-xs font-extrabold">
            <BookOpen className="size-3.5" />
            <span>SGK Brainova ब्लॉग</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
            शिक्षक व शाळांसाठी उपयुक्त मार्गदर्शनपर लेख
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            CCE निकाल, SQAAF १२८ मानके, मासिक सभा इतिवृत्त, पाठ टाचण आणि डिजिटल शाळा व्यवस्थापनाविषयी सविस्तर माहिती व सोप्या पायऱ्या येथे वाचा.
          </p>
        </section>

        <div className="grid gap-6">
          {BLOG_POSTS.map((post) => (
            <article
              key={post.slug}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4 hover:border-orange-300 dark:hover:border-orange-700 transition-colors"
            >
              <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-500">
                <span className="px-2.5 py-1 rounded-full bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300">
                  {post.category}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="size-3.5" />
                  {post.publishedDate}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3.5" />
                  {post.readTime}
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                <Link
                  to={`/blog/${post.slug}` as any}
                  className="hover:text-orange-600 transition-colors"
                >
                  {post.h1}
                </Link>
              </h2>

              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                {post.summary}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  to={`/blog/${post.slug}` as any}
                  className="inline-flex items-center gap-1.5 text-sm font-black text-orange-600 hover:text-orange-700"
                >
                  <span>संपूर्ण लेख वाचा</span>
                  <ArrowRight className="size-4" />
                </Link>
                <Link
                  to={`/${post.relatedFeatureSlug}` as any}
                  className="text-xs font-bold text-slate-500 hover:text-emerald-600 underline"
                >
                  {post.relatedFeatureLabel}
                </Link>
              </div>
            </article>
          ))}
        </div>

        <section className="bg-gradient-to-r from-emerald-600 to-green-700 text-white rounded-3xl p-6 sm:p-8 shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-black">
              SGK Brainova ॲप आजच डाउनलोड करा
            </h2>
            <p className="text-xs sm:text-sm text-emerald-50">
              वेळापत्रक, पाठ टाचण, CCE निकाल, HPC Card आणि SQAAF एकाच ॲपमध्ये!
            </p>
          </div>
          <a
            href={PLAY_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white text-emerald-700 hover:bg-emerald-50 text-sm font-black shadow-sm shrink-0"
          >
            <Download className="size-4" />
            <span>Play Store वर पहा</span>
          </a>
        </section>
      </main>
      <Footer />
    </div>
  );
}
