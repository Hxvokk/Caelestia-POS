import test from "node:test";
import assert from "node:assert/strict";
import * as advisorText from "../src/features/advisor/utils/advisorText.ts";
test("initial advisor messages only save a relevant laptop use", () => {
  for (const text of ["hola", "cuanto es dos mas dos", "25,000", "quiero una laptop"]) assert.equal(advisorText.hasInitialLaptopUse(text), false, text);
  for (const text of ["Oficina", "Programación", "Videojuegos", "Diseño", "para usar AutoCAD", "Necesito una laptop para clases"]) assert.equal(advisorText.hasInitialLaptopUse(text), true, text);
});
