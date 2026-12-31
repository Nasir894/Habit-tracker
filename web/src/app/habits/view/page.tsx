import type { Metadata } from "next";
import { Suspense } from "react";
import { HabitPage } from "./habit-page";

export const metadata: Metadata = { title: "Habit" };

/** Uses ?id= rather than a path per habit, so this stays one static page that works offline. */
export default function Page() {
  return (
    <Suspense>
      <HabitPage />
    </Suspense>
  );
}
