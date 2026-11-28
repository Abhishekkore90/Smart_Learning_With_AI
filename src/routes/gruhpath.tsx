import { createFileRoute } from "@tanstack/react-router";
import { buildSeoHead, SeoFeatureLandingPage } from "@/components/seo/SeoFeatureLandingPage";

export const Route = createFileRoute("/gruhpath")({
  head: () => buildSeoHead("gruhpath"),
  component: () => <SeoFeatureLandingPage slug="gruhpath" />,
});
