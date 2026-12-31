import type { Metadata } from "next";
import { BlocksPage } from "./blocks-page";

export const metadata: Metadata = { title: "Time blocks" };

export default function Page() {
  return <BlocksPage />;
}
