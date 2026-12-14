import Clipper from "clipper-lib";

type Point = [number, number];
type Cut = {
  label: string;
  points: Point[];
  radius: number;
  top: number;
  bottom: number;
  duration: number;
  lengths: number[];
};

const grid = 1000;
const integer = ([x, y]: Point) => ({
  X: Math.round(x * grid),
  Y: Math.round(y * grid),
});
const blank: Point[] = [
  [-76, -48],
  [76, -48],
  [76, 48],
  [-76, 48],
];
const tau = 2 * Math.PI;

function arc(x: number, y: number, r: number, start: number, end: number) {
  const count = Math.max(1, Math.ceil(Math.abs(end - start) * 10));
  return Array.from({ length: count + 1 }, (_, i): Point => {
    const angle = start + ((end - start) * i) / count;
    return [x + r * Math.cos(angle), y + r * Math.sin(angle)];
  });
}

// Raster both sides of the raised boss. Follow the tangent arcs between lanes.
function facingPath() {
  const points: Point[] = [];
  for (const side of [1, -1]) {
    const angles = [47, 32, 16, 0, -16, -32, -47].map((y) =>
      Math.asin((side * y) / 47),
    );
    angles.forEach((angle, i) => {
      const edge: Point = [side * 76, 47 * Math.sin(angle)];
      if (i % 2 === 0) {
        points.push(edge);
        const next = angles[i + 1] ?? angle;
        const turn = (a: number) => (side === 1 ? a : Math.PI - a);
        points.push(...arc(-28, 0, 47, turn(angle), turn(next)));
      } else points.push(edge);
    });
  }
  points.push(...arc(-28, 0, 47, Math.PI / 2, Math.PI / 2 + tau));
  return points;
}

function spiral(radius: number, turns: number) {
  const points: Point[] = [];
  for (let i = 0; i < turns * 52; i++) {
    const angle = (tau * i) / 52;
    const r = (radius * i) / (turns * 52);
    points.push([-28 + r * Math.cos(angle), r * Math.sin(angle)]);
  }
  return points.concat(arc(-28, 0, radius, 0, tau));
}

const plungeFraction = 0.09;
const retractFraction = 0.08;
export function programForPart(lv: boolean) {
  const cuts: Cut[] = [];
  function add(
    label: string,
    points: Point[],
    radius: number,
    top: number,
    bottom: number,
    duration: number,
  ) {
    const lengths = [0];
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i];
      lengths.push(
        lengths[i - 1] + Math.hypot(x - points[i - 1][0], y - points[i - 1][1]),
      );
    }
    cuts.push({ label, points, radius, top, bottom, duration, lengths });
  }
  add(lv ? "Virsmas frēzēšana" : "Face milling", facingPath(), 10, 7, 0, 27);
  const contour: Point[] = [];
  for (const [i, [x, y]] of [
    [69, 41],
    [-69, 41],
    [-69, -41],
    [69, -41],
  ].entries()) {
    contour.push(...arc(x, y, 12, (i * tau) / 4, ((i + 1) * tau) / 4));
  }
  contour.push(contour[0]);
  add(lv ? "Kontūras frēzēšana" : "Profiling", contour, 5, 0, -16, 7);
  add(
    lv ? "Kabatas frēzēšana" : "Pocket milling",
    [
      [23, -31],
      [56, -31],
      [56, -23],
      [23, -23],
      [23, -15],
      [56, -15],
      [56, -7],
      [23, -7],
      [23, -31],
      [56, -31],
      [56, -7],
    ],
    5,
    0,
    -8,
    12,
  );
  add(
    lv ? "Rievas frēzēšana" : "Slot milling",
    [
      [30, 21],
      [49, 21],
      ...arc(49, 21, 6, -Math.PI / 2, Math.PI / 2),
      ...arc(30, 21, 6, Math.PI / 2, Math.PI * 1.5),
      [49, 15],
    ],
    6,
    0,
    -16,
    8,
  );
  const drill = lv ? "Urbšana" : "Drilling";
  for (const point of [
    [66, 38],
    [66, -38],
    [-66, -38],
    [-66, 38],
  ] as Point[])
    add(drill, [point], 3.3, 0, -16, 4);

  // Pause with the spindle clear of the fourth mounting hole.
  const midpointIndex = cuts.length - 1;
  const midpointTime = cuts.reduce((sum, cut) => sum + cut.duration, 0);
  const bore = lv ? "Urbuma apstrāde" : "Bore milling";
  add(bore, spiral(20, 2), 6, 7, 1, 11);
  add(bore, spiral(15, 2), 6, 1, -16, 10);
  for (let i = 0; i < 8; i++) {
    const angle = (tau * (3 + i)) / 8;
    add(
      drill,
      [[-28 + 32 * Math.cos(angle), 32 * Math.sin(angle)]],
      2,
      7,
      -4,
      2,
    );
  }
  // End the opening on the first return to the outside edge of the stock.
  const face = cuts[0];
  const turn = face.points.findIndex(([x], index) => index > 0 && x === 76);
  if (turn < 0) throw new Error("Facing path has no return to the right edge");
  const sweep = face.lengths[turn] / face.lengths[face.lengths.length - 1];
  const firstPass =
    (face.duration *
      (plungeFraction + sweep * (1 - plungeFraction - retractFraction))) /
    (2 * midpointTime);
  return {
    firstPass,
    cuts,
    midpointIndex,
    midpointTime,
    total: cuts.reduce((sum, cut) => sum + cut.duration, 0),
  };
}

// Offset only the travelled centreline. The swept area is either a cavity
// or the material to subtract from the stock outline.
function swept(points: Point[], radius: number, external: boolean) {
  const outline = new Path2D();
  const offset = new Clipper.ClipperOffset(2, 35);
  offset.AddPath(
    points.map(integer),
    Clipper.JoinType.jtRound,
    Clipper.EndType.etOpenRound,
  );
  const grooves: Clipper.Paths = [];
  offset.Execute(grooves, radius * grid);
  const result: Clipper.Paths = [];
  if (external) {
    const clip = new Clipper.Clipper();
    clip.AddPath(blank.map(integer), Clipper.PolyType.ptSubject, true);
    clip.AddPaths(grooves, Clipper.PolyType.ptClip, true);
    if (!clip.Execute(Clipper.ClipType.ctDifference, result))
      throw new Error("Stock subtraction failed");
  } else result.push(...grooves);
  let perimeter = 0;
  for (const path of result) {
    outline.moveTo(path[0].X / grid, path[0].Y / grid);
    let previous = path[path.length - 1];
    for (const point of path) {
      perimeter +=
        Math.hypot(point.X - previous.X, point.Y - previous.Y) / grid;
      outline.lineTo(point.X / grid, point.Y / grid);
      previous = point;
    }
    outline.closePath();
  }
  return { path: outline, perimeter };
}

function travel(cut: Cut, fraction: number) {
  const { points, lengths } = cut;
  if (fraction <= 0) return [points[0]];
  if (fraction >= 1 || points.length === 1) return points;
  const distance = lengths[lengths.length - 1] * fraction;
  const i = lengths.findIndex((length) => length >= distance);
  const f = (distance - lengths[i - 1]) / (lengths[i] - lengths[i - 1]);
  const [x, y] = points[i - 1];
  const tip: Point = [x + (points[i][0] - x) * f, y + (points[i][1] - y) * f];
  return [...points.slice(0, i), tip];
}

const completed = new Map<Cut, ReturnType<typeof swept>>();
export function machine(
  program: ReturnType<typeof programForPart>,
  progress: number,
) {
  const { cuts, midpointIndex, midpointTime, total } = program;
  const pockets: {
    path: Path2D;
    perimeter: number;
    top: number;
    bottom: number;
  }[] = [];
  // Give each scroll half the timeline regardless of the number of cuts.
  let time =
    progress <= 0.5
      ? progress * 2 * midpointTime
      : midpointTime + (progress * 2 - 1) * (total - midpointTime);
  let cutter = { x: 76, y: 47, z: 24, radius: 10 };
  let label = cuts[0].label;
  for (const [i, cut] of cuts.entries()) {
    const { points, radius, top, bottom, duration } = cut;
    const t = Math.min(1, time / duration);
    const [startX, startY] = points[0];
    const drill = points.length === 1;
    const approach = i === 0 ? 0 : drill ? 0.4 : 0.1;
    const plunge = drill ? 0.36 : plungeFraction;
    const retract = drill ? 0.24 : retractFraction;
    label = cut.label;
    if (t < approach) {
      const blend = t / approach;
      const ease = blend * blend * (3 - 2 * blend);
      cutter.x += (startX - cutter.x) * ease;
      cutter.y += (startY - cutter.y) * ease;
      cutter.z += (24 - cutter.z) * ease;
      cutter.radius += (radius - cutter.radius) * ease;
      break;
    }
    const feed = Math.min(1, (t - approach) / plunge);
    const lift = Math.max(0, (t - 1 + retract) / retract);
    const z = 24 + (bottom - 24) * feed;
    const fraction = drill
      ? 0
      : (t - approach - plunge) / (1 - approach - plunge - retract);
    const path = travel(cut, fraction);
    const [x, y] = path[path.length - 1];
    const clearance = i === midpointIndex ? 32 : 24;
    cutter = { x, y, z: z + (clearance - bottom) * lift, radius };
    if (z < top) {
      const finished = drill || fraction >= 1;
      const shape =
        (finished && completed.get(cut)) || swept(path, radius, i < 2);
      if (finished) completed.set(cut, shape);
      pockets.push({ ...shape, top, bottom: z });
    }
    if (time <= duration) break;
    time -= duration;
  }
  return { cutter, pockets, label };
}
