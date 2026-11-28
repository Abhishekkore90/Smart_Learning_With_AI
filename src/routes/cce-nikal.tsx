import { createFileRoute } from "@tanstack/react-router";
import { buildSeoHead, SeoFeatureLandingPage } from "@/components/seo/SeoFeatureLandingPage";

export const Route = createFileRoute("/cce-nikal")({
  head: () => buildSeoHead("cce-nikal"),
  component: () => <SeoFeatureLandingPage slug="cce-nikal" />,
});
