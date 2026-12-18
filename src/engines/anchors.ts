// Coordinates are percentages of the uncropped canvas at selection time.
export function rotateRect(rect: number[], rotation: number) {
  let [x, y, w, h] = rect;
  const turns = ((rotation - rect[4] + 360) % 360) / 90;
  for (let n = 0; n < turns; n++) [x, y, w, h] = [100 - y - h, x, h, w];
  return [x, y, w, h];
}
export function matchesAnchor(text: string, reference: string) {
  const normalize = (s: string) => s.replace(/\s+/g, "");
  return !!reference.trim() && normalize(text).includes(normalize(reference));
}
