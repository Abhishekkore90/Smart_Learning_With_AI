import { createFileRoute } from "@tanstack/react-router";
import { buildSeoHead, SeoFeatureLandingPage } from "@/components/seo/SeoFeatureLandingPage";

export const Route = createFileRoute("/prashnapatrika")({
  head: () => buildSeoHead("prashnapatrika"),
  component: () => <SeoFeatureLandingPage slug="prashnapatrika" />,
});
