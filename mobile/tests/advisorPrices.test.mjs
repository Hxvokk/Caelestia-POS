import test from "node:test";
import assert from "node:assert/strict";
import * as text from "../src/features/advisor/utils/advisorText.ts";

test("prices use $ first and commas from four digits up", () => {
  assert.equal(text.formatAdvisorPrice(999), "$999");
  assert.equal(text.formatAdvisorPrice(1000), "$1,000");
  assert.equal(text.formatAdvisorPrice(40000), "$40,000");
  assert.equal(text.formatAdvisorPrice(20999), "$20,999");
  assert.equal(text.formatAdvisorPrice(1234.5), "$1,234.50");
});

test("assistant text gets prices normalized", () => {
  const n = text.normalizePricesInText;
  assert.equal(n("Cuesta $1000 y la otra $40000."), "Cuesta $1,000 y la otra $40,000.");
  assert.equal(n("Sale en 40000 pesos"), "Sale en $40,000");
  assert.equal(n("Precio $20,999.00 en total"), "Precio $20,999 en total");
  assert.equal(n("Hasta $35 mil o 20 mil pesos"), "Hasta $35,000 o $20,000");
  assert.equal(n("$1,234.50 con envío"), "$1,234.50 con envío");
  assert.equal(n("Ya tiene $50,000"), "Ya tiene $50,000");
});

test("specs, models and years are never touched", () => {
  const specs = "RTX 4050 con 1000 GB SSD, Alienware DA15265, Ryzen 7640HS, modelo 2026 y 16 GB";
  assert.equal(text.normalizePricesInText(specs), specs);
});
