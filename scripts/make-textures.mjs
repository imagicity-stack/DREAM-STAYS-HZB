// Builds the two neutral placeholder assets. Run only if you want to change them.
import { writeFileSync } from "node:fs";
import { contours } from "d3-contour";
import sharp from "sharp";

const W = 96, H = 60, S = 12;
const hill = (x, y, cx, cy, sx, sy, h) => h * Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
const values = [];
for (let j = 0; j < H; j++)
  for (let i = 0; i < W; i++)
    values.push(
      hill(i, j, 26, 34, 17, 13, 1) + hill(i, j, 70, 22, 15, 17, 0.86) + hill(i, j, 52, 58, 24, 9, 0.6) + hill(i, j, 4, 4, 14, 12, 0.5) +
      0.05 * Math.sin(i / 5) * Math.cos(j / 4) + 0.03 * Math.sin((i + j) / 3),
    );
const f = (n) => Math.round(n * S);
const paths = contours().size([W, H]).smooth(true).thresholds(Array.from({ length: 17 }, (_, i) => 0.1 + i * 0.055))(values)
  .flatMap((c) => c.coordinates.flatMap((p) => p.map((ring) => ring)))
  .filter((r) => r.length > 14)
  .map((r) => "M" + r.filter((_, i) => i % 2 === 0).map(([x, y]) => `${f(x)} ${f(y)}`).join("L") + "Z").join("");
writeFileSync("public/images/contours.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="12 12 ${(W - 2) * S} ${(H - 2) * S}" preserveAspectRatio="xMidYMid slice"><path d="${paths}" fill="none" stroke="#000" stroke-width="1.4" stroke-linejoin="round"/></svg>`);

const N = 160;
const px = Buffer.alloc(N * N * 4);
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const weave = (x % 4 < 2) === (y % 4 < 2) ? 14 : -10;
  const v = 128 + weave + (rand() - 0.5) * 90;
  const o = (y * N + x) * 4;
  px[o] = px[o + 1] = px[o + 2] = v; px[o + 3] = 38;
}
await sharp(px, { raw: { width: N, height: N, channels: 4 } }).webp({ quality: 60 }).toFile("public/images/linen.webp");
