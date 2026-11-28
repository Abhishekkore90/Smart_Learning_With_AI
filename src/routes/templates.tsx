import { createFileRoute } from "@tanstack/react-router";
import { buildSeoHead, SeoFeatureLandingPage } from "@/components/seo/SeoFeatureLandingPage";

export const Route = createFileRoute("/templates")({
  head: () => buildSeoHead("templates"),
  component: () => <SeoFeatureLandingPage slug="templates" />,
});
