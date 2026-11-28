import { createFileRoute } from "@tanstack/react-router";
import { buildSeoHead, SeoFeatureLandingPage } from "@/components/seo/SeoFeatureLandingPage";

export const Route = createFileRoute("/masik-sabha")({
  head: () => buildSeoHead("masik-sabha"),
  component: () => <SeoFeatureLandingPage slug="masik-sabha" />,
});
