import test from "node:test";
import assert from "node:assert/strict";
import { memoryOptions, nextSortOrder, priceOptions, sortByPrice } from "../src/features/inventory/utils/catalogOptions.ts";

test("price options are rounded steps formatted as $1,000 within the catalog range", () => {
  const options = priceOptions([12999, 89999]);
  assert.deepEqual(options[0], { value: "10000", label: "$10,000" });
  assert.deepEqual(options.at(-1), { value: "90000", label: "$90,000" });
  assert.equal(options.length, 17);
  assert.ok(options.every((o) => Number(o.value) % 5000 === 0));
});

test("price options fall back to a default range without data and widen the step for big spans", () => {
  const fallback = priceOptions([]);
  assert.equal(fallback[0].label, "$5,000");
  assert.equal(fallback.at(-1).label, "$100,000");
  const wide = priceOptions([20000, 400000]);
  assert.ok(wide.every((o) => Number(o.value) % 10000 === 0));
  assert.ok(wide.length <= 60);
});

test("memory options only list sizes that exist in the inventory", () => {
  assert.deepEqual(memoryOptions([16, 8, 16, 32, null, undefined]), [
    { value: "8", label: "8 GB o más" },
    { value: "16", label: "16 GB o más" },
    { value: "32", label: "32 GB o más" },
  ]);
  assert.deepEqual(memoryOptions([]), []);
});

test("sorting by price never mutates the list and keeps ties in order", () => {
  const list = [{ id: 1, price: 30 }, { id: 2, price: 10 }, { id: 3, price: 30 }, { id: 4, price: 20 }];
  const snapshot = JSON.stringify(list);
  assert.deepEqual(sortByPrice(list, "asc").map((m) => m.id), [2, 4, 1, 3]);
  assert.deepEqual(sortByPrice(list, "desc").map((m) => m.id), [1, 3, 4, 2]);
  assert.deepEqual(sortByPrice(list, "none").map((m) => m.id), [1, 2, 3, 4]);
  assert.equal(JSON.stringify(list), snapshot);
});

test("the sort button starts unsorted, then only toggles between ascending and descending", () => {
  assert.equal(nextSortOrder("none"), "asc");
  assert.equal(nextSortOrder("asc"), "desc");
  assert.equal(nextSortOrder("desc"), "asc");
});
