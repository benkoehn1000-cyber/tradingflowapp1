import { createFileRoute } from "@tanstack/react-router";
import { HardPaywall } from "@/components/HardPaywall";
export const Route = createFileRoute("/paywall-preview")({ component: () => <HardPaywall /> });
