// Direct, full-tree specification for the generated vocabulary. No engine or reference imports.
import { isDeepStrictEqual as equal } from 'node:util';
import { accepted, at, empty, record, segments, select, template, token } from './schema.mjs';

const copy = structuredClone;
const route = (s, t, row) => [row?.kind ?? s.holder ?? t.fixed, row?.mode ?? s.mode ?? t.neutral];
const children = (s, t) => [
  ...[...t.props].filter(([k]) => s.names.has(k)).map(([k, plan]) => [k, s.names.get(k), plan]),
  ...s.items.map((item, i) => [i, item, t.item]),
];
function overlay(base, patch) {
  if (!record(patch)) return copy(patch);
  const out = record(base) ? { ...base } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) delete out[k];
    else out[k] = overlay(out[k], v);
  }
  return out;
}

// The kept fold reads source and membership, without consulting liveness, holder or strategy.
function kept(s, t, embedded) {
  const raw = s?.raw === undefined ? embedded : s.raw;
  const pairs = [];
  for (const [k, ct] of t?.props ?? []) {
    const value = kept(s?.names.get(k), ct, record(raw) && Object.hasOwn(raw,k) ? raw[k] : undefined);
    if (value !== undefined) pairs.push([k,value]);
  }
  const indexed = Array.isArray(raw) || !!s?.items.length;
  const array = indexed ? Array.from({length:Math.max(Array.isArray(raw) ? raw.length : 0, s?.items.length ?? 0)},
    (_,i) => kept(s?.items[i], t?.item, Array.isArray(raw) ? raw[i] : undefined)) : undefined;
  // Surviving child values supply the composed entry when the parent's own source is incompatible.
  if (pairs.length && !record(raw)) return Object.fromEntries(pairs);
  if (indexed) return array;
  if (raw !== undefined && !record(raw)) return raw;
  for (const [k, value] of Object.entries(raw ?? {}))
    if (!t?.props.has(k) && value !== undefined) pairs.push([k,value]);
  return pairs.length || raw !== undefined ? Object.fromEntries(pairs) : undefined;
}

function samePresentation(a,b) {
  if (!equal(a,b)) return false;
  if (a === null || typeof a !== 'object') return true;
  const keys = Object.keys(a), previous = Object.keys(b);
  return keys.every((k,i) => k === previous[i] && samePresentation(a[k],b[k]));
}

export function oracle(schema) {
  const plan = template([schema]);
  let serial = 0, live = new Map(), output;
  let before, supplied, caller, seen, init, marked;
  const slot = original => ({
    id: ++serial, original: copy(original), raw: undefined, holder: undefined, mode: undefined,
    names: new Map(), items: [],
  });
  const root = slot(undefined);
  const named = (s, k) => {
    if (!s.names.has(k)) s.names.set(k, slot(s.original?.[k]));
    return s.names.get(k);
  };
  function resetStorage(s) {
    s.raw = s.holder = s.mode = undefined;
    s.names = new Map();
    s.items = [];
  }
  function index(s, map = new Map()) {
    map.set(s.id, s);
    for (const c of [...s.names.values(), ...s.items]) index(c, map);
    return map;
  }
  function extent(s, n) {
    while (s.items.length < n) s.items.push(slot(undefined));
    s.items.length = n;
    s.raw = Array(n);
  }
  function omit(s, t) {
    if (before.has(s.id)) {
      s.raw = undefined;
      if (before.get(s.id).row.kind === 'array') s.items = [];
    }
    for (const [, c, ct] of children(s, t)) omit(c, ct);
  }
  function install(s, t, v, merge, rows, log = true) {
    if (log) supplied.set(s.id, copy(v));
    const [kind, mode] = route(s, t, rows.get(s.id)?.row);
    if (mode === 'whole') {
      s.raw = merge ? overlay(s.raw, v) : copy(v);
      s.names.clear(); s.items = [];
      return;
    }
    if (kind === 'array') {
      if (!Array.isArray(v)) { s.raw = copy(v); s.items = []; return; }
      extent(s, v.length);
      v.forEach((value, i) => install(s.items[i], t.item, value, false, rows, log));
      return;
    }
    const patch = record(v) ? v : undefined;
    const extras = patch && Object.fromEntries(Object.entries(patch).filter(([k]) => !t.props.has(k)));
    s.raw = patch ? overlay(merge ? s.raw : undefined, extras) : copy(v);
    for (const [k, ct] of t.props) {
      if (patch && Object.hasOwn(patch, k)) install(named(s, k), ct, patch[k], merge, rows, log);
      else if (!(merge && patch) && s.names.has(k)) omit(s.names.get(k), ct);
    }
  }
  function locate(path, rows, create) {
    let s = root, t = plan;
    for (const k of segments(path)) {
      const [kind, mode] = route(s, t, rows.get(s.id)?.row);
      if (mode === 'whole') throw Error('No field route beneath a whole payload: ' + path);
      if (kind === 'array') {
        const i = Number(k);
        if (create && (!Array.isArray(s.raw) || i >= s.raw.length)) extent(s, Math.max(i + 1, s.items.length));
        s = s.items[i]; t = t.item;
      } else {
        if (create && !record(s.raw)) s.raw = {};
        s = create ? named(s, k) : s.names.get(k); t = t.props.get(k);
      }
      if (!s || !t) throw Error('No address ' + path);
    }
    return [s, t];
  }

  function project(overrides = new Map()) {
    // Guards in the corpus read unconditional root control fields.
    const inputs = Object.fromEntries([...root.names].map(([k, c]) => [k, c.raw]));
    const rows = new Map();
    function visit(s, t, ds, p) {
      let row = select(ds, inputs);
      if (!row) return {};
      row = { ...row, ...overrides.get(s.id) };
      const info = { s, t, row, path: p };
      rows.set(s.id, info);
      let local = accepted(s.raw, row.types);
      if (row.mode === 'split' && (local === undefined || record(local) || Array.isArray(local))) {
        if (row.kind === 'object') {
          local = record(s.raw) ? { ...s.raw } : {};
          for (const [k, ct] of t.props) {
            const child = visit(named(s, k), ct, row.children(k), p + '/' + token(k));
            if (child.out !== undefined) local[k] = child.out;
          }
        } else if (row.kind === 'array') {
          local = s.items.map((item, i) => {
            const child = visit(item, t.item, row.items, p + '/' + i);
            return child.out ?? (t.item.fixed === 'object' ? {} : t.item.fixed === 'array' ? [] : null);
          });
        }
      }
      info.local = local;
      info.out = p && row.omit && empty(local) ? undefined : local;
      return info;
    }
    const head = visit(root, plan, plan.ds, '');
    return { rows, out: head.out };
  }

  function write(path, value, merge, rows, working) {
    const old = at(working, path);
    const target = [...rows.values()].find(r => r.path === path);
    const misfit = target && target.s.raw !== undefined && accepted(target.s.raw, target.row.types) === undefined;
    if (!misfit && equal(merge ? overlay(old, value) : value, old)) return;
    const [s, t] = locate(path, rows, true);
    install(s, t, value, merge, rows);
  }

  function initialize(s, t, v, freshSnapshot) {
    if (freshSnapshot) s.original = copy(v);
    resetStorage(s);
    install(s, t, v, false, new Map());
    function align(n, nt, initial) {
      init.add(n.id);
      n.original = copy(initial);
      for (const [k, c, ct] of children(n, nt)) align(c, ct, initial?.[k]);
    }
    align(s, t, v);
  }
  function edit(s, t, op) {
    if (op.kind === 'clear') s.items = [];
    else if (op.kind === 'pop') s.items.pop();
    else if (op.kind === 'remove') s.items.splice(op.index, 1);
    else {
      const c = slot(op.value);
      install(c, t.item, op.value, false, live);
      s.items.splice(op.kind === 'push' ? s.items.length : op.index, 0, c);
    }
    s.raw = Array(s.items.length);
  }
  function compose(s, t, row, view) {
    const r = view.get(s.id);
    if (!r) return undefined;
    if (row.mode !== 'split' || (row.kind !== 'object' && row.kind !== 'array')) return r.local;
    const value = row.kind === 'array' ? [] : record(s.raw) ? { ...s.raw } : {};
    for (const [k, c, ct] of children(s, t)) {
      const cr = view.get(c.id);
      const part = cr && compose(c, ct, cr.row, view);
      if (Array.isArray(value)) value[k] = part ?? (ct.fixed === 'object' ? {} : ct.fixed === 'array' ? [] : null);
      else if (part !== undefined) value[k] = part;
    }
    return value;
  }
  function admit(view) {
    for (const { s, t, row } of view.rows.values()) {
      const [oldKind, oldMode] = route(s, t);
      if (s.holder && oldKind !== row.kind) {
        resetStorage(s);
        if (supplied.has(s.id)) install(s, t, supplied.get(s.id), false, view.rows, false);
      } else if (oldMode !== row.mode) {
        let value = s.raw;
        if (!s.holder) value = kept(s, t);
        else if (row.mode === 'whole' && !supplied.has(s.id)) {
          const branch = { ...row, mode: 'split' };
          value = compose(s, t, branch, project(new Map([[s.id, branch]])).rows);
        }
        if (supplied.has(s.id)) value = supplied.get(s.id);
        install(s, t, value, false, view.rows, false);
      }
      s.holder = row.kind; s.mode = row.mode;
    }
  }
  function departures(s, t, rows, action) {
    const old = before.get(s.id);
    if (rows.has(s.id) || !old) action = undefined;
    else {
      const c = old.row.controls;
      if (c.unsetOnInactive === true) action = { value: undefined };
      else if (Object.hasOwn(c, 'inactiveValue')) action = { value: c.inactiveValue };
      else if (c.unsetOnInactive === false) action = undefined;
      if (action) {
        const v = action.value;
        if (s.mode === 'whole') s.raw = copy(v);
        else if (s.holder === 'array' && Array.isArray(v)) {
          s.items = [];
          extent(s, v.length);
          for (let i = 0; i < v.length; i++) {
            install(s.items[i], t.item, v[i], false, rows, false);
          }
        } else {
          s.raw = record(v) && s.holder === 'object'
            ? Object.fromEntries(Object.entries(v).filter(([k]) => !t.props.has(k))) : copy(v);
          if (s.holder === 'array' && v !== undefined) s.items = [];
        }
      }
    }
    let last = 0, has = s.raw !== undefined;
    for (const [k, c, ct] of children(s, t)) {
      if (departures(c, ct, rows, action && { value: action.value?.[k] })) {
        has = true;
        if (typeof k === 'number') last = k + 1;
      }
    }
    if (s.holder === 'array' && s.raw === undefined) s.items.length = last;
    return has;
  }

  function restore(s, t, rows, working) {
    const saved = caller.get(s.id);
    if (saved && !before.has(s.id) && !rows.has(s.id) && seen.has(s.id)) {
      s.raw = saved.raw; s.holder = saved.holder; s.mode = saved.mode;
      s.items = saved.items.map(item => working.get(item.id) ?? item);
      s.names = new Map([...saved.names].map(([k, c]) => [k, working.get(c.id) ?? c]));
    }
    for (const [, child, ct] of children(s, t)) restore(child, ct, rows, working);
  }
  function settle() {
    let previous = before;
    for (let i = 0; i < 24; i++) {
      let view = project();
      admit(view);
      view = project();
      for (const id of view.rows.keys()) seen.add(id);
      let filled = false;
      for (const { s, t, row } of view.rows.values()) {
        const entering = init.has(s.id) || before.get(s.id)?.row.kind !== row.kind;
        if (entering && !marked.has(s.id) && row.default !== undefined && accepted(s.raw, row.types) === undefined) {
          marked.add(s.id); install(s, t, row.default, false, view.rows, false); filled = true; break;
        }
        if (row.mode === 'whole' && s.raw === undefined && /\/\d+$/.test(view.rows.get(s.id).path) &&
            !row.types.some(k => ['object', 'array', 'null'].includes(k))) s.raw = null;
      }
      if (filled) continue;
      const writes = [];
      for (const info of view.rows.values()) {
        const handler = info.row.controls.injectTo;
        const old = previous.get(info.s.id);
        if (handler && (!old || !equal(old.local, info.local))) {
          for (const [path, value] of Object.entries(handler(info.local) ?? {}))
            if (value !== undefined && !equal(at(view.out, path), value)) writes.push([path, value]);
        }
      }
      if (writes.length) {
        previous = view.rows;
        for (const [p, v] of writes) write(p, v, false, view.rows, view.out);
        continue;
      }
      restore(root, plan, view.rows, index(root));
      departures(root, plan, view.rows);
      ({ rows: live, out: output } = project());
      return;
    }
    throw Error('Oracle scene exceeded its acyclic reaction vocabulary');
  }
  let entries = new Map(), ownerLists = new Map();
  function observe() {
    const next = new Map(), nextOwners = new Map(), lists = {};
    function fold(s, t, path) {
      const r = live.get(s.id);
      const block = [];
      if (!r) {
        const value = kept(s, t);
        if (value !== undefined) {
          const old = entries.get(path);
          const entry = old && samePresentation(old[1], value) ? old : Object.freeze([path, copy(value)]);
          next.set(path, entry);
          block.push(entry);
        }
      } else {
        for (const [k, c, ct] of children(s, t)) block.push(...fold(c, ct, path + '/' + token(k)));
      }
      if (r) {
        const old = ownerLists.get(s.id)?.kind === r.row.kind ? ownerLists.get(s.id).list : undefined;
        lists[path] = old && old.length === block.length && old.every((e, i) => e === block[i]) ? old : block;
        nextOwners.set(s.id, {kind:r.row.kind, list:lists[path]});
      }
      return block;
    }
    fold(root, plan, '');
    entries = next; ownerLists = nextOwners;
    return { output, lists };
  }
  return op => {
    before = live; supplied = new Map(); init = new Set(); seen = new Set(); marked = new Set();
    if (op.kind === 'load') {
      before = new Map();
      initialize(root, plan, op.value, true);
    } else if (op.kind === 'reset') {
      const found = [...live.values()].find(r => r.path === op.path);
      if (found) {
        for (const id of index(found.s).keys()) before = new Map([...before].filter(([k]) => k !== id));
        initialize(found.s, found.t, found.s.original, false);
      }
    } else if (!op.kind) write(op.path, op.value, op.merge === true, live, output);
    else edit(...locate(op.path, live, false), op);
    caller = index(copy(root));
    settle();
    return observe();
  };
}
