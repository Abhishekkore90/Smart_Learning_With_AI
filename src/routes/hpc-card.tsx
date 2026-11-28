import { createFileRoute } from "@tanstack/react-router";
import { buildSeoHead, SeoFeatureLandingPage } from "@/components/seo/SeoFeatureLandingPage";

export const Route = createFileRoute("/hpc-card")({
  head: () => buildSeoHead("hpc-card"),
  component: () => <SeoFeatureLandingPage slug="hpc-card" />,
});
