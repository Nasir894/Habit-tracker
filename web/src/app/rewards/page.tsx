import type { Metadata } from "next";
import { RewardsPage } from "./rewards-page";

export const metadata: Metadata = { title: "Rewards" };

export default function Page() {
  return <RewardsPage />;
}
