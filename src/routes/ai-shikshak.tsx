import { createFileRoute } from "@tanstack/react-router";
import { buildSeoHead, SeoFeatureLandingPage } from "@/components/seo/SeoFeatureLandingPage";

export const Route = createFileRoute("/ai-shikshak")({
  head: () => buildSeoHead("ai-shikshak"),
  component: () => <SeoFeatureLandingPage slug="ai-shikshak" />,
});
