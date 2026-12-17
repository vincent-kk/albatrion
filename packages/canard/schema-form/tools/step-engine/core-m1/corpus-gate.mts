import { fileURLToPath as localPath } from 'node:url';
// Usage (from the schema-form package directory): node --import tsx corpus-gate.mts <a|b|c> [noinject]
// Probe C2 item 2: run the gate-loop detector (Q1) over the repository's schemas and judge every refusal with the
// reference: a load of the schema (with the value found beside it, else {}) that ends without a budget error is a
// false refusal. (a) every non-test module under src/core/engine/__tests__, imported, its exports walked for schemas;
// (b) self-contained object literals with if/oneOf/anyOf/active in docs/ and stories/ (text extraction, evaluated
// only when they contain no identifier); (c) the probe's own generators with the gate loop mode off.
import { readdirSync, readFileSync, statSync } from 'node:fs';
const PKG = localPath(new URL('../../..', import.meta.url));
const P = localPath(new URL('.', import.meta.url));
const engine = await import(`${P}/engine.ts`);
const { predicate, provider } = await import(`${P}/fixtures/conditions/predicate.mts`);
engine.setConditionPredicate(predicate);
if (process.argv.includes('noinject')) engine.detector.injection = false;
const { referenceEngine } = await import(`${P}/fixtures/reference/refEngine.mts`);
referenceEngine.useSwitches({ conditionProvider: provider });
const source = process.argv[2];
const walkFiles = (dir: string, keep: (f: string) => boolean, out: string[] = []) => {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules') continue;
    const f = `${dir}/${name}`;
    if (statSync(f).isDirectory()) walkFiles(f, keep, out);
    else if (keep(f)) out.push(f);
  }
  return out;
};
const isSchema = (v: any) => v && typeof v === 'object' && !Array.isArray(v) && (v.type === 'object' || (v.type === undefined && v.properties && typeof v.properties === 'object')) && (v.properties || v.oneOf || v.anyOf || v.allOf || v.if);
// Optional 'strip': constraint-only keywords are removed before compiling (they add no edge to the relation, Q1), and a
// branch property left empty by that is dropped when its host declares the name; an `if` condition is kept whole.
const CONSTRAINTS = new Set(['enum', 'const', 'required', 'title', 'description', 'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'minLength', 'maxLength', 'pattern', 'format', 'minItems', 'maxItems', 'uniqueItems', 'examples', 'errorMessages', 'multipleOf', 'placeholder', 'minProperties', 'maxProperties']);
const stripping = process.argv.includes('strip');
const strip = (v: any, hostProps: Record<string, unknown> | null): any => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
  const out: any = {};
  for (const [k, x] of Object.entries(v)) {
    if (CONSTRAINTS.has(k)) continue;
    if (k === 'if') { out[k] = x; continue; }
    if (k === 'properties' && x && typeof x === 'object') {
      const props: any = {};
      for (const [n, d] of Object.entries(x as any)) {
        const sd = strip(d, null);
        if (hostProps && n in hostProps && sd && typeof sd === 'object' && Object.keys(sd).length === 0) continue;
        props[n] = sd;
      }
      out[k] = props;
    } else if ((k === 'oneOf' || k === 'anyOf' || k === 'allOf') && Array.isArray(x)) out[k] = x.map((b) => strip(b, (v as any).properties ?? {}));
    else if ((k === 'then' || k === 'else') && x && typeof x === 'object') out[k] = strip(x, (v as any).properties ?? {});
    else if (k === 'items' || k === '$defs' || k === 'definitions') out[k] = k === 'items' ? strip(x, null) : Object.fromEntries(Object.entries(x as any).map(([n, d]) => [n, strip(d, null)]));
    else out[k] = x;
  }
  if (out.type === undefined && out.properties) out.type = 'object';
  return out;
};
const VALUE_KEYS = ['load', 'value', 'initialValue', 'initial', 'data', 'defaultValue'];
type Found = { where: string; schema: any; value: unknown; steps?: any[] };
const found: Found[] = [];
const seen = new Set<string>();
const key = (s: any) => { try { return JSON.stringify(s, (_k, v) => (typeof v === 'function' ? `fn:${String(v).slice(0, 60)}` : v)); } catch { return Math.random().toString(); } };
const harvest = (v: any, where: string, depth: number, parent: any, visited: Set<any>) => {
  if (!v || typeof v !== 'object' || visited.has(v) || depth > 8) return;
  visited.add(v);
  if (isSchema(v)) {
    const k = key(v);
    if (!seen.has(k)) {
      seen.add(k);
      let value: unknown = {};
      for (const vk of VALUE_KEYS) if (parent && parent[vk] && typeof parent[vk] === 'object') { value = parent[vk].value && vk === 'load' ? parent[vk].value : parent[vk]; break; }
      found.push({ where, schema: v, value, steps: parent && Array.isArray(parent.steps) ? parent.steps : undefined });
    }
    return;
  }
  if (Array.isArray(v)) v.forEach((x, i) => harvest(x, `${where}[${i}]`, depth + 1, v, visited));
  else for (const [k, x] of Object.entries(v)) harvest(x, `${where}.${k}`, depth + 1, v, visited);
};
const loaded: string[] = [];
const failed: string[] = [];
if (source === 'a') {
  const files = walkFiles(`${PKG}/src/core/engine/__tests__`, (f) => /\.(ts|mts|mjs)$/.test(f) && !/\.(test|spec|bench)\.ts$/.test(f));
  for (const f of files) {
    try {
      const mod = await import(f);
      loaded.push(f);
      for (const [name, v] of Object.entries(mod)) harvest(v, `${f.slice(PKG.length + 1)}:${name}`, 0, null, new Set());
    } catch (e) {
      failed.push(`${f.slice(PKG.length + 1)} ${String(e).slice(0, 80)}`);
    }
  }
} else if (source === 'b') {
  const files = [...walkFiles(`${PKG}/docs`, (f) => /\.(md|mdx|ts|tsx)$/.test(f)), ...walkFiles(`${PKG}/stories`, (f) => /\.(ts|tsx|mdx)$/.test(f))];
  for (const f of files) {
    const text = readFileSync(f, 'utf8');
    loaded.push(f);
    let skipUntil = -1;
    for (let i = text.indexOf('{'); i >= 0; i = text.indexOf('{', i + 1)) {
      if (i < skipUntil) continue;
      if (!/^\{\s*['"]?(type|properties|oneOf|anyOf|allOf|if)['"]?\s*:/.test(text.slice(i, i + 40))) continue;
      // Balanced braces, skipping string literals.
      let depth = 0, j = i, q = '';
      for (; j < text.length; j++) {
        const c = text[j];
        if (q) { if (c === '\\') j++; else if (c === q) q = ''; continue; }
        if (c === "'" || c === '"' || c === '`') q = c;
        else if (c === '{') depth++;
        else if (c === '}' && --depth === 0) break;
      }
      const literal = text.slice(i, j + 1).replace(/\s+as const\b/g, '');
      skipUntil = j;
      if (!/\b(if|oneOf|anyOf|active)\b/.test(literal)) continue;
      let v: unknown;
      try { v = new Function(`"use strict"; return (${literal});`)(); } catch (e) { failed.push(`${f.slice(PKG.length + 1)}@${i} not self-contained: ${String(e).slice(0, 60)}`); continue; }
      harvest(v, `${f.slice(PKG.length + 1)}@${text.slice(0, i).split('\n').length}`, 0, null, new Set());
    }
  }
} else {
  const runs: [string, string[]][] = [];
  for (const mode of ['presence', 'select', 'departure', 'edge', 'virtual', 'cread', 'wait', 'local', 'ifs', 'union']) for (let s = 1; s <= 8; s++) runs.push([`diff-types.mts`, [mode, String(s), '0', `${P}/engine.ts`]]);
  for (const mode of ['', 'cread', 'inject', 'xloop']) for (let s = 1; s <= 8; s++) runs.push([`diff-arr.mts`, [String(s), '0', 'reference', `${P}/engine.ts`, mode]]);
  for (const mode of ['', 'converge']) for (let s = 1; s <= 8; s++) runs.push([`diff-cyc.mts`, [String(s), '0', `${P}/engine.ts`, mode]]);
  let n = 0;
  for (const [script, args] of runs) {
    process.argv = [process.argv[0], `${P}/${script}`, ...args];
    let got: Found | null = null;
    (globalThis as any).__harvest = (schema: any, value: unknown) => { got = { where: `${script} ${args.filter((a) => !a.includes('/')).join(' ')}`, schema, value }; };
    try { await import(`${P}/${script}?run=${n++}`); } catch (e) { if (!String(e).includes('harvested')) failed.push(`${script} ${args.join(' ')} ${String(e).slice(0, 80)}`); }
    if (got) { found.push(got); loaded.push(script); }
  }
}
let accepted = 0, unsupported = 0, refused = 0, settles = 0, budget = 0, refThrows = 0;
const reasons: Record<string, number> = {};
const refusals: string[] = [];
for (const entry of found) {
  const { where, value } = entry;
  const schema = stripping ? strip(entry.schema, null) : entry.schema;
  try {
    engine.compile(schema);
    accepted++;
  } catch (e) {
    const m = String(e);
    if (m.includes('unsupported')) { unsupported++; const r = m.replace(/ at .*| [\/"].*/, '').slice(0, 60); reasons[r] = (reasons[r] ?? 0) + 1; continue; }
    if (!m.includes('refused')) { unsupported++; reasons['other: ' + m.slice(0, 50)] = (reasons['other: ' + m.slice(0, 50)] ?? 0) + 1; continue; }
    refused++;
    let verdict: string;
    try {
      const r = referenceEngine.create(schema, value);
      // The scene's own plain writes (not merges) follow the load; a budget error at any of them counts.
      let error = r.error;
      let applied = 0;
      for (const st of entry.steps ?? []) {
        if (error || typeof st?.set !== 'string' || st.merge) continue;
        r.writePath(st.set === '/' ? '' : st.set, st.value);
        applied++;
        error = r.error;
      }
      verdict = (error ? `reference budget error ${JSON.stringify(error)}` : 'reference settles (FALSE REFUSAL)') + ` after load and ${applied} scene writes`;
      r.error;
      if (r.error) budget++; else settles++;
    } catch (re) { verdict = `reference throws ${String(re).slice(0, 80)}`; refThrows++; }
    refusals.push(`${where}\n    ${m.replace('Error: ', '').slice(0, 300)}\n    ${verdict}`);
  }
}
console.log(`corpus-gate source=${source} strip=${stripping} injectionClause=${engine.detector.injection} modulesOrFilesLoaded=${new Set(loaded).size} failedToLoad=${failed.length} schemas=${found.length} accepted=${accepted} unsupported=${unsupported} refused=${refused} referenceSettles=${settles} referenceBudgetError=${budget} referenceThrows=${refThrows}`);
for (const r of refusals) console.log('REFUSED', r);
console.log('UNSUPPORTED reasons', JSON.stringify(Object.entries(reasons).sort((a, b) => b[1] - a[1]).slice(0, 12)));
for (const f of failed.slice(0, 400)) console.log('FAILED', f);
