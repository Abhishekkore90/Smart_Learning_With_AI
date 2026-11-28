import { createFileRoute } from "@tanstack/react-router";
import { buildSeoHead, SeoFeatureLandingPage } from "@/components/seo/SeoFeatureLandingPage";

export const Route = createFileRoute("/path-tachan")({
  head: () => buildSeoHead("path-tachan"),
  component: () => <SeoFeatureLandingPage slug="path-tachan" />,
});
