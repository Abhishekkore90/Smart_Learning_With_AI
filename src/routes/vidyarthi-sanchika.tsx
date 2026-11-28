import { createFileRoute } from "@tanstack/react-router";
import { buildSeoHead, SeoFeatureLandingPage } from "@/components/seo/SeoFeatureLandingPage";

export const Route = createFileRoute("/vidyarthi-sanchika")({
  head: () => buildSeoHead("vidyarthi-sanchika"),
  component: () => <SeoFeatureLandingPage slug="vidyarthi-sanchika" />,
});
