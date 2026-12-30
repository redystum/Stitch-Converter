import { expect, test } from "bun:test";
import "./core.js";

const { sampleCell, clusterColors } = globalThis.StitchCore;

function makeImage(width, height, colorAt) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data.set(colorAt(x, y), (y * width + x) * 4);
  return { data, width, height };
}
const geo = { offsetX: 0, offsetY: 0, cellW: 10, cellH: 10 };

test("sampling ignores grid lines and dark symbols", () => {
  const image = makeImage(10, 10, (x, y) => {
    if (x === 0 || y === 0 || x === 9 || y === 9) return [0, 0, 80, 255];
    if (x === y) return [0, 0, 0, 255];
    return [200, 40, 50, 255];
  });
  expect(sampleCell(image, geo, 0, 0, 0.6, 0.3)).toEqual([200, 40, 50]);
});

test("cells smaller than a pixel still get a colour", () => {
  const image = makeImage(4, 4, () => [9, 8, 7, 255]);
  expect(sampleCell(image, { ...geo, cellW: 1, cellH: 1 }, 2, 2, 0.3, 0.6)).toEqual([9, 8, 7]);
});

test("off-image and transparent cells are empty", () => {
  const image = makeImage(10, 10, () => [0, 0, 0, 0]);
  expect(sampleCell(image, geo, 0, 0, 0.6, 0.3)).toBeNull();
  expect(sampleCell(image, geo, 5, 5, 0.6, 0.3)).toBeNull();
  expect(sampleCell(image, geo, -2, 0, 0.6, 0.3)).toBeNull();
});

test("cluster colour is the mean of its members, not the first one seen", () => {
  const { clusters, assignments } = clusterColors([[100, 0, 0], [110, 0, 0], [110, 0, 0], null, [0, 0, 200]], 20);
  expect(clusters).toEqual([{ r: 107, g: 0, b: 0, count: 3 }, { r: 0, g: 0, b: 200, count: 1 }]);
  expect(assignments).toEqual([0, 0, 0, -1, 1]);
});

test("clustering does not depend on scan order", () => {
  const colors = Array.from({ length: 300 }, (_, i) => [(i * 37) % 256, (i * 91) % 256, (i * 13) % 256]);
  expect(clusterColors([...colors].reverse(), 30).clusters).toEqual(clusterColors(colors, 30).clusters);
});

test("no colours gives no clusters", () => {
  expect(clusterColors([null], 20)).toEqual({ clusters: [], assignments: [-1] });
});
