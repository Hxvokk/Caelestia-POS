import test from "node:test";
import assert from "node:assert/strict";
import { budgetChoices } from "../src/features/advisor/utils/budgetChoices.ts";
test("budget choices offer five distinct maximums including 20,000", () => {
  assert.deepEqual(budgetChoices(100000), [10000, 20000, 30000, 40000, 50000]);
});
test("choices fit a smaller inventory cap without duplicates", () => {
  const choices = budgetChoices(12500);
  assert.equal(choices.length, 5);
  assert.deepEqual(choices, [...new Set(choices)].sort((a,b) => a-b));
  assert.ok(choices.every(value => value >= 1000 && value <= 12500));
});
