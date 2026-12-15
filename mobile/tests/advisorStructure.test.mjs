import test from "node:test";
import assert from "node:assert/strict";
import * as text from "../src/features/advisor/utils/advisorText.ts";

test("answer lines split into bullet, bold label and body", () => {
  assert.deepEqual(text.splitAnswerLine("• Procesador: Core 9 frente a Ultra 9"), { bullet: true, label: "Procesador:", body: " Core 9 frente a Ultra 9" });
  assert.deepEqual(text.splitAnswerLine("Por qué: más memoria"), { bullet: false, label: "Por qué:", body: " más memoria" });
  assert.deepEqual(text.splitAnswerLine("Te recomiendo el Aspire 14 AI."), { bullet: false, label: null, body: "Te recomiendo el Aspire 14 AI." });
});

test("a price or a long sentence is never mistaken for a label", () => {
  assert.equal(text.splitAnswerLine("Cuesta $24,079: una ganga").label, null);
  assert.equal(text.splitAnswerLine("Esta es una frase demasiado larga para ser una etiqueta de campo: sí").label, null);
});
