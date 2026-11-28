import { createFileRoute } from "@tanstack/react-router";
import { buildSeoHead, SeoFeatureLandingPage } from "@/components/seo/SeoFeatureLandingPage";

export const Route = createFileRoute("/digital-school-software")({
  head: () => buildSeoHead("digital-school-software"),
  component: () => <SeoFeatureLandingPage slug="digital-school-software" />,
});
