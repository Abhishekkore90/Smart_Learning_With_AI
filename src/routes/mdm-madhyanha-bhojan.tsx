import { createFileRoute } from "@tanstack/react-router";
import { buildSeoHead, SeoFeatureLandingPage } from "@/components/seo/SeoFeatureLandingPage";

export const Route = createFileRoute("/mdm-madhyanha-bhojan")({
  head: () => buildSeoHead("mdm-madhyanha-bhojan"),
  component: () => <SeoFeatureLandingPage slug="mdm-madhyanha-bhojan" />,
});
