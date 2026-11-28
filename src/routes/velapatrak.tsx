import { createFileRoute } from "@tanstack/react-router";
import { buildSeoHead, SeoFeatureLandingPage } from "@/components/seo/SeoFeatureLandingPage";

export const Route = createFileRoute("/velapatrak")({
  head: () => buildSeoHead("velapatrak"),
  component: () => <SeoFeatureLandingPage slug="velapatrak" />,
});
