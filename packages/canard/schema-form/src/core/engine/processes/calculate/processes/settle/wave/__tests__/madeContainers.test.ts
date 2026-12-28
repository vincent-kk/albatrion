import { expect, it } from "vitest";

import { FormErrorCode } from "@/schema-form/errors";

import { fireHandler } from "./fixtures/fireHandler";
import { type WriteCase, settleWrite } from "./fixtures/settleWrite";

const number = { type: "number" };
const wide = {
  type: "object",
  properties: {
    a: number,
    b: number,
    in: { type: "object", properties: { p: number, q: number } },
  },
};
const nullable = { ...wide, type: ["object", "null"] };
const rows = {
  type: "array",
  items: { type: "object", properties: { a: number } },
};
const either = {
  type: ["object", "array", "null"],
  properties: { a: number, b: number },
  items: number,
};
const NESTED = { "/s/in/p": 1, "/s/t/u": 2, "/s/b": 3 };
const FILLED = { b: 3, in: { p: 1 }, t: { u: 2 } };

/** Every output is the answer of the Lean model. */
it.each<WriteCase>([
  ["one object in another", { s: wide }, {}, NESTED, { s: FILLED }],
  ["objects over a null", { s: nullable }, { s: null }, NESTED, { s: FILLED }],
  [
    "nothing over a null that the load brought",
    { s: nullable },
    { s: null },
    NESTED,
    { s: null },
    "load",
  ],
  [
    "an object that a later entry replaces",
    { s: wide },
    {},
    [
      ["/s/a", 1],
      ["/s", { b: 2 }],
      ["/s/in/p", 3],
    ],
    { s: { b: 2, in: { p: 3 } } },
  ],
  [
    "an object after a clear, with nothing of the one before",
    { s: wide },
    { s: { a: 1, b: 2, t: 3 } },
    { "/s": undefined, "/s/a": 4 },
    { s: { a: 4 } },
  ],
  [
    "an object in the place of a null where a list could be",
    { s: either },
    { s: null },
    { "/s/a": 2 },
    { s: { a: 2 } },
  ],
  [
    "an object in the place of a list, without its written row",
    { s: either },
    { s: [1, 2] },
    { "/s/0": 9, "/s/a": 2 },
    { s: { a: 2 } },
  ],
  [
    "nothing in the place of a list that the load brought",
    { s: either },
    { s: [1, 2] },
    { "/s/a": 2 },
    { s: [1, 2] },
    "load",
  ],
])("a write below a place without its container makes %s", settleWrite);

it.each([
  ["a list", rows, { "/s/0/a": 1 }, []],
  ["a list where an object could be", either, { "/s/0": 1 }, []],
  [
    "an object after a list without a position",
    either,
    { "/s/0": 1, "/s/a": 2 },
    { a: 2 },
  ],
])("a position over nothing makes %s and is reported", (_, s, write, value) => {
  const { root, error } = fireHandler({ s }, {}, write);
  expect(root.find("/s")!.value).toEqual(value);
  expect(error).toMatchObject({ code: FormErrorCode.InjectTargetMissing });
});

it.each([
  ["a field", { "/s/in/p": undefined }, "/s/in"],
  ["a key", { "/s/t": undefined }, "/s"],
])("an entry that clears %s makes the objects on its way", (_, write, made) => {
  const { root } = fireHandler({ s: nullable }, { s: null }, write);
  expect(root.find(made)!.value).toEqual({});
});
