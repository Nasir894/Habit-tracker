import confetti from "canvas-confetti";

/** A burst of small squares in the year-grid colours, with gold for rewards. */
export function celebrate(big = false) {
  const style = getComputedStyle(document.documentElement);
  const colors = ["--level-2", "--level-3", "--level-4", "--reward"].map((name) =>
    style.getPropertyValue(name).trim(),
  );
  void confetti({
    particleCount: big ? 140 : 60,
    spread: big ? 100 : 70,
    startVelocity: big ? 42 : 32,
    origin: { y: 0.65 },
    shapes: ["square"],
    colors,
    disableForReducedMotion: true,
  });
}
