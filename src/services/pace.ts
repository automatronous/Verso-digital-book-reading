// Count only forward, same-section turns. Reject quick skims and unattended pages.
export function pageSample(words: number, elapsed: number) {
  const speed = (words * 60000) / elapsed;
  return words >= 40 &&
    elapsed >= 12000 &&
    elapsed <= 120000 &&
    speed >= 50 &&
    speed <= 650
    ? Math.round(speed)
    : null;
}
export function estimate(samples: number[]) {
  if (samples.length < 5) return null;
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}
