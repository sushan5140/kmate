import type { Metadata } from "next";
import { requireOnboarded, getReviewerGuest } from "@/lib/supabase/auth-server";
import { DecisionRadar } from "@/components/radar/decision-radar";

export const metadata: Metadata = {
  title: "Decision Radar — KMate",
  robots: { index: false, follow: false },
};

export default async function RadarPage() {
  const user = await requireOnboarded("/decision-radar");
  const guest = await getReviewerGuest();
  return <DecisionRadar key={guest ? "guest" : user.id} accountId={guest ? null : user.id} />;
}
