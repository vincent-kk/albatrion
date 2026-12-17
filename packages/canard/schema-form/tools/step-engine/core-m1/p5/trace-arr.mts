import { fileURLToPath as localPath } from 'node:url';
// Usage (from the schema-form package directory):
//   node --import tsx [--import harness/register.mjs] trace-arr.mts <seed> <ops> <out.jsonl>
// Payment 2, unit AH: the array arm of check B (trace-b.mts stays the plain arm, unchanged). One generated form per
// seed: root scalars (defaults, derived), arrays of scalars, arrays of objects with m fields (defaults and derived
// values inside items, reading a sibling in the item or a root field), a tuple prefix with a tail, a nested array in
// items, an array under an object; no gate, no injectTo, no terminal option. Operations: the six verbs (push, pop,
// insert, remove, update, clear; static positions, out of range included), leaf writes, whole array and root writes,
// context changes, loads (mount), subtree resets, batches mixing verbs and writes. After every operation one line:
// every node's public getters as trace-b plus name and depth, the listener notifications (path, type and every field
// of the options), and the verb's return value.
import { writeFileSync } from 'node:fs';

const PKG = localPath(new URL('../../../..', import.meta.url));
const { buildFieldNodeTree } = await import(`${PKG}/src/core/surface/utils/binding/buildFieldNodeTree.ts`);
const { mountFieldNode } = await import(`${PKG}/src/core/surface/utils/binding/mountFieldNode.ts`);
const { setContext } = await import(`${PKG}/src/core/surface/runtime/setContext.ts`);

const [seedText, opsText, out] = process.argv.slice(2);
let s = Number(seedText) * 104729 + 31;
const rnd = () => {
  s |= 0; s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)];
const chance = (p: number) => rnd() < p;
const scalarValue = (type: string) => {
  switch (type) {
    case 'string': return pick(['a', 'b', '', '12', 'x y']);
    case 'number': return pick([0, 1, 2.5, -3, 7]);
    case 'integer': return pick([0, 1, 2, -3, 9]);
    case 'boolean': return pick([true, false]);
  }
};
const junk = () => pick<unknown>([undefined, null, '3', 'true', 4, { z: 1 }, [1], false]);

// ---- schema generator -------------------------------------------------------------------------------------------
type ArrayKind = 'scalars' | 'objects' | 'tuple';
interface ArrayDef { path: string; kind: ArrayKind; itemType?: string; props?: { name: string; type: string }[]; nested?: string }
const arrays: ArrayDef[] = [];
const leafPaths: string[] = [];
const resetPaths: string[] = [''];
const rootNumeric: string[] = [];
const properties: Record<string, unknown> = {};
const rootCount = 2 + Math.floor(rnd() * 4);
for (let i = 0; i < rootCount; i++) {
  const type = pick(['number', 'integer', 'string', 'boolean']);
  const schema: Record<string, unknown> = { type };
  if (chance(0.4)) schema.default = scalarValue(type);
  else if (rootNumeric.length && type !== 'boolean' && chance(0.5)) schema.controls = { derived: type === 'string' ? `"v" + (${pick(rootNumeric)} ?? 0)` : `(${pick(rootNumeric)} ?? 1) * 2` };
  properties[`f${i}`] = schema;
  leafPaths.push(`/f${i}`);
  if (type === 'number' || type === 'integer') rootNumeric.push(`/f${i}`);
}
const itemSchema = (def: ArrayDef): Record<string, unknown> => {
  if (def.kind === 'scalars') return { type: def.itemType, ...(chance(0.4) && { default: scalarValue(def.itemType!) }) };
  const props: Record<string, unknown> = {};
  def.props!.forEach((p, j) => {
    const schema: Record<string, unknown> = { type: p.type };
    const r = rnd();
    if (r < 0.35) schema.default = scalarValue(p.type);
    else if (r < 0.65 && j > 0 && p.type !== 'boolean') {
      const sib = def.props!.slice(0, j).find((q) => q.type === 'number' || q.type === 'integer');
      const read = sib ? `../${sib.name}` : rootNumeric.length ? pick(rootNumeric) : undefined;
      const other = rootNumeric.length && chance(0.4) ? ` + (${pick(rootNumeric)} ?? 0)` : '';
      if (read) schema.controls = { derived: p.type === 'string' ? `"i" + (${read} ?? 0)` : `(${read} ?? 1) * 2${other}` };
    }
    if (chance(0.15)) schema.controls = { ...(schema.controls as object), readOnly: '@.ro === true' };
    props[p.name] = schema;
  });
  if (def.nested) props[def.nested] = { type: 'array', items: { type: 'string', ...(chance(0.5) && { default: 'n' }) } };
  const required = def.props!.filter(() => chance(0.3)).map((p) => p.name);
  return { type: 'object', properties: props, ...(required.length && { required }) };
};
const arraySchema = (def: ArrayDef): Record<string, unknown> => {
  if (def.kind === 'tuple') return { type: 'array', prefixItems: [{ type: 'string', default: 't' }, { type: 'number' }], items: { type: 'number', ...(chance(0.5) && { default: 5 }) } };
  return { type: 'array', items: itemSchema(def) };
};
const newArray = (path: string, kind: ArrayKind): ArrayDef => {
  const def: ArrayDef = { path, kind };
  if (kind === 'scalars') def.itemType = pick(['number', 'string', 'integer']);
  if (kind === 'objects') {
    const m = pick([1, 2, 3, 5, 8]);
    def.props = Array.from({ length: m }, (_, j) => ({ name: `p${j}`, type: pick(['number', 'number', 'integer', 'string', 'boolean']) }));
    if (chance(0.3)) def.nested = 'tags';
  }
  arrays.push(def);
  return def;
};
const kinds: ArrayKind[] = ['objects', pick(['scalars', 'tuple', 'objects']), pick(['scalars', 'tuple'])];
const arrayCount = 2 + Math.floor(rnd() * 2);
for (let i = 0; i < arrayCount; i++) properties[`a${i}`] = arraySchema(newArray(`/a${i}`, kinds[i]));
if (chance(0.5)) properties.o = { type: 'object', properties: { list: arraySchema(newArray('/o/list', pick(['scalars', 'objects']))), g: { type: 'number', default: 1 } } };
if (chance(0.4)) {
  const first = arrays.find((a) => a.kind === 'objects')!;
  const p = first.props!.find((q) => q.type === 'number' || q.type === 'integer');
  if (p) properties.sum = { type: 'number', controls: { derived: `(${first.path}/0/${p.name} ?? 0) + 1` } };
}
const schema = { type: 'object', properties };
const arrayPaths = arrays.map((a) => a.path);
for (const a of arrays) {
  resetPaths.push(a.path);
  for (let k = 0; k < 4; k++) {
    resetPaths.push(`${a.path}/${k}`);
    if (a.kind === 'objects') {
      for (const p of a.props!) leafPaths.push(`${a.path}/${k}/${p.name}`);
      if (a.nested) { arrayPaths.push(`${a.path}/${k}/${a.nested}`); leafPaths.push(`${a.path}/${k}/${a.nested}/0`); }
    } else leafPaths.push(`${a.path}/${k}`);
  }
}
if (properties.sum) leafPaths.push('/sum');
if (properties.o) leafPaths.push('/o/g');

// ---- values -----------------------------------------------------------------------------------------------------
const defOf = (path: string) => arrays.find((a) => a.path === path);
const itemValue = (path: string): unknown => {
  if (chance(0.12)) return junk();
  const def = defOf(path);
  if (!def) return pick(['s', 'n', '', 3]);
  if (def.kind === 'scalars') return scalarValue(def.itemType!);
  if (def.kind === 'tuple') return pick<unknown>([1, 2.5, -3, 'u']);
  const v: Record<string, unknown> = {};
  for (const p of def.props!) {
    const roll = rnd();
    if (roll < 0.6) v[p.name] = chance(0.85) ? scalarValue(p.type) : junk();
    else if (roll < 0.62) v[p.name] = undefined;
  }
  if (def.nested && chance(0.4)) v[def.nested] = pick([['x'], [], ['y', 'z']]);
  if (chance(0.1)) v.extra = 1;
  return v;
};
const arrayValue = (path: string): unknown => {
  if (chance(0.1)) return pick<unknown>([null, undefined, 'x', {}]);
  const def = defOf(path);
  const n = Math.floor(rnd() * 5);
  if (def?.kind === 'tuple') return [pick(['p', 'q', 3]), pick([1, 'w', 2]), ...Array.from({ length: Math.max(0, n - 2) }, () => itemValue(path))];
  return Array.from({ length: n }, () => itemValue(path));
};
const rootValue = (): Record<string, unknown> => {
  const v: Record<string, unknown> = {};
  for (const name of Object.keys(properties)) {
    if (chance(0.4)) continue;
    if (name.startsWith('a')) v[name] = arrayValue(`/${name}`);
    else if (name === 'o') v.o = chance(0.7) ? { list: arrayValue('/o/list'), g: pick([2, 'g']) } : {};
    else v[name] = chance(0.8) ? scalarValue(pick(['number', 'string', 'boolean'])) : junk();
  }
  return v;
};
const contextValue = () => ({ k: pick([0, 1, 3, 5]), ro: chance(0.5) });
const leafValue = () => (chance(0.75) ? scalarValue(pick(['number', 'integer', 'string', 'boolean'])) : junk());
const index = () => pick([-1, 0, 0, 1, 1, 2, 3, 5]);

// ---- tracing ----------------------------------------------------------------------------------------------------
const enc = (v: unknown): unknown => JSON.parse(JSON.stringify(v, (_k, x) =>
  x === undefined ? '§undef' : typeof x === 'number' && (Number.isNaN(x) || !Number.isFinite(x)) ? `§${x}` : Object.is(x, -0) ? '§-0' : x) ?? '"§undef"');
const lines: string[] = [];
let events: [string, number, unknown][] = [];
const subscribed = new WeakSet<object>();
const walk = (node: any, visit: (n: any) => void) => {
  visit(node);
  for (const c of node.children ?? []) walk(c, visit);
};
const subscribeAll = (root: any) => walk(root, (n) => {
  if (subscribed.has(n)) return;
  subscribed.add(n);
  n.subscribe((e: any) => events.push([n.path, e.type, enc(e.options)]));
});
const snapshot = (root: any) => {
  const nodes: unknown[] = [];
  walk(root, (n) => nodes.push([n.path, enc(n.value), enc(n.outputValue), n.strategy, enc(n.jsonSchema), enc(n.source), enc(n.extras),
    enc(n.defaultValue), n.isRequired, n.isMisfit, n.isVisible, n.isReadOnly, n.isDisabled, n.isActive, n.type, enc(n.schemaType), n.isNullable,
    enc(n.misfits), n.isDivergent, enc(n.watchValues), (n.children ?? []).length, n.name, n.depth]));
  return nodes;
};
let root: any;
let context: Record<string, unknown> = contextValue();
const mount = () => {
  root = buildFieldNodeTree({ jsonSchema: schema, defaultValue: chance(0.85) ? rootValue() : undefined, context, validationMode: 0 });
  mountFieldNode(root);
};
const nodeAt = (path: string) => (path === '' ? root : root.find(path));
const VERBS = ['push', 'push', 'pop', 'insert', 'insert', 'remove', 'remove', 'update', 'update', 'clear'] as const;
const verbOp = (): [unknown[], () => unknown] => {
  const path = pick(arrayPaths);
  const verb = pick(VERBS);
  const k = verb === 'insert' || verb === 'remove' || verb === 'update' ? index() : undefined;
  const v = verb === 'push' || verb === 'insert' || verb === 'update' ? (verb !== 'update' && chance(0.2) ? undefined : itemValue(path)) : undefined;
  const label = [verb, path, k, enc(v)];
  const run = () => {
    const node = nodeAt(path);
    if (!node) return '§nonode';
    switch (verb) {
      case 'push': return node.push(v);
      case 'pop': return node.pop();
      case 'insert': return node.insert(k, v);
      case 'remove': return node.remove(k);
      case 'update': return node.update(k, v);
      case 'clear': return node.clear();
    }
  };
  return [label, run];
};
const writeOp = (): [unknown[], () => unknown] => {
  if (chance(0.6)) {
    const p = pick(leafPaths);
    const v = leafValue();
    return [['leaf', p, enc(v)], () => nodeAt(p)?.setValue(v)];
  }
  const p = pick(arrayPaths);
  const v = arrayValue(p);
  return [['array', p, enc(v)], () => nodeAt(p)?.setValue(v)];
};
const ops = Number(opsText);
const counts: Record<string, number> = {};
for (let op = 0; op <= ops; op++) {
  events = [];
  let label: unknown;
  let error: string | undefined;
  let result: unknown;
  try {
    if (op === 0 || op % 50 === 0) {
      label = ['mount'];
      mount();
    } else {
      const r = rnd();
      let run: () => unknown;
      if (r < 0.4) [label, run] = verbOp();
      else if (r < 0.62) [label, run] = writeOp();
      else if (r < 0.68) { const v = rootValue(); label = ['root', enc(v)]; run = () => root.setValue(v); }
      else if (r < 0.75) { context = contextValue(); label = ['context', enc(context)]; run = () => setContext(root, context); }
      else if (r < 0.87) { const p = pick(resetPaths); label = ['reset', p]; run = () => nodeAt(p)?.resetSubtree(); }
      else {
        const members = [chance(0.5) ? verbOp() : writeOp(), chance(0.5) ? verbOp() : writeOp(), verbOp()];
        label = ['batch', members.map((m) => m[0])];
        run = () => { const rs: unknown[] = []; root.batch(() => { for (const m of members) rs.push(m[1]()); }); return rs; };
      }
      counts[(label as unknown[])[0] as string] = (counts[(label as unknown[])[0] as string] ?? 0) + 1;
      result = run();
    }
  } catch (e) {
    error = String((e as Error)?.message ?? e).slice(0, 200);
  }
  if (root) subscribeAll(root);
  lines.push(JSON.stringify({ op, label, error, result: enc(result), root: enc(root?.value), events, nodes: root ? snapshot(root) : null }));
}
writeFileSync(out, lines.join('\n') + '\n');
console.log(`trace-arr seed=${seedText} arrays=${JSON.stringify(arrays.map((a) => [a.path, a.kind, a.props?.length ?? 0, a.nested ?? '']))} counts=${JSON.stringify(counts)} lines=${lines.length}`);
