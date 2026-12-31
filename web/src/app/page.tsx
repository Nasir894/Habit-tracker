import { Suspense } from "react";
import { TodayPage } from "./today-page";

export default function Page() {
  return (
    <Suspense>
      <TodayPage />
    </Suspense>
  );
}
