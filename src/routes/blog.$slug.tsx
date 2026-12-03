import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Calendar, Clock, Download, Home, CheckCircle2 } from "lucide-react";
import { Footer } from "@/components/Footer";
import { BLOG_POSTS, BLOG_POSTS_BY_SLUG } from "@/data/blogPostsData";
import { PLAY_STORE_URL } from "@/data/seoPagesData";

export const Route = createFileRoute("/blog/$slug")({
  head: ({ params }) => {
    const post = BLOG_POSTS_BY_SLUG[params.slug];
    if (!post) return {};
    const canonicalUrl = `https://sgkbrainova.com/blog/${post.slug}`;
    const articleSchema = {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: post.h1,
      description: post.description,
      datePublished: post.publishedDate,
      inLanguage: "mr",
      mainEntityOfPage: canonicalUrl,
      publisher: {
        "@type": "Organization",
        name: "SGK Brainova",
        url: "https://sgkbrainova.com",
      },
    };
    return {
      meta: [
        { title: post.title },
        { name: "description", content: post.description },
        { property: "og:title", content: post.title },
        { property: "og:description", content: post.description },
        { property: "og:url", content: canonicalUrl },
        { property: "og:type", content: "article" },
      ],
      links: [{ rel: "canonical", href: canonicalUrl }],
      scripts: [
        { type: "application/ld+json", children: JSON.stringify(articleSchema) },
      ],
    };
  },
  component: BlogPostPage,
});

function BlogPostPage() {
  const { slug } = Route.useParams();
  const post = BLOG_POSTS_BY_SLUG[slug];

  if (!post) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950">
        <main className="flex-1 pt-28 pb-16 px-4 max-w-3xl mx-auto text-center space-y-4">
          <h1 className="text-2xl font-black">लेख सापडला नाही</h1>
          <Link to={"/blog" as any} className="text-orange-600 font-bold underline">
            सर्व लेख पहा
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  const otherPosts = BLOG_POSTS.filter((p) => p.slug !== post.slug);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <main className="flex-1 pt-24 pb-16 px-4 sm:px-6 max-w-4xl mx-auto w-full space-y-8">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-bold text-slate-500 flex-wrap">
          <Link to="/" className="inline-flex items-center gap-1 hover:text-orange-600 transition-colors">
            <Home className="size-3.5" />
            <span>मुख्य पान</span>
          </Link>
          <span>/</span>
          <Link to={"/blog" as any} className="hover:text-orange-600 transition-colors">
            ब्लॉग
          </Link>
          <span>/</span>
          <span className="text-orange-600 truncate max-w-[220px] sm:max-w-none">{post.category}</span>
        </nav>

        <article className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-10 shadow-sm space-y-8">
          <header className="space-y-4 border-b border-slate-100 dark:border-slate-800 pb-6">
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

            <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white leading-tight">
              {post.h1}
            </h1>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {post.summary}
            </p>
          </header>

          <div className="space-y-8">
            {post.sections.map((sec, idx) => (
              <section key={idx} className="space-y-3">
                <h2 className="text-xl font-black text-slate-900 dark:text-white">
                  {sec.heading}
                </h2>
                {sec.paragraphs.map((p, pIdx) => (
                  <p key={pIdx} className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                    {p}
                  </p>
                ))}
                {sec.bullets && sec.bullets.length > 0 && (
                  <ul className="space-y-2 pt-1">
                    {sec.bullets.map((b, bIdx) => (
                      <li key={bIdx} className="flex items-start gap-2.5 text-sm sm:text-base text-slate-700 dark:text-slate-300">
                        <CheckCircle2 className="size-4 text-emerald-600 shrink-0 mt-1" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          <div className="pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3">
            <Link
              to={`/${post.relatedFeatureSlug}` as any}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-sm font-black shadow-md"
            >
              <span>{post.relatedFeatureLabel}</span>
              <ArrowRight className="size-4" />
            </Link>
            <a
              href={PLAY_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white text-sm font-black shadow-md"
            >
              <Download className="size-4" />
              <span>Play Store वरून ॲप डाउनलोड करा</span>
            </a>
          </div>
        </article>

        {otherPosts.length > 0 && (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
            <h2 className="text-lg font-black text-slate-900 dark:text-white">
              इतर उपयुक्त लेख वाचा
            </h2>
            <div className="grid gap-3">
              {otherPosts.map((op) => (
                <Link
                  key={op.slug}
                  to={`/blog/${op.slug}` as any}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 hover:bg-orange-50 dark:hover:bg-orange-950/30 border border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-3 transition-colors"
                >
                  <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    {op.h1}
                  </span>
                  <ArrowRight className="size-4 text-orange-600 shrink-0" />
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
