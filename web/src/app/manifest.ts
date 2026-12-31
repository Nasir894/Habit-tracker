import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "2027 Habit Tracker",
    short_name: "Habits 2027",
    description: "Track your habits, plan your day and earn your rewards in 2027.",
    start_url: "/",
    display: "standalone",
    background_color: "#f2f6f4",
    theme_color: "#0b6b52",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
