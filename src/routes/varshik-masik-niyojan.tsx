import { createFileRoute } from "@tanstack/react-router";
import { buildSeoHead, SeoFeatureLandingPage } from "@/components/seo/SeoFeatureLandingPage";

export const Route = createFileRoute("/varshik-masik-niyojan")({
  head: () => buildSeoHead("varshik-masik-niyojan"),
  component: () => <SeoFeatureLandingPage slug="varshik-masik-niyojan" />,
});
