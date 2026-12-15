import test from "node:test";
import assert from "node:assert/strict";
import { heroArtLayout, HERO_MIN_HEIGHT } from "../src/features/auth/utils/heroLayout.ts";

const HOLE = { x: 0.61, y: 0.34 };

test("the illustration is centered horizontally on the hole and never wider than the cap", () => {
  const phone = heroArtLayout({ width: 390, height: 290 }, HOLE);
  assert.equal(phone.visible, true);
  assert.equal(phone.size, 487.5);
  assert.ok(Math.abs(phone.left + HOLE.x * phone.size - 195) < 1e-9);
  assert.ok(Math.abs(phone.top + HOLE.y * phone.size - 145) < 1e-9);
  assert.equal(heroArtLayout({ width: 820, height: 600 }, HOLE).size, 760);
});

test("a short hero shrinks the art instead of cropping the hole", () => {
  assert.equal(heroArtLayout({ width: 390, height: 200 }, HOLE).size, 400);
});

test("a hero that is too small hides the art", () => {
  assert.equal(HERO_MIN_HEIGHT, 110);
  assert.equal(heroArtLayout({ width: 390, height: 109 }, HOLE).visible, false);
  assert.equal(heroArtLayout({ width: 390, height: 110 }, HOLE).visible, true);
  assert.equal(heroArtLayout({ width: 0, height: 300 }, HOLE).visible, false);
});
