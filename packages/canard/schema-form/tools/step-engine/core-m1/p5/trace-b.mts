import { fileURLToPath as localPath } from 'node:url';
// Usage (from the schema-form package directory):
//   node --import tsx [--import p5/register.mjs] trace-b.mts <seed> <ops> <out.jsonl>
// Check B: one generated slice form per seed (40-80 fields, depth <= 4, a third derived, a third with defaults,
// flags reading siblings and context, required lists, mixed scalar types, undeclared keys) and <ops> operations of
// six kinds (mount, leaf write, whole object write, context change, subtree reset, batch). After every operation one
// line: every node's public getters and the listener notifications of that operation. Run once with the hook (core
// entries) and once without (the product's own engine), then compare the two files with compare-b.mts.
import { writeFileSync } from 'node:fs';

const PKG = localPath(new URL('../../../..', import.meta.url));
const { buildFieldNodeTree } = await import(`${PKG}/src/core/surface/utils/binding/buildFieldNodeTree.ts`);
const { mountFieldNode } = await import(`${PKG}/src/core/surface/utils/binding/mountFieldNode.ts`);
const { setContext } = await import(`${PKG}/src/core/surface/runtime/setContext.ts`);

// A 4th argument `options` records every notification's options (all fields) beside its path and type; without it the
// line keeps the two-field form of the kept product traces (core-m1/out5) that p5/runa.sh compares with.
const [seedText, opsText, out, eventFields] = process.argv.slice(2);
// Probe 5b check A: p5/replaced/sameIdentity.mts runs the structural comparison beside the identity test and counts.
const identity = ((globalThis as any).__p5identity = { checks: 0, mismatches: 0, cases: [] as unknown[] });
// Probe 5c check A: p5/compileBlueprint.mts computes the full merge beside each reused Blueprint record and counts.
const mergeCheck = ((globalThis as any).__p5verifyMerge = { reused: 0, mismatches: 0 });
const keyCheck = ((globalThis as any).__p5verifyKey = { fast: 0, mismatches: 0 });
let s = Number(seedText) * 7919 + 17;
const rnd = () => {
  s |= 0; s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)];
const chance = (p: number) => rnd() < p;

// ---- schema generator -------------------------------------------------------------------------------------------
type Leaf = { path: string; type: string; nullable: boolean };
const leaves: Leaf[] = [];
const objects: string[] = [''];
let fields = 0;
const target = 40 + Math.floor(rnd() * 41);
const numericLeaves: string[] = [];
const stringLeaves: string[] = [];
const boolLeaves: string[] = [];
const rel = (from: string, to: string) => {
  // a relative pointer from the field at `from` to the field at `to`
  const a = from.split('/').slice(1, -1);
  const b = to.split('/').slice(1);
  let i = 0;
  while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++;
  return '../'.repeat(a.length - i + 1).replace(/\/$/, '') + '/' + b.slice(i).join('/');
};
const scalarValue = (type: string) => {
  switch (type) {
    case 'string': return pick(['a', 'b', '', '12', 'x y']);
    case 'number': return pick([0, 1, 2.5, -3, 7]);
    case 'integer': return pick([0, 1, 2, -3, 9]);
    case 'boolean': return pick([true, false]);
  }
};
const makeObject = (path: string, depth: number): Record<string, unknown> => {
  const properties: Record<string, unknown> = {};
  const n = depth === 0 ? Infinity : 2 + Math.floor(rnd() * 4);
  const names: string[] = [];
  for (let i = 0; i < n && fields < target; i++) {
    const name = `${depth === 0 ? 'f' : 'g'}${fields}`;
    fields++;
    names.push(name);
    const p = `${path}/${name}`;
    if (depth < 3 && chance(0.22)) {
      objects.push(p);
      properties[name] = makeObject(p, depth + 1);
      continue;
    }
    const type = pick(['string', 'number', 'integer', 'boolean', 'number']);
    const nullable = chance(0.15);
    const schema: Record<string, unknown> = { type, ...(nullable && { nullable: true }) };
    const controls: Record<string, unknown> = {};
    const r = rnd();
    const numericBefore = numericLeaves.filter((q) => q !== p);
    if (r < 0.33 && numericBefore.length && (type === 'number' || type === 'integer' || type === 'string' || type === 'boolean')) {
      const a = pick(numericBefore);
      const b = chance(0.5) ? pick(numericBefore) : undefined;
      const ra = chance(0.5) ? rel(p, a) : a;
      const expr = type === 'boolean' ? `(${ra} ?? 0) > 3`
        : type === 'string' ? `"v" + (${ra} ?? 0)`
        : b !== undefined ? `(${ra} ?? 0) + (${rel(p, b)} ?? 0)${chance(0.3) ? ' + (@.k ?? 0)' : ''}` : `(${ra} ?? 1) * 2`;
      controls.derived = expr;
    } else if (r < 0.66) {
      schema.default = chance(0.85) ? scalarValue(type) : pick(['7', 3, 'z']);
    }
    if (chance(0.2) && numericBefore.length) controls.visible = `(${rel(p, pick(numericBefore))} ?? 0) > 1`;
    if (chance(0.15)) controls.readOnly = chance(0.5) ? '@.ro === true' : (numericBefore.length ? `(${rel(p, pick(numericBefore))} ?? 0) < 0` : true);
    if (chance(0.1)) controls.disabled = chance(0.5) ? `@.k > 2` : true;
    if (chance(0.05)) schema.readOnly = true;
    if (Object.keys(controls).length) schema.controls = controls;
    properties[name] = schema;
    leaves.push({ path: p, type, nullable });
    if (type === 'number' || type === 'integer') numericLeaves.push(p);
    else if (type === 'string') stringLeaves.push(p);
    else boolLeaves.push(p);
  }
  const required = names.filter(() => chance(0.3));
  return { type: 'object', properties, ...(required.length && { required }) };
};
const schema = makeObject('', 0);

// ---- values -----------------------------------------------------------------------------------------------------
const anyValue = (type?: string): unknown => {
  const r = rnd();
  if (type && r < 0.55) return scalarValue(type);
  if (r < 0.65) return undefined;
  if (r < 0.72) return null;
  if (r < 0.8) return pick(['3', '1e1', 'true', '0x', '']);
  if (r < 0.88) return pick([true, false, 4, -1, 0.5]);
  if (r < 0.93) return { z: 1 };
  return pick(['q', 11]);
};
const objectValue = (path: string, depth: number): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const l of leaves) {
    if (!l.path.startsWith(path + '/')) continue;
    const restPath = l.path.slice(path.length + 1).split('/');
    if (chance(0.45)) continue;
    let at: any = out;
    for (let i = 0; i < restPath.length - 1; i++) at = at[restPath[i]] ??= {};
    at[restPath.at(-1)!] = anyValue(l.type);
  }
  if (chance(0.3)) out[`extra${Math.floor(rnd() * 3)}`] = pick([1, 'e', { deep: true }]);
  if (depth === 0 && chance(0.1)) return pick([{} as any, out]);
  return out;
};
const contextValue = () => ({ k: pick([0, 1, 3, 5]), ro: chance(0.5), ...(chance(0.2) && { other: 'x' }) });

// ---- tracing ----------------------------------------------------------------------------------------------------
const enc = (v: unknown): unknown => JSON.parse(JSON.stringify(v, (_k, x) =>
  x === undefined ? '§undef' : typeof x === 'number' && (Number.isNaN(x) || !Number.isFinite(x)) ? `§${x}` : Object.is(x, -0) ? '§-0' : x) ?? '"§undef"');
const lines: string[] = [];
let events: unknown[][] = [];
const subscribed = new WeakSet<object>();
const walk = (node: any, visit: (n: any) => void) => {
  visit(node);
  for (const c of node.children ?? []) walk(c, visit);
};
const subscribeAll = (root: any) => walk(root, (n) => {
  if (subscribed.has(n)) return;
  subscribed.add(n);
  n.subscribe((e: any) => events.push(eventFields === 'options' ? [n.path, e.type, enc(e.options)] : [n.path, e.type]));
});
const snapshot = (root: any) => {
  const nodes: unknown[] = [];
  walk(root, (n) => nodes.push([n.path, enc(n.value), enc(n.outputValue), n.strategy, enc(n.jsonSchema), enc(n.source), enc(n.extras),
    enc(n.defaultValue), n.isRequired, n.isMisfit, n.isVisible, n.isReadOnly, n.isDisabled, n.isActive, n.type, enc(n.schemaType), n.isNullable,
    enc(n.misfits), n.isDivergent, enc(n.watchValues), (n.children ?? []).length]));
  return nodes;
};
let root: any;
let context: Record<string, unknown> = contextValue();
const mount = () => {
  root = buildFieldNodeTree({ jsonSchema: schema, defaultValue: chance(0.8) ? objectValue('', 0) : undefined, context, validationMode: 0 });
  mountFieldNode(root);
  subscribeAll(root);
};
const nodeAt = (path: string) => (path === '' ? root : root.find(path));
const ops = Number(opsText);
const kinds = { mount: 0, leaf: 0, object: 0, context: 0, reset: 0, batch: 0 };
for (let op = 0; op <= ops; op++) {
  events = [];
  let label: unknown;
  let error: string | undefined;
  try {
    if (op === 0 || (op % 50 === 0)) {
      kinds.mount++;
      mount();
      label = ['mount'];
    } else {
      const r = rnd();
      if (r < 0.45) {
        const l = pick(leaves);
        const v = anyValue(l.type);
        kinds.leaf++;
        label = ['leaf', l.path, enc(v)];
        nodeAt(l.path)?.setValue(v);
      } else if (r < 0.62) {
        const p = pick(objects);
        const v = objectValue(p, p === '' ? 0 : 1);
        kinds.object++;
        label = ['object', p, enc(v)];
        nodeAt(p)?.setValue(v);
      } else if (r < 0.72) {
        context = contextValue();
        kinds.context++;
        label = ['context', enc(context)];
        setContext(root, context);
      } else if (r < 0.84) {
        const p = chance(0.5) ? pick(objects) : pick(leaves).path;
        kinds.reset++;
        label = ['reset', p];
        nodeAt(p)?.resetSubtree();
      } else {
        const members = [pick(leaves), pick(leaves), pick(leaves)].map((l) => [l.path, anyValue(l.type)] as const);
        kinds.batch++;
        label = ['batch', enc(members)];
        root.batch(() => { for (const [p, v] of members) nodeAt(p)?.setValue(v); });
      }
    }
  } catch (e) {
    error = String((e as Error)?.message ?? e).slice(0, 200);
  }
  lines.push(JSON.stringify({ op, label, error, root: enc(root?.value), events, nodes: root ? snapshot(root) : null }));
}
writeFileSync(out, lines.join('\n') + '\n');
const hooked = (globalThis as any).__p5counters;
console.log(`trace-b seed=${seedText} fields=${fields} leaves=${leaves.length} objects=${objects.length} kinds=${JSON.stringify(kinds)} lines=${lines.length} core=${hooked ? JSON.stringify(hooked) : "none"} identityChecks=${identity.checks} identityMismatches=${identity.mismatches} mergeReused=${mergeCheck.reused} mergeMismatches=${mergeCheck.mismatches} keyFast=${keyCheck.fast} keyMismatches=${keyCheck.mismatches} ${JSON.stringify(identity.cases).slice(0, 400)}`);
