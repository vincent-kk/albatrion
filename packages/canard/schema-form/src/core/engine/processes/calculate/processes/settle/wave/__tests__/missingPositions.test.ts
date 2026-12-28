import { describe, expect, it } from "vitest";

import { FormErrorCode } from "@/schema-form/errors";

import { fireHandler } from "./fixtures/fireHandler";
import type { WriteCase } from "./fixtures/settleWrite";

const number = { type: "number" };

describe("a handler that writes to a position a list does not have", () => {
  const rows = {
    rows: {
      type: "array",
      items: { type: "object", properties: { a: number } },
    },
  };
  const one = { rows: [{ a: 1 }] };

  it.each<WriteCase>([
    ["a declared field of a row", rows, one, { "/rows/3/a": 5 }, one],
    [
      "a name no declaration gives in a row",
      rows,
      one,
      { "/rows/3/t": 5 },
      one,
    ],
    ["a whole row", rows, one, { "/rows/1": { a: 5 } }, one],
    ["a row of a list without a value", rows, {}, { "/rows/0/a": 5 }, {}],
    [
      "a row of a list without items",
      { rows: { type: "array" } },
      { rows: [1] },
      { "/rows/1": 5 },
      { rows: [1] },
    ],
    [
      "a position of a list nobody declares",
      {},
      { x: [1] },
      { "/x/1/t": 5 },
      { x: [1] },
    ],
    [
      "a position where nobody declares anything",
      {},
      {},
      { "/x/0": 5 },
      { x: [] },
    ],
    [
      "a position of a field that takes an object and a list and has neither",
      {
        u: {
          type: ["object", "array"],
          properties: { a: number },
          items: number,
        },
      },
      {},
      { "/u/0": 5 },
      {},
    ],
    [
      "a row an earlier entry took away",
      rows,
      one,
      { "/rows": [], "/rows/0/a": 5 },
      {},
    ],
    [
      "a row a later entry adds",
      rows,
      one,
      { "/rows/1/a": 5, "/rows": [{ a: 7 }, { a: 8 }] },
      { rows: [{ a: 7 }, { a: 8 }] },
    ],
  ])(
    "has no effect there and names the address: %s",
    (_, properties, initial, write, output) => {
      const form = fireHandler(properties, initial, write);
      const [pointer] = Object.keys(Object(write)).filter((to) =>
        /\d/.test(to),
      );
      expect(form.output).toEqual(output);
      expect(form.error).toMatchObject({
        code: FormErrorCode.InjectTargetMissing,
        details: { path: pointer, sourcePath: "/go", cause: pointer },
      });
    },
  );

  it("leaves what an earlier entry wrote into a row of the same list", () => {
    const write = { "/rows/0/a": 5, "/rows/1/a": 7 };
    const { output, error } = fireHandler(rows, one, write);
    expect(output).toEqual({ rows: [{ a: 5 }] });
    expect(error).toMatchObject({ details: { cause: "/rows/1/a" } });
  });

  it("still applies the other entries of the return and keeps the input", () => {
    const { root, error } = fireHandler(rows, one, {
      "/rows/5/a": 5,
      "/rows/0/a": 6,
      "/rows/6/t": 5,
      "/t": 7,
    });
    expect(root.outputValue).toEqual({ go: 1, rows: [{ a: 6 }], t: 7 });
    expect(error.details).toMatchObject({ path: "/rows/5/a" });
  });

  it("is asked when the entry is written, so an earlier entry can add the row", () => {
    const { output, error } = fireHandler(rows, one, {
      "/rows": [{ a: 1 }, { a: 2 }, { a: 3 }],
      "/rows/2/a": 5,
      "/rows/1/t": 6,
    });
    expect(error).toBeUndefined();
    expect(output).toEqual({ rows: [{ a: 1 }, { a: 2, t: 6 }, { a: 5 }] });
  });

  it("is not reported where protected data keeps the row away", () => {
    const { output, error } = fireHandler(
      rows,
      one,
      { "/rows": [{ a: 7 }, { a: 8 }], "/rows/1/a": 5 },
      "load",
    );
    expect(error).toBeUndefined();
    expect(output).toEqual(one);
  });

  /** What the model leaves at the address is the list the write went through, without the position. */
  it.each<WriteCase>([
    [
      "inside a row of a list without items",
      { r: { type: "array" } },
      { r: [[]] },
      { "/r/0/0": 5, "/k": 6 },
      { r: [[]], k: 6 },
    ],
    [
      "inside a key of a row an earlier entry gave",
      { r: { type: "array", items: rows.rows.items } },
      {},
      { "/r": [{ t: [] }], "/r/0/t/0": 5, "/k": 6 },
      { r: [{ t: [] }], k: 6 },
    ],
    [
      "below a number, which becomes an empty list",
      { r: number },
      { r: 1 },
      { "/r/0": 5, "/k": 6 },
      { k: 6 },
    ],
  ])(
    "names the address and the source, and writes the other entry: %s",
    (_, properties, initial, write, output) => {
      const form = fireHandler(properties, initial, write);
      const [pointer] = Object.keys(Object(write)).filter((to) =>
        /0$/.test(to),
      );
      expect(form.output).toEqual(output);
      expect(form.error).toMatchObject({
        code: FormErrorCode.InjectTargetMissing,
        details: { path: pointer, sourcePath: "/go", cause: pointer },
      });
    },
  );
});

/** A return has one report, whatever is wrong with its entries and whenever that is found. */
describe("the first failed entry of a return is the reported one", () => {
  const box = {
    type: "object",
    properties: { from: number, to: number },
    options: { virtual: { range: { fields: ["from", "to"] } } },
  };
  const properties = { r: { type: "array", items: number }, box };
  const position = ["/r/3", 5];
  const operator = ["/no/@", 1];
  const shape = ["/box/range", [1]];
  const missing = FormErrorCode.InjectTargetMissing;
  it.each([
    ["a position, then an operator", [position, operator], missing, "/r/3"],
    ["an operator, then a position", [operator, position], missing, "/no/@"],
    ["two positions", [position, ["/r/2", 5]], missing, "/r/3"],
    ["a position, then a group", [position, shape], missing, "/r/3"],
    ["an operator, then a group", [operator, shape], missing, "/no/@"],
  ])("%s", (_, entries, code, cause) => {
    const { output, error } = fireHandler(properties, { r: [1] }, [
      ...entries,
      ["/x", 7],
    ]);
    expect(error).toMatchObject({ code, details: { cause } });
    expect(output).toEqual({ r: [1], x: 7 });
  });

  it("two groups with a wrong number of values", () => {
    const received = (entries: unknown) =>
      fireHandler(properties, {}, entries).error;
    const other = ["./../box/range", [1, 2, 3]];
    expect(received([shape, other])).toEqual(received([shape]));
    expect(received([shape, other])).not.toEqual(received([other]));
  });

  it("a group with a wrong number of values, then a position", () => {
    const { output, error } = fireHandler(properties, { r: [1] }, [
      shape,
      position,
      ["/x", 7],
    ]);
    expect(error.code).not.toBe(missing);
    expect(output).toEqual({ r: [1], x: 7 });
  });
});
