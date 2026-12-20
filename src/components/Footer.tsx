import { Link } from "@tanstack/react-router";
import { Sparkles, Globe, Mail, MapPin, Phone } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import { DICTIONARY } from "@/lib/translations";
import { SEO_PAGES } from "@/data/seoPagesData";
import logoImg from "@/assets/logo.jpeg";

function WhatsAppIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

function YouTubeIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  );
}

export function Footer() {
  const { lang } = useLanguage();
  const t = DICTIONARY[lang] as any;

  return (
    <footer className="bg-footer-bg text-footer-text py-16 px-6 relative overflow-hidden border-t border-white/10">
      <div className="max-w-7xl mx-auto relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-12">
          {/* Brand */}
          <div className="space-y-6">
            <Link to="/" className="flex items-center gap-3.5 group">
              <div className="relative">
                <img
                  src={logoImg}
                  alt="SGK Brainova Logo"
                  className="size-10 rounded-2xl object-cover group-hover:rotate-[10deg] transition-all duration-500"
                />
              </div>
              <div className="flex flex-col">
                <span className="font-black text-xl tracking-tighter text-footer-heading leading-none">
                  SGK Brainova
                </span>
                <span className="text-[8px] font-bold tracking-[0.2em] text-primary-light uppercase mt-1">
                  Smart Learning With AI
                </span>
              </div>
            </Link>
            <p className="text-sm text-footer-text opacity-85 leading-relaxed max-w-xs">
              {t.footer_desc}
            </p>
            <div className="flex items-center gap-4">
              <a
                href="https://chat.whatsapp.com/IUcC4XskSSQF8dFpQWUMb4?s=sh&p=a&mlu=4&ilr=4"
                target="_blank"
                rel="noopener noreferrer"
                title="Join WhatsApp Group"
                aria-label="Join WhatsApp Group"
                className="size-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-[#25D366] hover:border-[#25D366] hover:text-white transition-all text-[#25D366] group shadow-sm"
              >
                <WhatsAppIcon className="size-5 fill-current group-hover:scale-110 transition-transform" />
              </a>
              <a
                href="https://www.youtube.com/@SGKBrainova"
                target="_blank"
                rel="noopener noreferrer"
                title="SGK Brainova YouTube Channel"
                aria-label="SGK Brainova YouTube Channel"
                className="size-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-[#FF0000] hover:border-[#FF0000] hover:text-white transition-all text-[#FF0000] group shadow-sm"
              >
                <YouTubeIcon className="size-5 group-hover:scale-110 transition-transform" />
              </a>
              <a
                href="https://www.facebook.com/sgkbrainova"
                target="_blank"
                rel="noopener noreferrer"
                title="SGK Brainova Facebook"
                aria-label="SGK Brainova Facebook"
                className="size-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-[#1877F2] hover:border-[#1877F2] hover:text-white transition-all text-[#1877F2] group shadow-sm text-xs font-black"
              >
                f
              </a>
              <a
                href="https://www.instagram.com/sgkbrainova"
                target="_blank"
                rel="noopener noreferrer"
                title="SGK Brainova Instagram"
                aria-label="SGK Brainova Instagram"
                className="size-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-pink-600 hover:border-pink-600 hover:text-white transition-all text-pink-400 group shadow-sm text-xs font-black"
              >
                IG
              </a>
              <a
                href="https://sgkbrainova.com"
                target="_blank"
                rel="noopener noreferrer"
                title="SGK Brainova Website"
                aria-label="SGK Brainova Website"
                className="size-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-primary-light hover:border-primary-light hover:text-white transition-all text-footer-text"
              >
                <Globe className="size-4" />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-6">
            <h4 className="text-sm font-black text-footer-heading uppercase tracking-widest">
              {t.footer_platform}
            </h4>
            <ul className="space-y-3">
              {[
                { label: t.footer_home, to: "/" },
                { label: t.footer_about, to: "/about" },
                { label: t.footer_courses, to: "/courses" },
                { label: "ब्लॉग व लेख (Blog)", to: "/blog" },
                { label: t.footer_contact, to: "/contact" },
              ].map((link, i) => (
                <li key={i}>
                  <Link
                    to={link.to}
                    className="text-sm text-footer-text hover:text-primary-light transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div className="space-y-6">
            <h4 className="text-sm font-black text-footer-heading uppercase tracking-widest">
              {t.footer_contact_title}
            </h4>
            <ul className="space-y-4">
              <li className="flex items-start gap-3 text-sm text-footer-text opacity-90">
                <MapPin className="size-5 text-primary-light shrink-0" />
                <span>145/A, 194/A/2, PL NO 100, SHREE CAPITAL-2, WARNALI, WILLINGDON COLLEGE SANGLI, MIRAJ, SANGLI, MAHARASHTRA - 416415</span>
              </li>
              <li className="flex items-center gap-3 text-sm text-footer-text opacity-90">
                <Phone className="size-5 text-primary-light shrink-0" />
                <span>9730784233</span>
              </li>
              <li className="flex items-center gap-3 text-sm text-footer-text opacity-90">
                <Mail className="size-5 text-primary-light shrink-0" />
                <span>sgkbrainova@gmail.com</span>
              </li>
            </ul>
          </div>

          {/* Newsletter */}
          <div className="space-y-6">
            <h4 className="text-sm font-black text-footer-heading uppercase tracking-widest">
              {t.footer_newsletter}
            </h4>
            <p className="text-sm text-footer-text opacity-90">{t.footer_newsletter_desc}</p>
            <div className="flex items-center gap-2">
              <input
                type="email"
                placeholder={t.footer_email_placeholder}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-primary-light transition-colors"
              />
              <button className="bg-button-gradient text-white px-4 py-3 rounded-xl font-bold hover:bg-button-hover transition-colors">
                <Sparkles className="size-5" />
              </button>
            </div>
          </div>
        </div>

        <div className="pt-8 pb-8 border-t border-white/10">
          <h4 className="text-xs font-black text-footer-heading uppercase tracking-widest mb-4">
            शिक्षक व शाळा विभाग (Quick Guides)
          </h4>
          <div className="flex flex-wrap gap-2">
            {SEO_PAGES.map((p) => (
              <Link
                key={p.slug}
                to={`/${p.slug}` as any}
                className="text-xs text-footer-text/90 hover:text-primary-light bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-1.5 rounded-lg transition-colors"
              >
                {p.label}
              </Link>
            ))}
          </div>
        </div>

        <div className="pt-8 border-t border-white/10 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-footer-text opacity-60 font-medium">
          <p>
            © {new Date().getFullYear()} SGK Brainova Smart Learning With AI.{" "}
            {t.footer_copyright}
          </p>
          <div className="flex items-center gap-6">
            <Link to="/privacy-policy" className="hover:text-footer-heading transition-colors">
              {t.footer_privacy}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
