import { createFileRoute } from "@tanstack/react-router";
import { buildSeoHead, SeoFeatureLandingPage } from "@/components/seo/SeoFeatureLandingPage";

export const Route = createFileRoute("/shikshak-sanchika")({
  head: () => buildSeoHead("shikshak-sanchika"),
  component: () => <SeoFeatureLandingPage slug="shikshak-sanchika" />,
});
