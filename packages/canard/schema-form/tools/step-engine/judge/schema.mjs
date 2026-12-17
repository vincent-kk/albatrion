// The small authored vocabulary used by the generator. Fail closed on an unknown predicate.
export const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
export const token = k => String(k).replaceAll('~', '~0').replaceAll('/', '~1');
export const segments = p => p === '' ? [] : p.slice(1).split('/').map(k => k.replaceAll('~1', '/').replaceAll('~0', '~'));
export const at = (v, path) => segments(path).reduce((part, k) => part?.[k], v);
export const empty = v => v === undefined || v === '' || (Array.isArray(v) ? !v.length : record(v) && !Object.keys(v).length);

// A relative condition starts at the field carrying it, including a conditional schema fragment.
export function controlPath(path, pointer) {
  if (pointer.startsWith('/')) return pointer;
  if (pointer.startsWith('#/')) return pointer.slice(1);
  const parts=segments(path);
  while (pointer.startsWith('../')) { parts.pop(); pointer=pointer.slice(3); }
  if (pointer.startsWith('./')) pointer=pointer.slice(2);
  return '/'+[...parts.map(token),pointer].join('/');
}

function admits(g, read) {
  if (g === undefined || typeof g === 'boolean') return g ?? true;
  const m = /^(\!?)([#./][\w./~-]*?)(?: === (true|false|"[^"]*"))?$/.exec(g);
  if (!m) throw Error('Unsupported gate ' + g);
  const value=read(m[2]);
  const answer = m[3] === undefined ? !!value : value === JSON.parse(m[3]);
  return m[1] ? !answer : answer;
}

function expand(declarations, inputs, selected, read) {
  const out = [];
  for (const d of declarations) {
    if (selected && !admits(d.controls?.active, read)) continue;
    out.push(d);
    let fragments = [...(d.allOf ?? [])];
    if (d.if) {
      const matches = Object.entries(d.if.properties ?? {}).every(([k, rule]) =>
        !Object.hasOwn(inputs, k) || inputs[k] === rule.const) &&
        (d.if.required ?? []).every(k => Object.hasOwn(inputs, k));
      fragments.push(...(selected ? [matches ? d.then : d.else] : [d.then, d.else]));
    }
    if (d.oneOf) {
      const key = d.controls?.discriminator;
      fragments.push(...(selected && key ? d.oneOf.filter(f => f.properties?.[key]?.const === inputs[key]) : d.oneOf));
    }
    out.push(...expand(fragments.filter(Boolean), inputs, selected, read));
  }
  return out;
}

const kindOf = d => d.type ?? (d.properties ? 'object' : d.items ? 'array' : undefined);
const nodeKind = type => Array.isArray(type)
  ? (type.filter(k => k !== 'null').length > 1 ? 'union' : type.find(k => k !== 'null') ?? 'null')
  : type === 'integer' ? 'number' : type;
export function template(ds) {
  const all = expand(ds, {}, false);
  const childDefs = new Map();
  for (const d of all) for (const [key, child] of Object.entries(d.properties ?? {})) {
    if (!childDefs.has(key)) childDefs.set(key, []);
    childDefs.get(key).push(child);
  }
  const primary = [...new Set(ds.map(kindOf).filter(Boolean).map(nodeKind))];
  const fixed = primary.length === 1 ? primary[0] : undefined;
  const container = fixed === 'object' || fixed === 'array';
  const alwaysWhole = ds.every(d => d.options?.terminal === true) && !all.some(d => d.options?.terminal === false);
  const items = all.flatMap(d => d.items ? [d.items] : []);
  const prefixLength = Math.max(0, ...all.map(d=>d.prefixItems?.length ?? 0));
  const prefix = Array.from({length:prefixLength}, (_,i) =>
    template(all.flatMap(d => d.prefixItems?.[i] ?? d.items ?? [])));
  return {
    ds, fixed, prefix, neutral: container && !alwaysWhole ? 'split' : 'whole',
    props: new Map([...childDefs].map(([k, decls]) => [k, template(decls)])),
    item: items.length ? template(items) : undefined,
  };
}

export function select(ds, inputs, read) {
  const all = expand(ds, inputs ?? {}, true, read);
  if (!all.length) return undefined;
  const type = all.map(kindOf).find(Boolean);
  if (!type) return undefined;
  const kind = nodeKind(type);
  const votes = all.map(d => d.options?.terminal).filter(v => typeof v === 'boolean');
  const container = kind === 'object' || kind === 'array' || kind === 'union';
  return {
    kind, types: Array.isArray(type) ? type : [type],
    mode: container && !(votes.includes(true) && !votes.includes(false)) ? 'split' : 'whole',
    controls: Object.assign({}, ...all.map(d => d.controls)),
    default: all.filter(d => Object.hasOwn(d, 'default')).at(-1)?.default,
    omit: !all.some(d => d.options?.omitEmpty === false),
    children: key => all.flatMap(d => d.properties?.[key] ? [d.properties[key]] : []),
    itemsAt: i => all.flatMap(d => d.prefixItems?.[i] ?? d.items ?? []),
  };
}

export function accepted(v, types) {
  if (v === undefined) return undefined;
  const type = v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
  if (types.includes(type) || (type === 'number' && types.includes('integer'))) return v;
  if (types.includes('string') && (type === 'boolean' || type === 'number')) return String(v);
  if (types.some(k => k === 'number' || k === 'integer')) {
    if (type === 'boolean') return Number(v);
    if (type === 'string' && /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(v) && Number.isFinite(Number(v))) return Number(v);
  }
  if (types.includes('boolean')) {
    if (v === 'true' || v === 1) return true;
    if (v === 'false' || v === 0) return false;
  }
}
