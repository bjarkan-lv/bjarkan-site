import { machine, programForPart } from "./toolpath";
const ENDPOINT =
  "https://script.google.com/macros/s/AKfycbxIQPuwk-dmBGU5bZDyybwu-3VOdw3UUrqohujHeZ3lWWAj0F_nrmpmCDoxJ3Z-TfPn/exec";

const menu = document.querySelector<HTMLButtonElement>(".menu")!;
const links = document.querySelector("nav")!;
function toggleMenu(open: boolean) {
  links.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
}
menu.onclick = () => toggleMenu(!links.classList.contains("open"));
document.addEventListener("click", (event) => {
  if (!menu.contains(event.target as Node)) toggleMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && links.classList.contains("open")) {
    toggleMenu(false);
    menu.focus();
  }
});

const form = document.querySelector<HTMLFormElement>("#rfq")!;
const message = document.querySelector("#msg")!;
const submit = form.querySelector("button")!;
function feedback(key: "msgOk" | "msgInvalid" | "msgFail") {
  message.classList.toggle("err", key !== "msgOk");
  message.textContent = form.dataset[key]!;
}

form.onsubmit = async (event) => {
  event.preventDefault();
  if (submit.disabled || form.website.value) return;
  if (!form.reportValidity()) {
    feedback("msgInvalid");
    return;
  }
  const fields = new FormData(form);
  fields.delete("consent");
  const data = {
    ...Object.fromEntries(fields),
    lang: document.documentElement.lang,
    page: location.href,
  };
  submit.disabled = true;
  message.textContent = "";
  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      body: JSON.stringify(data),
    });
    if (!response.ok)
      throw new Error("Quote request failed with HTTP " + response.status);
    const { result } = await response.json();
    if (result !== "ok") throw new Error("Quote request rejected: " + result);
    form.reset();
    feedback("msgOk");
  } catch (error) {
    console.error(error);
    feedback("msgFail");
  } finally {
    submit.disabled = false;
  }
};

const canvas = document.querySelector("canvas")!;
const ctx = canvas.getContext("2d")!;

const motion = matchMedia("(prefers-reduced-motion: no-preference)");
const operation = document.querySelector(".operation")!;
const latvian = document.documentElement.lang === "lv";
const stock = rectangle(-76, -48, 152, 96, 0);

const ink = "#232621";
const paper = "#e5e9ec";
const copper = "#c54d13";

function rectangle(x: number, y: number, w: number, h: number, radius: number) {
  const shape = new Path2D();
  shape.roundRect(x, y, w, h, radius);
  return shape;
}

function circle(x: number, y: number, radius: number) {
  const shape = new Path2D();
  shape.arc(x, y, radius, 0, Math.PI * 2);
  return shape;
}

const part = programForPart(latvian);
// Draft, seat the billet, then cut along the actual facing path.
const sketch = machine(part, 1).pockets;
const strokeDuration = (perimeter: number) => perimeter * 1.35 + 38;
const traceDuration = sketch.reduce(
  (sum, shape) => sum + strokeDuration(shape.perimeter),
  0,
);
const dropStart = traceDuration + 1650;
const dropDuration = 480;
const landing = dropStart + dropDuration;

const waveDuration = 430;
const cutStart = landing + waveDuration;
const smooth = (t: number) => t * t * (3 - 2 * t);
function drawBlueprint(
  elapsed: number,
  angle: number,
  tilt: number,
  baseY: number,
  impact: number,
) {
  ctx.save();
  ctx.translate(0, baseY);
  ctx.scale(1, tilt);
  ctx.rotate(angle);
  ctx.translate(0, 3);
  ctx.fillStyle = "#00000065";
  ctx.fillRect(-97, -71, 198, 150);

  // Distances are measured from the billet footprint in sheet coordinates.
  // The travelling crest reaches the free corners last, with more lift there.
  const moving = impact > 0 && impact < waveDuration;
  function lift(x: number, y: number) {
    if (!moving) return 0;
    const dx = Math.max(0, Math.abs(x) - 76);
    const dy = Math.max(0, Math.abs(y + 3) - 48);
    const distance = Math.hypot(dx, dy);
    if (distance === 0) return 0;
    const phase = clamp((impact - distance * 5.2) / 215);
    const amplitude = 1.1 + distance * 0.062 + Math.min(dx, dy) * 0.086;
    return (
      amplitude * smooth(clamp(distance / 12)) * Math.sin(Math.PI * phase) ** 2
    );
  }
  const upX = -Math.sin(angle) / tilt;
  const upY = -Math.cos(angle) / tilt;
  function point(x: number, y: number): [number, number] {
    const height = lift(x, y);
    return [x + height * upX, y + height * upY];
  }
  function edge(
    path: Path2D,
    x: number,
    y: number,
    endX: number,
    endY: number,
  ) {
    const steps = moving ? Math.ceil(Math.hypot(endX - x, endY - y) / 2) : 1;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      path.lineTo(...point(x + (endX - x) * t, y + (endY - y) * t));
    }
  }
  function outline(left: number, top: number, right: number, bottom: number) {
    const path = new Path2D();
    path.moveTo(...point(left, top));
    edge(path, left, top, right, top);
    edge(path, right, top, right, bottom);
    edge(path, right, bottom, left, bottom);
    edge(path, left, bottom, left, top);
    path.closePath();
    return path;
  }
  const sheet = outline(-99, -75, 99, 75);
  const blue = ctx.createLinearGradient(-99, -75, 99, 75);
  blue.addColorStop(0, "#204e7c");
  blue.addColorStop(1, "#123656");
  ctx.fillStyle = blue;
  ctx.fill(sheet);
  if (moving) {
    ctx.save();
    ctx.clip(sheet);
    // A soft highlight follows the same wave across the paper grain.
    const front = impact / 5.2;
    for (let i = 0; i < 16; i++) {
      const radius = front - i * 2;
      if (radius <= 0 || radius > 38) continue;
      ctx.strokeStyle =
        "rgba(170,215,255," + 0.09 * Math.sin((Math.PI * i) / 16) ** 2 + ")";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(
        -76 - radius,
        -51 - radius,
        152 + 2 * radius,
        96 + 2 * radius,
        radius,
      );
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.strokeStyle = "#bce3ff";
  ctx.lineWidth = 0.2;
  for (let i = -95; i <= 95; i += 5) {
    ctx.globalAlpha = i % 20 === 0 ? 0.34 : 0.14;
    const grid = new Path2D();
    grid.moveTo(...point(i, -75));
    edge(grid, i, -75, i, 75);
    if (Math.abs(i) < 75) {
      grid.moveTo(...point(-99, i));
      edge(grid, -99, i, 99, i);
    }
    ctx.stroke(grid);
  }
  ctx.globalAlpha = 0.78;
  ctx.stroke(outline(-95, -71, 95, 71));
  ctx.stroke(outline(22, 55, 95, 71));
  ctx.stroke(outline(61, 55, 95, 71));
  ctx.fillStyle = "#e1f3ff";
  ctx.font = "bold 6px monospace";
  ctx.fillText("BJARKAN", ...point(28, 65));
  ctx.font = "4.3px monospace";
  ctx.fillText("0412", ...point(68, 62));
  ctx.fillText("Al 6082", ...point(68, 68));
  ctx.translate(0, -3);
  ctx.globalAlpha = 1;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  // Draw the outside profile first, then the boss, recesses and bolt pattern.
  const strokes = [sketch[1], sketch[0], ...sketch.slice(2)];
  let start = 0;
  for (const [index, shape] of strokes.entries()) {
    const duration = strokeDuration(shape.perimeter);
    const amount = clamp((elapsed - start) / duration);
    if (amount === 0) break;
    ctx.setLineDash(
      amount === 1 ? [] : [amount * shape.perimeter, shape.perimeter + 1],
    );
    ctx.strokeStyle = "#f1fbff";
    ctx.lineWidth = index === 0 ? 0.74 : 0.53;
    ctx.stroke(shape.path);
    start += duration;
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = clamp((elapsed - traceDuration + 400) / 400);
  ctx.lineWidth = 0.27;
  ctx.strokeStyle = "#ace4ff";
  ctx.setLineDash([6, 1, 1, 1]);
  ctx.beginPath();
  ctx.moveTo(-72, 0);
  ctx.lineTo(16, 0);
  ctx.moveTo(-28, -43);
  ctx.lineTo(-28, 43);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#d2f3ff";
  ctx.font = "5px monospace";
  ctx.textAlign = "center";
  function dimension(half: number, text: string) {
    ctx.beginPath();
    ctx.moveTo(-half, 0);
    ctx.lineTo(half, 0);
    for (const x of [-half, half]) {
      ctx.moveTo(x, -3);
      ctx.lineTo(x, 7);
      ctx.moveTo(x - 1.6, 1.6);
      ctx.lineTo(x + 1.6, -1.6);
    }
    ctx.stroke();
    ctx.fillText(text, 0, -2);
  }
  ctx.save();
  ctx.translate(...point(0, -60));
  ctx.translate(0, 3);
  dimension(76, latvian ? "152,00" : "152.00");
  ctx.restore();
  ctx.save();
  ctx.translate(...point(85, -3));
  ctx.translate(0, 3);
  ctx.rotate(Math.PI / 2);
  dimension(48, latvian ? "96,00" : "96.00");
  ctx.restore();
  ctx.textAlign = "left";
  const calloutLift = lift(-69, 62);
  ctx.translate(upX * calloutLift, upY * calloutLift);
  ctx.fillText(latvian ? "Ø42 ±0,02" : "Ø42 ±0.02", -69, 65);
  ctx.beginPath();
  ctx.moveTo(-42, 14);
  ctx.lineTo(-74, 55);
  ctx.lineTo(-74, 67);
  ctx.lineTo(-38, 67);
  ctx.stroke();
  ctx.restore();
}

const scrub = document.querySelector<HTMLInputElement>(".scrub")!;
const messages = Array.from(document.querySelectorAll<HTMLElement>(".message"));
const replay = document.querySelector<HTMLButtonElement>(".replay")!;
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const cutDuration = 16800;
const duration = cutStart + cutDuration;
let elapsed = motion.matches ? 0 : duration;
let playing = motion.matches;
let previous: number | undefined;
function setPlaying(value: boolean) {
  playing = value;
  previous = undefined;
  replay.hidden = elapsed !== duration;
  schedule();
}
replay.onclick = () => {
  elapsed = 0;
  setPlaying(true);
};
scrub.oninput = () => {
  elapsed = (duration * scrub.valueAsNumber) / 1000;
  setPlaying(false);
};
scrub.onchange = () => setPlaying(motion.matches && elapsed < duration);
function showCopy(progress: number) {
  const chapter =
    smooth(clamp((progress - 0.2) / 0.065)) +
    smooth(clamp((progress - 0.76) / 0.065));
  messages.forEach((message, index) => {
    const offset = index - chapter;
    message.style.transform = "translateY(" + offset * 105 + "%)";
    message.style.opacity = String(clamp(1 - Math.abs(offset)));
    message.setAttribute("aria-hidden", String(index !== Math.round(chapter)));
  });
}

let rotation = -0.56;

let dragX: number | undefined;
let frame = 0;

let visible = true;

function draw(now: number) {
  frame = 0;
  const { width, height } = canvas.getBoundingClientRect();
  const ratio = Math.max(2, devicePixelRatio);
  if (
    canvas.width !== Math.round(width * ratio) ||
    canvas.height !== Math.round(height * ratio)
  ) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  ctx.resetTransform();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (playing) {
    if (previous !== undefined)
      elapsed = Math.min(duration, elapsed + now - previous);
    previous = now;
    if (elapsed === duration) setPlaying(false);
    else schedule();
  }
  const phase = (start: number, length: number) =>
    clamp((elapsed - start) / length);
  const progress = elapsed === duration ? 1 : phase(cutStart, cutDuration);
  showCopy(motion.matches ? progress : 0);
  scrub.value = String(Math.round((elapsed / duration) * 1000));
  scrub.style.setProperty("--cut", (elapsed / duration) * 100 + "%");
  const tilt = 0.68;
  const angle = rotation;
  const scale = Math.min(width / 260, height / 226);
  const depth = Math.sqrt(1 - tilt * tilt);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  ctx.setTransform(
    scale * ratio,
    0,
    0,
    scale * ratio,
    (width * ratio) / 2,
    (height * ratio) / 2 + scale * ratio,
  );
  // Orthographic projection, with Z measured from the plate's upper face.
  function project(x: number, y: number, z = 0): [number, number] {
    return [x * cos - y * sin, (x * sin + y * cos) * tilt + (5 - z) * depth];
  }
  function plane(path: Path2D, z: number) {
    const result = new Path2D();
    result.addPath(
      path,
      new DOMMatrix([cos, tilt * sin, -sin, tilt * cos, 0, (5 - z) * depth]),
    );
    return result;
  }
  function surface(path: Path2D, z: number, fill = paper, weight = 0.45) {
    const face = plane(path, z);
    ctx.fillStyle = fill;
    ctx.fill(face);
    ctx.lineWidth = weight;
    ctx.strokeStyle = ink;
    ctx.stroke(face);
  }
  function solid(path: Path2D, base: number, top: number) {
    // Closely spaced contours describe the exposed machined edges.
    for (let z = base; z < top && depth > 0.01; z += 0.85)
      surface(path, z, "#abb4bf", 0.25);
    surface(path, top);
  }
  const impact = elapsed - landing;
  const baseY = project(0, 0, -16)[1];
  const sheetTime = elapsed;
  drawBlueprint(sheetTime, angle, tilt, baseY, impact);
  const openings = new Path2D();
  const drop = phase(dropStart, dropDuration);
  const gap = 38 * (1 - drop * drop);
  function contactShadow(outline: Path2D) {
    ctx.save();
    const proximity = 1 - gap / 38;
    ctx.globalAlpha = drop * (0.12 + 0.32 * proximity);
    ctx.translate(0.6 + gap * 0.09, 1.1 + gap * 0.18);
    ctx.shadowColor = "#071728";
    ctx.shadowBlur = (1 + gap * 0.25) * scale * ratio;
    ctx.fillStyle = "#071728";
    ctx.fill(plane(outline, -16));
    ctx.restore();
  }
  function recess(path: Path2D, top: number, bottom: number) {
    ctx.save();
    surface(path, top, "#83909d");
    ctx.clip(plane(path, top));
    ctx.lineWidth = 0.19;
    for (let z = top; z > bottom && depth > 0.01; z -= 0.72)
      ctx.stroke(plane(path, z));
    if (bottom === -16) openings.addPath(path);
    else surface(path, bottom, "#c8d0d6", 0.3);
    ctx.restore();
  }
  if (elapsed < cutStart) {
    if (drop > 0) {
      ctx.save();
      contactShadow(stock);
      ctx.translate(0, -gap);
      ctx.globalAlpha = smooth(phase(dropStart, 220));
      solid(stock, -16, 7);
      ctx.restore();
    }
    operation.textContent =
      drop === 0
        ? latvian
          ? "Rasējums"
          : "Part drawing"
        : latvian
          ? "Alumīnija sagatave"
          : "Aluminium stock";
    return;
  }
  const { cutter, pockets, label } = machine(part, progress);
  const [face, profile, ...cavities] = pockets;
  contactShadow(profile?.bottom === -16 ? profile.path : stock);
  if (!face) solid(stock, -16, 7);
  else {
    if (profile && profile.bottom > -16) solid(stock, -16, profile.bottom);
    solid(profile?.path ?? stock, profile?.bottom ?? -16, face.bottom);
    solid(face.path, face.bottom, 7);
    for (const cavity of cavities) {
      recess(cavity.path, cavity.top, cavity.bottom);
    }
  }
  // Only the overlapping mouths of a through cut give a view of the paper.
  if (cavities.some((cavity) => cavity.bottom === -16)) {
    ctx.save();
    ctx.clip(plane(openings, 0));
    ctx.clip(plane(openings, -16));
    drawBlueprint(sheetTime, angle, tilt, baseY, impact);
    ctx.restore();
  }
  const caption =
    progress === 1 ? (latvian ? "Pārbaude" : "Inspection") : label;
  if (operation.textContent !== caption) operation.textContent = caption;
  if (progress < 1) {
    // Draw the flutes in the same section-line style as the part.
    const { x, y, z, radius } = cutter;
    const [cx, cy] = project(x, y, Math.max(z, 0));
    ctx.save();
    ctx.globalAlpha = Math.min(phase(cutStart, 150), (1 - progress) * 90);
    ctx.translate(cx, cy);
    {
      const length = (36 + Math.min(z, 0)) * depth;
      const tool = new Path2D();
      tool.moveTo(-radius, -length);
      tool.lineTo(-radius, 0);
      tool.ellipse(0, 0, radius, radius * tilt, 0, Math.PI, 0, true);
      tool.lineTo(radius, -length);
      tool.closePath();
      ctx.fillStyle = "#fce4cf";
      ctx.fill(tool);
      ctx.strokeStyle = copper;
      ctx.lineWidth = 0.5;
      ctx.stroke(tool);
      ctx.save();
      ctx.clip(tool);
      for (let i = 0; i < length + 20; i += radius * 1.5) {
        const offset = radius - i + ((progress * 800) % (radius * 1.5));
        ctx.beginPath();
        ctx.moveTo(-radius, offset + radius);
        ctx.quadraticCurveTo(0, offset + radius, radius, offset - radius);
        ctx.stroke();
      }
      ctx.restore();
      const holder = new Path2D();
      holder.moveTo(-12, -length - 22);
      holder.ellipse(0, -length - 22, 12, 6, 0, Math.PI, 2 * Math.PI);
      holder.lineTo(12, -length);
      holder.ellipse(0, -length, 12, 6, 0, 0, Math.PI);
      holder.closePath();
      ctx.fillStyle = paper;
      ctx.fill(holder);
      ctx.strokeStyle = ink;
      ctx.stroke(holder);
      for (const h of [0, 2, 14, 16, 18, 22]) {
        ctx.beginPath();
        ctx.ellipse(0, -length - h, 12, 6, 0, 0, Math.PI);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = copper;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, radius * tilt, 0, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }
}

function schedule() {
  if (visible && !frame) frame = requestAnimationFrame(draw);
}
new ResizeObserver(schedule).observe(canvas);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  previous = undefined;
  schedule();
}).observe(canvas);
document.addEventListener("visibilitychange", () => {
  previous = undefined;
});
motion.addEventListener("change", () => {
  elapsed = motion.matches ? 0 : duration;
  setPlaying(motion.matches);
});
setPlaying(playing);
canvas.onpointerdown = (event) => {
  canvas.setPointerCapture(event.pointerId);
  dragX = event.clientX;
};
canvas.onlostpointercapture = () => {
  dragX = undefined;
};
canvas.onpointermove = (event) => {
  if (dragX === undefined) return;
  rotation += (event.clientX - dragX) * 0.009;
  dragX = event.clientX;
  schedule();
};
canvas.onkeydown = (event) => {
  if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
  event.preventDefault();
  rotation += event.key === "ArrowLeft" ? -0.15 : 0.15;
  schedule();
};
