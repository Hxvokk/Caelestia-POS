import test from "node:test";
import assert from "node:assert/strict";
import { missingSpecErrors, requiresVram } from "../src/features/inventory/utils/modelFormRules.ts";

const macbook = { cpuCores: "10", cpuThreads: "", unifiedMemoryGb: "16", ramGb: "", gpu: "Apple GPU de 10 núcleos", gpuType: "integrada", gpuVramGb: "" };
const windows = { cpuCores: "8", cpuThreads: "", ramGb: "16", unifiedMemoryGb: "", gpu: "RTX 4050", gpuType: "dedicada", gpuVramGb: "6" };

test("a MacBook can be saved without CPU threads, which Apple does not publish", () => {
  assert.deepEqual(missingSpecErrors(macbook, true), {});
});

test("CPU threads are optional for every brand, as the database and the API already allow", () => {
  assert.deepEqual(missingSpecErrors(windows, false), {});
});

test("the other specs are still required", () => {
  const empty = { cpuCores: "", cpuThreads: "", unifiedMemoryGb: "", ramGb: "", gpu: "", gpuType: "", gpuVramGb: "" };
  assert.deepEqual(Object.keys(missingSpecErrors(empty, false)).sort(), ["cpuCores", "gpu", "ramGb"]);
  assert.deepEqual(Object.keys(missingSpecErrors(empty, true)).sort(), ["cpuCores", "gpu", "unifiedMemoryGb"]);
});

test("a dedicated or hybrid GPU still needs its VRAM", () => {
  assert.equal(requiresVram({ gpuType: "dedicada" }), true);
  assert.equal(requiresVram({ gpuType: "híbrida" }), true);
  assert.equal(requiresVram({ gpuType: "integrada" }), false);
  assert.deepEqual(Object.keys(missingSpecErrors({ ...windows, gpuVramGb: "" }, false)), ["gpuVramGb"]);
});
