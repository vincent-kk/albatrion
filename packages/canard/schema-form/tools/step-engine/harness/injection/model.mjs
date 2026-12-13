// Executable subset: finite named object fields, homogeneous arrays, numeric/boolean leaves,
// optional nullable object, one root gate and unconditional defaults. Paths are typed internally.
function equal(a, b) {
  if (a === b || (Number.isNaN(a) && Number.isNaN(b))) return true;
  if (
    !a ||
    !b ||
    typeof a !== "object" ||
    typeof b !== "object" ||
    Array.isArray(a) !== Array.isArray(b)
  )
    return false;
  if (Array.isArray(a)) {
    if (a.length !== b.length) return false;
  } else if (
    ![null, Object.prototype].includes(Object.getPrototypeOf(a)) ||
    ![null, Object.prototype].includes(Object.getPrototypeOf(b))
  )
    return false;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((k) => Object.hasOwn(b, k) && equal(a[k], b[k]))
  );
}
const ptr = (ks) =>
  ks.length
    ? "/" +
      ks
        .map(
          (k) =>
            ({ "*": "%2A", "@": "%40", ".": "%2E", "..": "%2E%2E" })[k] ??
            String(k).replaceAll("~", "~0").replaceAll("/", "~1"),
        )
        .join("/")
    : "";
const read = (x, ks) => ks.reduce((o, k) => o?.[k], x);
const empty = (x) =>
  x === undefined ||
  (x !== null && typeof x === "object" && Object.keys(x).length === 0);
const key = (id, d) => id + "|" + d;
function typedCompare(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] === b[i]) continue;
    if (typeof a[i] !== typeof b[i]) return typeof a[i] === "number" ? -1 : 1;
    return a[i] < b[i] ? -1 : 1;
  }
  return a.length - b.length;
}
function join(...parts) {
  const result = new Map();
  for (const part of parts)
    for (const [d, v] of part ?? []) {
      const old = result.get(d);
      if (!old) {
        result.set(d, v);
        continue;
      }
      const order =
        typedCompare(old.origin.ks, v.origin.ks) ||
        old.origin.layer - v.origin.layer;
      result.set(d, {
        count: Math.max(old.count, v.count),
        origin: order <= 0 ? old.origin : v.origin,
      });
    }
  return result;
}
export function admit(firing, ledger, layer) {
  const totals = new Map(),
    proposals = [];
  for (const f of firing) {
    const ownKey = key(f.id, f.d),
      own = ledger.owners.get(ownKey);
    const prior = join(f.birth, own && new Map([[f.d, own]])).get(f.d);
    const origin = prior?.origin ?? { id: f.id, ks: f.ks, layer };
    const count = (prior?.count ?? 0) + 1,
      group = key(origin.id, f.d);
    totals.set(
      group,
      (totals.get(group) ?? ledger.volumes.get(group) ?? 0) + 1,
    );
    proposals.push({ f, ownKey, count, origin, group });
  }
  const offenders = proposals.filter(
    (p) => p.count > 64 || totals.get(p.group) > 512,
  );
  if (offenders.length)
    return {
      error: offenders
        .sort((a, b) => a.f.order - b.f.order || typedCompare(a.f.ks, b.f.ks))
        .map((p) => ({
          path: ptr(p.f.ks),
          schemaPath: p.f.d,
          ...(totals.get(p.group) > 512 && { origin: ptr(p.origin.ks) }),
        })),
    };
  for (const p of proposals) {
    const entry = { count: p.count, origin: p.origin };
    const previous = ledger.owners.get(p.ownKey);
    ledger.owners.set(p.ownKey, {
      count: Math.max(previous?.count ?? 0, entry.count),
      origin: entry.origin,
    });
    p.f.charge = join(p.f.birth, new Map([[p.f.d, entry]]));
  }
  for (const [g, n] of totals) ledger.volumes.set(g, n);
  return {};
}
function resolve(schema, solved, source, address) {
  let tokens = address.startsWith("/") ? [] : [...source];
  for (const token of address.split("/")) {
    if (token === "." || token === "") continue;
    if (token === "..") {
      tokens.pop();
      continue;
    }
    if (token === "*" || token === "@") return;
    tokens.push(
      { "%40": "@", "%2A": "*", "%2E": ".", "%2E%2E": ".." }[token] ??
        token.replaceAll("~1", "/").replaceAll("~0", "~"),
    );
  }
  let field = schema,
    ks = [];
  for (const name of tokens) {
    const v = read(solved, ks),
      arr = Array.isArray(v) || (!field.properties && !!field.items);
    if (arr && (!/^(0|[1-9]\d*)$/.test(name) || +name >= 2 ** 32 - 1)) return;
    const k = arr ? Number(name) : String(name);
    field = arr ? field.items : field.properties?.[k];
    if (!field) return;
    ks.push(k);
  }
  return ks;
}
function put(root, ks, value) {
  if (!ks.length) return structuredClone(value);
  const [k, ...tail] = ks,
    box =
      typeof k === "number"
        ? [...(Array.isArray(root) ? root : [])]
        : { ...root };
  if (Array.isArray(box)) while (box.length < k) box.push(null);
  box[k] = put(box[k], tail, value);
  return box;
}
// A slow projection oracle isolates the incremental reaction selector from layout discovery.
export function select(touched, seen, now) {
  const firing = [];
  for (const p of touched) {
    const current = now.get(p),
      old = seen.get(p);
    if (
      current?.attached &&
      (old?.id !== current.id ||
        !old.attached ||
        old.d !== current.d ||
        !equal(old.v, current.v))
    )
      firing.push(current);
  }
  return firing.sort((a, b) => a.order - b.order || typedCompare(a.ks, b.ks));
}
export function machine(spec, mutation) {
  let sources,
    prev = new Map(),
    context = {},
    serial = 0;
  const identities = new Map(),
    orders = new Map();
  function orderFields(f, sp) {
    if (f.run) orders.set(sp, orders.size);
    for (const [k, c] of Object.entries(f.properties ?? {}))
      orderFields(c, sp + "/properties/" + k);
    if (f.items) orderFields(f.items, sp + "/items");
  }
  orderFields(spec, "#");
  return function operate(op) {
    const load = op.kind === "load",
      off = op.automatic === "off";
    if (load) {
      sources = structuredClone(op.value);
      context = op.context ?? {};
    } else if (op.kind === "context") context = op.value;
    else if (op.kind === "push") {
      const k = op.path.slice(1);
      sources = put(sources, [k, sources[k].length], op.value);
    } else
      sources = put(
        sources,
        op.path ? op.path.slice(1).split("/") : [],
        op.value,
      );
    const ledger = { owners: new Map(), volumes: new Map() },
      birth = new Map();
    let seen = load ? new Map() : prev,
      checkpoint,
      layer = 0,
      candidates,
      x,
      layout,
      reports = new Map();
    const layers = [],
      defaults = [],
      marks = new Set(),
      existed = new Set(prev.keys()),
      protectedKeys = new Set();
    const layerWrites = [];
    let priorProjection = seen,
      touched = new Set(),
      funding = new Map();
    function project() {
      candidates = new Map();
      layout = [];
      function visit(f, ks, sp) {
        const p = ptr(ks),
          raw = read(sources, ks);
        if (f.live && !f.live(sources)) return undefined;
        if (!identities.has(p)) {
          identities.set(p, serial++);
          if (!birth.has(p))
            birth.set(p, join(birth.get(ptr(ks.slice(0, -1))), funding));
        }
        layout.push(p);
        let v = raw;
        if (f.properties && !(raw === null && f.nullable)) {
          v = {};
          for (const [k, c] of Object.entries(f.properties)) {
            const val = visit(c, [...ks, k], sp + "/properties/" + k);
            if (!empty(val)) v[k] = val;
          }
        } else if (f.items) {
          v = (raw ?? []).map(
            (_, i) => visit(f.items, [...ks, i], sp + "/items") ?? null,
          );
        }
        const attached = f.run && (!f.attach || f.attach(sources));
        const d = (f.rulePath ?? sp) + "/controls/injectTo";
        candidates.set(p, {
          f,
          ks,
          sp,
          d,
          order: orders.get(sp),
          id: identities.get(p),
          birth: birth.get(p),
          attached: !!attached,
          v,
        });
        return v;
      }
      x = visit(spec, [], "#");
      for (const [p, rec] of candidates) {
        rec.v = read(x, rec.ks);
        const prior = priorProjection.get(p);
        if (
          rec.f.run &&
          (rec.attached !== prior?.attached ||
            rec.id !== prior?.id ||
            !equal(rec.v, prior?.v))
        )
          touched.add(p);
      }
      for (const [p, r] of priorProjection)
        if (r.attached && !candidates.has(p)) touched.add(p);
      priorProjection = candidates;
      funding = new Map();
    }
    function result(error = null) {
      prev = candidates;
      return {
        value: x,
        layout: layout.sort(),
        layers,
        defaults,
        error,
        reports: [...reports.values()]
          .sort((a, b) => a.order - b.order)
          .map((r) => r.value),
        layerWrites,
      };
    }
    project();
    checkpoint = structuredClone(sources);
    for (;;) {
      if (!off) {
        const candidate = [...candidates.values()].find(
          (r) =>
            r.f.default !== undefined &&
            read(sources, r.ks) == null &&
            !marks.has(r.id) &&
            (load || !existed.has(ptr(r.ks))),
        );
        if (candidate) {
          const p = ptr(candidate.ks);
          defaults.push(p);
          marks.add(candidate.id);
          sources = put(sources, candidate.ks, candidate.f.default);
          protectedKeys.add(p);
          project();
          continue;
        }
      }
      // This harness enumerates the Solve delta. The production recurrence takes delta from Solve.
      const firing = select(touched, seen, candidates);
      if (off || !firing.length) return result();
      const { error } = admit(firing, ledger, layer++);
      if (error) {
        sources = checkpoint;
        project();
        return result({ kind: "inject", members: error });
      }
      layers.push(firing.map((r) => [ptr(r.ks), r.v]));
      let writes = [];
      for (const r of firing) {
        const p = ptr(r.ks),
          fail = (...value) => reports.set(r.id, { order: r.order, value });
        let entries;
        try {
          entries = r.f.run(structuredClone(r.v), {
            dataPath: p,
            schemaPath: r.sp,
            rootValue: structuredClone(x),
            parentValue: r.ks.length
              ? structuredClone(read(x, r.ks.slice(0, -1)))
              : null,
            jsonSchema: { type: r.f.type },
            parentJSONSchema: r.ks.length
              ? { type: typeof r.ks.at(-1) === "number" ? "array" : "object" }
              : null,
            rootJSONSchema: { type: spec.type },
            context,
          });
        } catch {
          fail("inject", p);
          continue;
        }
        let batch = [],
          invalid = false;
        for (const [address, value] of entries ?? []) {
          if (value === undefined) continue;
          const ks = resolve(spec, x, r.ks, address);
          if (!ks) {
            fail("injectTarget", p, address);
            invalid = true;
            break;
          }
          batch.push({ ks, value, charge: r.charge, from: p });
        }
        if (!invalid) {
          reports.delete(r.id);
          writes.push(...batch);
        }
      }
      if (mutation === "reverse") writes.reverse();
      layerWrites.push(writes.map((w) => [w.from, ptr(w.ks), w.value]));
      let working = x,
        effective = false;
      for (const { ks, value, charge } of writes) {
        const p = ptr(ks);
        if (load && (read(op.value, ks) !== undefined || protectedKeys.has(p)))
          continue;
        if (equal(read(working, ks), value)) continue;
        // Only the extending write funds intervening positions; later writes keep that creator.
        for (let i = 0; i < ks.length; i++)
          if (typeof ks[i] === "number") {
            const parent = ks.slice(0, i),
              before = read(sources, parent);
            for (let j = before?.length ?? 0; j <= ks[i]; j++)
              birth.set(ptr([...parent, j]), charge);
          }
        for (let i = 1; i <= ks.length; i++) {
          const prefix = ks.slice(0, i),
            p = ptr(prefix);
          if (!identities.has(p) && !birth.has(p)) birth.set(p, charge);
        }
        funding = join(funding, charge);
        working = put(working, ks, value);
        sources = put(sources, ks, value);
        effective = true;
      }
      if (!effective) return result();
      seen = candidates;
      touched.clear();
      project();
    }
  };
}
