// Scene definitions from inj-search/check.mts, with operations and expectations untouched.
const num = { type: "number" },
  obj = (properties) => ({ type: "object", properties }),
  arr = (items) => ({ type: "array", items });
const load = (value) => ({ kind: "load", value, context: { bias: 2 } }),
  edit = (path, value, extra = {}) => ({ path, value, ...extra });
function schema(f) {
  const s = { type: f.nullable ? [f.type, "null"] : f.type };
  if (f.default !== undefined) s.default = f.default;
  if (f.properties)
    s.properties = Object.fromEntries(
      Object.entries(f.properties).map(([k, c]) => [k, schema(c)]),
    );
  if (f.items) s.items = schema(f.items);
  if (f.live) s.controls = { active: "/on === true" };
  if (f.run && !f.attach) s.controls = { ...s.controls, injectTo: f.run };
  return s;
}
function graph(n, seed) {
  const fields = {},
    ops = [load({ a0: 0, on: false, quiet: 0 })];
  for (let i = 0; i < n; i++) {
    const target = "a" + (i + 1),
      branch = "a" + (i + 2),
      next = i + 1 < n;
    fields["a" + i] = {
      ...num,
      run: (v, c) =>
        v === undefined
          ? null
          : [
              ...(next ? [["../" + target, (v + i + seed) % 7]] : []),
              ...(i + 2 < n && v % 2 === 1
                ? [["/" + branch, (v + 1) % 7]]
                : []),
              ["/receipt", (c.rootValue.receipt ?? 0) + 1],
              ["/receipt", (v + i) % 11],
              ["/unknown", undefined],
            ],
    };
  }
  for (let j = 1; j <= 6; j++)
    ops.push(
      edit("/a" + ((j * seed) % n), j % 3, {
        automatic: j === 4 ? "off" : "on",
      }),
      edit("/quiet", j),
    );
  return {
    spec: obj({ ...fields, on: { type: "boolean" }, quiet: num, receipt: num }),
    ops,
  };
}
function mixed(seed) {
  const f = { ...num, default: seed };
  const a = {
    ...num,
    run: (v, c) => {
      if (!v) return null;
      if (v === 1)
        return [
          ["../box/x", seed],
          ["../rows/2", seed + 2],
          ["/kept", seed + 5],
        ];
      if (v === 2)
        return [
          ["../box/x", 8],
          ["../box", { x: 9 }],
          ["/rows/1", 8],
        ];
      if (v === 3)
        return [
          ["/receipt", 9],
          ["../unknown", 1],
        ];
      if (v === 4) throw Error("handler");
      return [["/receipt", (c.rootValue.box?.x ?? 0) + c.context.bias]];
    },
  };
  return {
    spec: obj({
      a,
      on: { type: "boolean" },
      kept: { ...num, live: (s) => s.on === true },
      box: { ...obj({ x: num, y: f }), nullable: true },
      rows: arr(num),
      receipt: num,
    }),
    ops: [
      load({ a: 0, on: false, box: null, rows: [] }),
      edit("/a", 1),
      edit("/on", true),
      edit("/a", 2),
      edit("/a", 3),
      edit("/a", 4),
      edit("/a", 5),
    ],
  };
}
function gated(seed) {
  const src = {
    ...num,
    attach: (s) => s.on,
    rulePath: "#/allOf/0/properties/src",
    run: (v, c) => [["/receipt", v + (c.rootValue.factor ?? 0)]],
  };
  const spec = obj({ on: { type: "boolean" }, src, receipt: num, factor: num }),
    authored = schema(spec);
  authored.allOf = [
    {
      controls: { active: "./on" },
      properties: { src: { ...num, controls: { injectTo: src.run } } },
    },
  ];
  return {
    spec,
    authored,
    ops: [
      load({ on: false, src: seed, factor: 1 }),
      edit("/on", true),
      edit("/factor", 10),
      edit("/on", false),
      edit("/on", true, { automatic: "off" }),
      edit("/factor", 20),
      edit("/src", 7),
    ],
  };
}
function tree(b, limit, supplied) {
  const spec = obj({
    rows: arr({
      ...num,
      run: (v) =>
        typeof v === "number" && v < limit
          ? Array.from({ length: b }, (_, i) => [
              "../" + (v * b + i + 1),
              v * b + i + 1,
            ])
          : null,
    }),
  });
  return {
    spec,
    ops: supplied
      ? [load({ rows: Array.from({ length: supplied }, (_, i) => limit + i) })]
      : [
          load({ rows: [] }),
          { kind: "push", path: "/rows", value: 0 },
          edit("/rows", []),
        ],
  };
}
const scenes = [];
for (let i = 1; i <= 10; i++)
  scenes.push(
    ["graph-" + i, graph(3 + (i % 6), i)],
    ["mixed-" + i, mixed(i)],
    ["attachment-" + i, gated(i)],
  );
for (const [b, l, s] of [
  [1, 5, 0],
  [1, 63, 0],
  [1, 64, 0],
  [2, 5, 0],
  [2, 255, 0],
  [2, 256, 0],
  [2, 1024, 0],
  [3, 600, 0],
  [2, 1, 514],
])
  scenes.push(["birth-" + [b, l, s].join("-"), tree(b, l, s)]);
function joined(width) {
  const spec = obj({
    start: {
      ...num,
      run: (v) =>
        v === 1
          ? [
              ["/rows/0/cell", 1],
              ["/arm", 1],
            ]
          : null,
    },
    arm: {
      ...num,
      run: (v) => (v === 1 ? [["/rows/" + width + "/marker", 5]] : null),
    },
    rows: arr(
      obj({
        cell: { ...num, run: (v) => (v === 1 ? [["/side", 1]] : null) },
        marker: num,
      }),
    ),
    side: num,
  });
  return {
    spec,
    ops: [
      load({ start: 0, arm: 0, rows: [{ cell: 0 }] }),
      edit("/start", 1),
      edit("/side", 7),
    ],
  };
}
for (const width of [2, 511, 512, 513])
  scenes.push(["solve-birth-" + width, joined(width)]);
function nested(width) {
  const item = obj({
    a: {
      ...num,
      run: (v, c) =>
        v === 0
          ? null
          : [
              ["/sink", c.rootValue.seed + v],
              ["../b", c.parentValue.a + c.context.bias],
              [
                "/meta",
                Object.keys(c).length +
                  (c.jsonSchema.type === "number" ? 100 : 0) +
                  (c.parentJSONSchema.type === "object" ? 1000 : 0) +
                  (c.rootJSONSchema.type === "object" ? 10000 : 0),
              ],
            ],
    },
    b: num,
  });
  const spec = obj({ seed: num, sink: num, meta: num, grid: arr(arr(item)) });
  return {
    spec,
    ops: [
      load({ seed: 2, grid: [[{ a: 0 }]] }),
      edit(
        "/grid",
        Array.from({ length: 2 }, (_, i) =>
          Array.from({ length: width }, (_, j) => ({ a: i * width + j + 1 })),
        ),
      ),
    ],
  };
}
for (const width of [2, 5, 12]) scenes.push(["nested-" + width, nested(width)]);
function address(address) {
  const spec = obj({
    a: {
      ...num,
      run: (v) =>
        v
          ? [
              ["/receipt", 7],
              [address, 9],
            ]
          : null,
    },
    receipt: num,
    box: obj(
      Object.fromEntries(
        ["x/y", "x~y", "0", "02", "@", "*", ".", "a@b", "%20"].map((k) => [
          k,
          num,
        ]),
      ),
    ),
    rows: arr(num),
  });
  return { spec, ops: [load({ a: 0 }), edit("/a", 1)] };
}
for (const a of [
  "../../box/x~1y",
  "../box/x~0y",
  "../box/02",
  "/box/%40",
  "/box/%2A",
  "/box/%2E",
  "/box/a@b",
  "/box/%20",
  "/rows/02",
  "/rows/@",
  "/rows/*",
  "/rows/./2",
])
  scenes.push(["pointer-" + a, address(a)]);
function competing(width) {
  const rows = arr({
    ...num,
    run: (v) =>
      v === 1
        ? [["../" + width, 99]]
        : v === 2
          ? [
              ["../" + (width + 1), 99],
              ["../2", 99],
            ]
          : null,
  });
  return {
    spec: obj({ rows }),
    ops: [load({ rows: [] }), edit("/rows", [1, 2]), edit("/rows", [])],
  };
}
for (const width of [4, 512, 513])
  scenes.push(["competing-" + width, competing(width)]);

export { scenes };
