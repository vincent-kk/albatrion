// Schema and random draws copied from ../../diff-types.mts; operation calls return verb descriptions.
import type { ReadLive, Workload } from './workload-types.mts';

export function typesWorkload(mode: string, seedText: string): Workload {
  let seed = Number(seedText) >>> 0 || 1;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const pick = <T,>(xs: T[]): T => xs[Math.floor(rand() * xs.length)];
  const int = () => Math.floor(rand() * 11) - 5;
  // Mixed values: numbers (fractions, -0), number spellings, booleans and their spellings, null, strings, '' and containers.
  // Probe C item 6 'local' mode: half the values have an output equal to absence at their path ('' and empty containers).
  const VALUES = (): unknown => (mode === 'local' && rand() < 0.5 ? pick<unknown>(['', {}, [], '']) : VALUES0());
  const VALUES0 = () => pick<unknown>([int(), int(), 2.5, -0, String(int()), ' 2', '1e1', '9007199254740993', 'true', 'false',
    true, false, null, 'x', 'y', '', { a: int() }, {}, [int(), 'x'], [], 1, 0]);
  const TYPES: any[] = [{ type: 'number' }, { type: 'number' }, { type: 'integer' }, { type: 'string' }, { type: 'string' }, { type: 'boolean' },
    { type: 'null' }, { type: ['string', 'number'] }, { type: ['number', 'null'] }, { type: 'number', nullable: true },
    { type: ['boolean', 'string'] }, { type: 'object', options: { terminal: true }, properties: { q: { type: 'number' } } },
    { type: 'array', options: { terminal: true }, items: { type: 'number' } }];
  const typed = () => pick(TYPES);
  const ptr = (path: string[]) => (path.length ? '/' + path.join('/') : '');
  const rel = (from: string[], to: string[]) => {
    let common = 0;
    while (common < to.length && common < from.length && to[common] === from[common]) common++;
    return [...Array(from.length - common).fill('..'), ...to.slice(common)].join('/');
  };
  const isUnder = (path: string[], top: string[]) => top.every((s, i) => path[i] === s);

  // Schema model: objects hold props; a leaf is a number field. `gate` is a controls.active expression.
  type Leaf = { kind: 'leaf'; path: string[]; derived?: string; dflt?: unknown; gate?: string; chain: number; ty?: any };
  type Obj = { kind: 'obj'; path: string[]; props: Record<string, Node>; gate?: string; branches?: Branch[]; style?: string; groups?: { name: string; fields: string[] }[] };
  type Branch = { gate: string; props: Record<string, Node>; tags?: string[] };
  // Item 2 'select' mode: each host picks a selection style: exclusive oneOf gates, overlapping oneOf/anyOf gates,
  // a discriminator with const/enum tags, or allOf fragments.
  const STYLES = ['gate', 'overlap', 'disc', 'allOf'];
  type Node = Leaf | Obj;
  const contextKeys = ['k0', 'k1', 'k2'];
  const allLeaves: Leaf[] = [];
  const allObjects: Obj[] = [];

  const condition = (owner: string[], candidates: Leaf[]): string => {
    const a = pick(candidates);
    const atom = (l: Leaf) => pick([`${rel(owner, l.path)} > 0`, `${rel(owner, l.path)} !== 2`, `${rel(owner, l.path)} <= 1`,
      `typeof ${rel(owner, l.path)} === "string"`, `${rel(owner, l.path)} === undefined`, `${rel(owner, l.path)} === "x"`, `${rel(owner, l.path)} === true`]);
    const ctx = () => `@.${pick(contextKeys)} ${pick(['===', '!=='])} ${Math.floor(rand() * 3)}`;
    const r = rand();
    if (r < 0.3) return atom(a);
    if (r < 0.5) return ctx();
    if (r < 0.75) return `${atom(a)} && ${ctx()}`;
    return `${atom(a)} || ${atom(pick(candidates))}`;
  };
  const formula = (leaf: Leaf, candidates: Leaf[]) => {
    const a = pick(candidates);
    const b = rand() < 0.5 ? pick(candidates) : undefined;
    const k = Math.floor(rand() * 5) + 1;
    leaf.chain = Math.max(a.chain, b?.chain ?? 0) + 1;
    return b
      ? pick([`${rel(leaf.path, a.path)} + ${rel(leaf.path, b.path)}`, `(${rel(leaf.path, a.path)} - ${rel(leaf.path, b.path)}) * ${k}`,
          `${rel(leaf.path, a.path)} === undefined ? ${rel(leaf.path, b.path)} : ${rel(leaf.path, a.path)}`])
      : pick([`${rel(leaf.path, a.path)} + ${k}`, `(${rel(leaf.path, a.path)} + 1) * ${k} - 3`, `${rel(leaf.path, a.path)} + "s"`,
          `typeof ${rel(leaf.path, a.path)} === "number" ? "n" : ${rel(leaf.path, a.path)} === "x"`, `!${rel(leaf.path, a.path)}`]);
  };

  const root: Obj = { kind: 'obj', path: [], props: {} };
  allObjects.push(root);
  if ((mode === 'presence' || mode === 'departure' || mode === 'edge' || mode === 'virtual' || mode === 'cread' || mode === 'wait' || mode === 'local')) {
    for (let i = 0; i < 10; i++) {
      const parent = pick(allObjects.filter((o) => o.path.length < 3));
      const child: Obj = { kind: 'obj', path: [...parent.path, `o${i}`], props: {} };
      parent.props[`o${i}`] = child;
      allObjects.push(child);
    }
    for (let i = 0; i < 40; i++) {
      const parent = pick(allObjects);
      const leaf: Leaf = { kind: 'leaf', path: [...parent.path, `f${i}`], chain: 0 };
      const earlier = allLeaves.filter((l) => l.chain < 3);
      if (i > 2 && rand() < 0.33 && earlier.length) leaf.derived = formula(leaf, earlier);
      else if (rand() < (mode === 'wait' ? 0.5 : 0.2)) leaf.dflt = int();
      parent.props[`f${i}`] = leaf;
      allLeaves.push(leaf);
    }
    // Gates: about a quarter of the fields and of the objects; a gate reads earlier-declared fields outside the
    // gated subtree (sibling or cousin fields) and context keys.
    const gated = [...allLeaves, ...allObjects.slice(1)].filter(() => rand() < 0.25);
    const free = (l: Leaf) => !l.derived && !gated.some((g) => isUnder(l.path, g.path));
    for (const node of gated) {
      let outside = allLeaves.filter((l) => free(l) && !isUnder(l.path, node.path));
      // Probe C item 2 'wait' mode: gates read pending defaults where they can (MODEL 253).
      if (mode === 'wait' && rand() < 0.8 && outside.some((l) => l.dflt !== undefined)) outside = outside.filter((l) => l.dflt !== undefined);
      if (outside.length) node.gate = condition(node.path, outside);
    }
  } else {
    // Union hosts: an object with a selector `sel` and 2-4 branches gated by `./sel === i`; branch fields are
    // numbers (some derived from the host's plain fields, some with defaults), shared names across branches with a
    // different node type (number in one, object in another), and nested hosts up to depth 3.
    let n = 0;
    const host = (path: string[], depth: number): Obj => {
      const o: Obj = { kind: 'obj', path, props: {}, branches: [] };
      allObjects.push(o);
      o.style = mode === 'select' ? pick(STYLES) : mode === 'ifs' ? pick(['if', 'if', 'gate']) : 'gate';
      const sel: Leaf = o.style === 'disc' ? { kind: 'leaf', path: [...path, 'sel'], chain: 0, ty: { type: 'string' } } : { kind: 'leaf', path: [...path, 'sel'], chain: 0 };
      const base: Leaf = { kind: 'leaf', path: [...path, `b${n++}`], chain: 0 };
      o.props.sel = sel;
      o.props[base.path.at(-1)!] = base;
      allLeaves.push(sel, base);
      const count = o.style === 'if' ? 2 : 2 + Math.floor(rand() * 3);
      for (let b = 0; b < count; b++) {
        const props: Record<string, Node> = {};
        for (let f = 0; f < 2 + Math.floor(rand() * 2); f++) {
          const name = `u${n++}`;
          const leaf: Leaf = { kind: 'leaf', path: [...path, name], chain: 0 };
          const r = rand();
          if (r < 0.3) leaf.derived = formula(leaf, [base]);
          else if (r < 0.5) leaf.dflt = int();
          props[name] = leaf;
          allLeaves.push(leaf);
        }
        // A name shared by every branch: a number in even branches, an object in odd ones.
        if (b % 2 === 0) {
          const leaf: Leaf = { kind: 'leaf', path: [...path, 'shared'], chain: 0, ty: b % 4 === 0 ? { type: 'number' } : { type: 'string' } };
          props.shared = leaf;
          if (b === 0) allLeaves.push(leaf);
        } else {
          const obj: Obj = { kind: 'obj', path: [...path, 'shared'], props: { x: { kind: 'leaf', path: [...path, 'shared', 'x'], chain: 0, ty: { type: 'string' } } } };
          props.shared = obj;
          if (b === 1) allObjects.push(obj), allLeaves.push(obj.props.x as Leaf);
        }
        if (depth < 3 && rand() < 0.35) props[`h${n++}`] = host([...path, `h${n - 1}`], depth + 1);
        o.branches!.push({ gate: o.style === 'overlap' ? `./sel >= ${b}` : `./sel === ${b}`, props,
          tags: o.style === 'disc' ? (rand() < 0.5 ? [`t${b}`] : [`t${b}`, `u${b}`]) : undefined });
      }
      return o;
    };
    root.props.top = host(['top'], 1);
    root.props.plain = { kind: 'leaf', path: ['plain'], chain: 0 };
    allLeaves.push(root.props.plain as Leaf);
    if (rand() < 2) root.props.second = host(['second'], 1);
  }

  // Item 5 'virtual' mode: up to three objects get a group of 2-3 direct leaf members and a string field whose formula
  // reads the group's path (always ⊥ by MODEL line 176).
  const toSchema = (node: Node): any => {
    if (node.kind === 'leaf') {
      const controls: any = {};
      if (node.derived) controls.derived = node.derived;
      if (node.gate) controls.active = node.gate;
      if ((mode === 'departure' || mode === 'select' || mode === 'edge') && !node.path.includes('shared') && rand() < 0.35) {
        if (rand() < 0.5) controls.unsetOnInactive = rand() < 0.6;
        else controls.inactiveValue = VALUES();
      }
      node.ty ??= node.path.at(-1) === 'sel' ? { type: 'number' } : typed();
      if (node.dflt !== undefined && rand() < 0.5) node.dflt = VALUES();
      return { ...node.ty, ...(node.dflt !== undefined ? { default: node.dflt } : {}), ...(Object.keys(controls).length ? { controls } : {}) };
    }
    const out: any = { type: 'object', properties: Object.fromEntries(Object.entries(node.props).map(([k, v]) => [k, toSchema(v)])) };
    if (node.gate) out.controls = { active: node.gate };
    if (node.groups) out.options = { virtual: Object.fromEntries(node.groups.map((g: any) => [g.name, { fields: g.fields, ...(g.controls ? { controls: g.controls } : {}) }])) };
    if ((mode === 'departure' || mode === 'select' || mode === 'edge') && node.path.length && !node.path.includes('shared') && rand() < 0.3) out.controls = { ...out.controls, unsetOnInactive: rand() < 0.6 };
    if (node.branches && node.style === 'if') {
      // Probe C item 3c 'ifs' mode: if/then/else with the shared host predicate (const, enum, maximum, required).
      out.if = pick([{ properties: { sel: { const: 0 } } }, { properties: { sel: { enum: [0, 2, 4] } } }, { required: ['sel'], properties: { sel: { maximum: 0 } } }, { properties: { sel: { type: 'integer', minimum: 0, maximum: 0 } } }]);
      out.then = { properties: Object.fromEntries(Object.entries(node.branches[0].props).map(([k, v]) => [k, toSchema(v)])) };
      out.else = { properties: Object.fromEntries(Object.entries(node.branches[1].props).map(([k, v]) => [k, toSchema(v)])) };
    } else if (node.branches) {
      const keyword = node.style === 'allOf' ? 'allOf' : node.style === 'overlap' && rand() < 0.5 ? 'anyOf' : 'oneOf';
      out[keyword] = node.branches.map((b) => {
        const properties = Object.fromEntries(Object.entries(b.props).map(([k, v]) => [k, toSchema(v)]));
        if (!b.tags) return { controls: { active: b.gate }, properties };
        return { properties: { sel: b.tags.length === 1 ? { const: b.tags[0] } : { enum: b.tags }, ...properties } };
      });
      if (node.style === 'disc') out.controls = { ...out.controls, discriminator: 'sel' };
    }
    return out;
  };
  const schema = toSchema(root);

  // A random whole value of an object: every declared key (rarely one omitted); for a host, one branch's keys
  // with `sel` set to fit it.
  const randomValue = (node: Node): any => {
    if (node.kind === 'leaf') return VALUES();
    const out: any = {};
    for (const [k, v] of Object.entries(node.props)) if (rand() > (mode === 'wait' ? 0.5 : 0.1)) out[k] = randomValue(v);
    if (process.argv.includes('extras') && rand() < 0.35) out[pick(['zz', 'yy', 'xq'])] = VALUES();
    if (node.branches) {
      const b = Math.floor(rand() * node.branches.length);
      out.sel = node.branches[b].tags ? pick(node.branches[b].tags!) : b;
      for (const [k, v] of Object.entries(node.branches[b].props)) if (rand() > 0.1) out[k] = randomValue(v);
    }
    return out;
  };
  const context = () => Object.fromEntries(contextKeys.map((k) => [k, Math.floor(rand() * 3)]));
  const initialContext = context();
  const initial = randomValue(root);
  const sources = allLeaves.filter((l) => !l.derived && !l.path.includes('shared'));
  const read = new Set<string>();
  for (const l of allLeaves) for (const m of `${l.gate ?? ''} ${l.derived ?? ''}`.matchAll(/f\d+/g)) read.add(m[0]);
  for (const o of allObjects) for (const m of `${o.gate ?? ''}`.matchAll(/f\d+/g)) read.add(m[0]);
  const toggles = sources.filter((l) => read.has(l.path.at(-1)!) || l.path.at(-1) === 'sel');
  return { schema, initial: { kind: 'load', value: initial, context: initialContext }, operation };

  function operation(read: ReadLive) {
    const r = rand();
    if (mode === 'presence' && r < 0.12) return { kind: 'context' as const, value: context() };
    let target: string;
    let value: unknown;
    if (r < 0.5) {
      const leaf = pick(r < 0.3 && toggles.length ? toggles : sources);
      target = ptr(leaf.path);
      value = leaf.path.at(-1) === 'sel' ? (leaf.ty?.type === 'string' ? pick(['t0', 't1', 't2', 't3', 'u1', 'u2', 'zz']) : Math.floor(rand() * 5)) : VALUES();
    } else {
      const o = pick(allObjects.filter((x) => !x.path.includes('shared')));
      target = ptr(o.path);
      value = randomValue(o);
    }
    let path = target.split('/').slice(1);
    while (path.length && !read(ptr(path))) {
      const name = path.pop()!;
      value = { [name]: value };
    }
    return { path: ptr(path), value };
  }
}
