import test from "node:test";
import assert from "node:assert/strict";
import { paymentColors, paymentIcon, paymentTone } from "../src/features/sales/utils/paymentVisual.ts";

const tokens = {
  success: "#22C55E", successBackground: "#0E2A22",
  primary: "#1464F4", blueBackground: "#142748",
  indigo: "#818CF8", indigoBackground: "#1A1F4D",
};

test("each payment method has its own color: cash green, debit blue, credit indigo", () => {
  assert.equal(paymentTone("efectivo"), "success");
  assert.equal(paymentTone("debito"), "primary");
  assert.equal(paymentTone("credito"), "indigo");
  assert.deepEqual(paymentColors("efectivo", tokens), { color: tokens.success, background: tokens.successBackground });
  assert.deepEqual(paymentColors("debito", tokens), { color: tokens.primary, background: tokens.blueBackground });
  assert.deepEqual(paymentColors("credito", tokens), { color: tokens.indigo, background: tokens.indigoBackground });
});

test("the three colors are all different so methods can be told apart", () => {
  const colors = ["efectivo", "debito", "credito"].map((m) => paymentColors(m, tokens).color);
  assert.equal(new Set(colors).size, 3);
});

test("cash shows a banknote and cards show a card", () => {
  assert.equal(paymentIcon("efectivo"), "cash-outline");
  assert.equal(paymentIcon("debito"), "card-outline");
  assert.equal(paymentIcon("credito"), "card-outline");
});
