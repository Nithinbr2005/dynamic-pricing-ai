import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PRODUCT_CATALOG } from "../src/data/productCatalog.js";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const expectedLabels = new Map([
  ["P0001", "Wireless Headphones"],
  ["P0002", "Smartphone"],
  ["P0003", "Laptop"],
  ["P0004", "Smartwatch"],
  ["P0005", "Bluetooth Speaker"],
  ["P0008", "Gaming Mouse"],
  ["P0011", "Tablet"],
  ["P0012", "Mechanical Keyboard"],
  ["P0014", "Digital Camera"],
  ["P0016", "Power Bank"],
]);

assert.equal(PRODUCT_CATALOG.length, expectedLabels.size, "Catalog must contain exactly 10 products.");
assert.deepEqual(
  new Map(PRODUCT_CATALOG.map(({ id, name }) => [id, name])),
  expectedLabels,
  "Product IDs and illustrative demo labels must match the requested mappings.",
);

for (const product of PRODUCT_CATALOG) {
  const imagePath = path.join(projectRoot, "public", product.image.replace(/^\//, ""));
  const imageStats = await stat(imagePath);
  const header = await readFile(imagePath).then((buffer) => buffer.subarray(0, 3));
  assert.ok(imageStats.size > 1_000, `${product.id} photo is missing or unexpectedly small.`);
  assert.deepEqual(header, Buffer.from([0xff, 0xd8, 0xff]), `${product.id} photo is not a JPEG.`);
  assert.ok(product.photoSource.startsWith("https://images.unsplash.com/"), `${product.id} needs a source URL.`);
}

const fallback = path.join(projectRoot, "public", "products", "fallback.svg");
assert.ok((await stat(fallback)).size > 100, "Fallback illustration is missing.");
console.log(`Verified ${PRODUCT_CATALOG.length} product mappings, JPEG assets, photo sources, and fallback.`);
