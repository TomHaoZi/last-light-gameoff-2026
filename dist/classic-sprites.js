// Native-size views into the Cycles contact sheet. Clipping uses integer pixel
// boundaries even when the world is moving between physics ticks.
export const CELLS = {
  before: [0, 0, 480, 270],
  after: [480, 0, 480, 270],
  desk: [0, 270, 175, 135],
  doors: [176, 270, 134, 154],
  pail: [311, 270, 188, 124],
  governor: [500, 270, 183, 161],
  papers: [684, 270, 105, 58],
  call: [790, 270, 33, 139],
  cage: [824, 270, 56, 122],
  clock: [881, 270, 77, 177],
  crane: [0, 448, 187, 219],
  tank: [188, 448, 81, 224],
  plant: [270, 448, 83, 235]
};
let sheet;
if (typeof Image !== 'undefined') {
  sheet = new Image();
  sheet.src = new URL('./classic-castings.png', import.meta.url).href;
}
export function readySheet(a) {
  const atlas = a.sheet || sheet;
  return atlas && atlas.complete && atlas.naturalWidth === 960 ? atlas : null;
}
export function casting(a, key, x, y, w, h, from = 0, until = 1) {
  const atlas = readySheet(a);
  if (!atlas) return false;
  const [left, top, width, height] = CELLS[key];
  const cut = Math.round(width * from),
    span = Math.round(width * until) - cut;
  if (span <= 0) return true;
  a.c.drawImage(
    atlas,
    left + cut,
    top,
    span,
    height,
    Math.round(x),
    Math.round(y),
    Math.round(w ?? span),
    Math.round(h ?? height)
  );
  return true;
}
