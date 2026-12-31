import type { Metadata } from "next";
import { YearPage } from "./year-page";

export const metadata: Metadata = { title: "Year" };

export default function Page() {
  return <YearPage />;
}
