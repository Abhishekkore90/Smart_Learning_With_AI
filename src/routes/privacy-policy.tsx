import { createFileRoute, Link } from "@tanstack/react-router";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ShieldCheck, ArrowLeft, Mail, Globe } from "lucide-react";

export const Route = createFileRoute("/privacy-policy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — SGK Brainova Smart Learning With AI" },
      {
        name: "description",
        content:
          "Privacy Policy for SGK Brainova Smart Learning With AI website and mobile application.",
      },
    ],
  }),
  component: PrivacyPolicyPage,
});

function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Header />

      <main className="flex-1 pt-24 pb-16 px-4 sm:px-6 max-w-4xl mx-auto w-full space-y-6">
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition-all shadow-xs"
        >
          <ArrowLeft className="size-4 text-indigo-600" />
          <span>Back to Home</span>
        </Link>

        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-gradient-to-r from-indigo-700 via-blue-700 to-purple-800 p-6 sm:p-10 text-white space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-blue-100 text-xs font-bold uppercase tracking-wider">
              <ShieldCheck className="size-4" />
              <span>Legal &amp; Privacy</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
              Privacy Policy
            </h1>
            <p className="text-xs sm:text-sm text-blue-100 font-medium">
              SGK Brainova Smart Learning With AI • Last Updated: December 2026
            </p>
          </div>

          <div className="p-6 sm:p-10 space-y-6 text-slate-700 text-sm leading-relaxed">
            <section className="space-y-2">
              <h2 className="text-lg font-black text-slate-900">1. Introduction</h2>
              <p>
                Welcome to <strong>SGK Brainova Smart Learning With AI</strong> (available at{" "}
                <a
                  href="https://sgkbrainova.com"
                  className="text-indigo-600 font-semibold hover:underline"
                >
                  https://sgkbrainova.com
                </a>{" "}
                and our Android mobile application). We respect your privacy and are committed to
                protecting the personal information of teachers, students, parents, and school
                administrators who use our platform.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-black text-slate-900">
                2. Information We Collect
              </h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  <strong>Account Information:</strong> Name, email address, phone number, role
                  (teacher, student, or administrator), and school details (school name, kendra,
                  taluka, district, UDISE code) provided during registration or profile setup.
                </li>
                <li>
                  <strong>Educational &amp; Academic Data:</strong> Homework submissions, MCQ quiz
                  responses, CCE marks, attendance, teaching records, and uploaded documents (PDFs,
                  Word documents, images) created or managed within the platform.
                </li>
                <li>
                  <strong>Technical &amp; Device Data:</strong> Basic device/browser information,
                  session state, and error logs needed to keep the service reliable and secure.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-black text-slate-900">
                3. How We Use Your Information
              </h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>To provide and personalize daily homework, MCQ quizzes, CCE records, and evaluation tools.</li>
                <li>To authenticate users and sync school/teacher profiles securely across devices.</li>
                <li>To generate printable PDFs, progress cards, and academic reports requested by teachers or schools.</li>
                <li>To process module subscriptions and provide customer support.</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-black text-slate-900">
                4. Data Storage &amp; Third-Party Services
              </h2>
              <p>
                We use trusted cloud infrastructure including Google Firebase (Authentication and
                Firestore) and cloud file storage to store account records and educational materials
                securely. We do <strong>not</strong> sell or rent your personal data to third
                parties.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-black text-slate-900">
                5. Children&apos;s &amp; Student Privacy
              </h2>
              <p>
                Our platform is designed for schools, teachers, and students. Student academic
                records are used strictly for educational purposes under school/teacher or parental
                supervision, and we do not display third-party behavioral advertising to students.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-black text-slate-900">
                6. Data Retention &amp; Account Deletion
              </h2>
              <p>
                You may request access to, correction of, or deletion of your account and associated
                personal data at any time by contacting us at{" "}
                <a
                  href="mailto:sgkbrainova@gmail.com"
                  className="text-indigo-600 font-semibold hover:underline"
                >
                  sgkbrainova@gmail.com
                </a>
                .
              </p>
            </section>

            <section className="space-y-2 pt-2 border-t border-slate-100">
              <h2 className="text-lg font-black text-slate-900">7. Contact Us</h2>
              <p>
                If you have any questions about this Privacy Policy or our data practices, please
                contact us:
              </p>
              <div className="flex flex-col sm:flex-row gap-3 pt-1 text-xs font-bold text-slate-700">
                <a
                  href="mailto:sgkbrainova@gmail.com"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-indigo-300"
                >
                  <Mail className="size-4 text-indigo-600" />
                  <span>sgkbrainova@gmail.com</span>
                </a>
                <a
                  href="https://sgkbrainova.com"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-indigo-300"
                >
                  <Globe className="size-4 text-indigo-600" />
                  <span>https://sgkbrainova.com</span>
                </a>
              </div>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
