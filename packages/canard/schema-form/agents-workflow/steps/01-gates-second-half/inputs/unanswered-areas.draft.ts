// Draft for step 01: random checks of what the Lean model does not answer. AREA names one of unrelated, defaults,
// reenter (GATES=1 also calls the function from conditions) and source; CMP_FILE holds forms with answers, one per line,
// and CMP_OUT receives the counts. A difference is written there; the test itself always passes.
import { readFileSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';

import { createTestValidator } from '../../../../src/core/__tests__/fixtures/createTestValidator';
import { applyAnswerStep } from '../../../../src/core/engine/__tests__/fixtures/applyAnswerStep';
import { installAnswerHandlers } from '../../../../src/core/engine/__tests__/fixtures/modelAnswers';
import {
  buildFieldNodeTree,
  mountFieldNode,
  setContext,
} from '../../../../src/core/surface';

const MODE = process.env.AREA!;
const sort = (v: any): any =>
  v === undefined || v === null
    ? '~'
    : Array.isArray(v)
      ? v.map(sort)
      : typeof v === 'object'
        ? Object.fromEntries(
            Object.keys(v)
              .filter((k) => v[k] !== undefined && !k.startsWith('zz'))
              .sort()
              .map((k) => [k, sort(v[k])]),
          )
        : v;
const leaf = (v: any) =>
  v === undefined
    ? '~'
    : Array.isArray(v)
      ? [v.length]
      : v && typeof v === 'object'
        ? {}
        : v;
const J = (v: any) => JSON.stringify(sort(v));
const isC = (e: any): boolean =>
  /SHARED_NODE_CONFLICT/.test(String(e?.code)) ||
  (/MULTIPLE/.test(String(e?.code)) && (e.details?.errors ?? []).every(isC));
const soft = (e: any): boolean =>
  isC(e) ||
  (MODE === 'reenter' &&
    /WRITE_IN_OBSERVER|WriteInObserver/i.test(
      JSON.stringify([e?.code, e?.details, String(e?.message)], (_, x) =>
        x instanceof Error ? [(x as any).code, x.message] : x,
      ),
    ));
const acc = (f: () => void) => {
  try {
    f();
  } catch (e: any) {
    if (!soft(e)) throw e;
  }
};
const own = (root: any) => {
  const o: any = {};
  const go = (n: any) => {
    for (const c of n.children ?? []) {
      if (c.path.startsWith('/zz')) continue;
      o[c.path] = leaf(c.value);
      go(c);
    }
  };
  go(root);
  return o;
};
const dice = (text: string) => {
  let a = 7;
  for (const c of text) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const num = { type: 'number' };
const ZZ = {
  zz0: num,
  zz1: {
    type: 'array',
    items: {
      type: 'object',
      properties: { x: num },
      allOf: [{ controls: { active: './x === 1' }, properties: { q: num } }],
    },
  },
  zz2: {
    type: 'object',
    controls: { active: '../zz0 === 5' },
    properties: { x: num },
  },
  zz3: {
    type: 'array',
    controls: { active: '../zz0 === 5' },
    items: { type: 'object', properties: { x: num } },
  },
};
const walk = (s: any, f: (s: any, path: string) => void, path = '') => {
  if (!s || typeof s !== 'object') return;
  f(s, path);
  for (const [k, c] of Object.entries(s.properties ?? {}))
    walk(c, f, path + '/' + k);
  for (const k of ['items', 'then', 'else'])
    if (s[k]) walk(s[k], f, path + (k === 'items' ? '/*' : ''));
  for (const k of ['prefixItems', 'allOf', 'anyOf', 'oneOf'])
    for (const c of s[k] ?? [])
      walk(c, f, path + (k === 'prefixItems' ? '/*' : ''));
};
it('unanswered areas', () => {
  if (!['unrelated', 'defaults', 'reenter', 'source'].includes(MODE))
    throw new Error('no area: ' + MODE);
  const R: any = {
    same: 0,
    diff: 0,
    skipped: 0,
    ex: [],
    refused: {},
    threw: {},
    taps: 0,
  };
  for (const l of readFileSync(process.env.CMP_FILE!, 'utf8')
    .trim()
    .split('\n')) {
    const f = JSON.parse(l);
    const next = dice(String(f.name) + MODE);
    let at = 0;
    if (
      f.schema.type !== 'object' ||
      !f.initial ||
      typeof f.initial !== 'object'
    ) {
      R.skipped++;
      continue;
    }
    try {
      const build = (schema: any, initial: any, context?: any) => {
        const root: any = buildFieldNodeTree({
          jsonSchema: installAnswerHandlers({ ...f, schema }) as any,
          defaultValue: structuredClone(initial),
          validator: createTestValidator(),
        } as any);
        if (context) setContext(root, context(root));
        acc(() => mountFieldNode(root));
        return root;
      };
      const zz = () => ({
        ...(next() < 0.7 && {
          zz1: Array.from({ length: Math.floor(next() * 4) }, () => ({
            x: Math.floor(next() * 3),
          })),
        }),
        ...(next() < 0.4 && { zz2: { x: 1 } }),
        ...(next() < 0.4 && { zz3: [{ x: 1 }] }),
        ...(next() < 0.2 && { zz0: next() < 0.5 ? 5 : 1 }),
      });
      const lift = (s: any) => {
        if (!s.set) return s;
        const [p, v] = s.set;
        const key = Array.isArray(p) ? (p.length === 1 ? p[0] : undefined) : p;
        return typeof key === 'string' &&
          (typeof v === 'number' || typeof v === 'string')
          ? { merge: { [key]: v } }
          : s;
      };
      const more = (s0: any) => {
        const c = structuredClone(lift(s0));
        for (const k of ['merge', 'overwrite'])
          if (c[k] && typeof c[k] === 'object' && !Array.isArray(c[k]))
            Object.assign(c[k], zz());
        return c;
      };
      const wide = (s: any) => ({
        ...s,
        properties: { ...s.properties, ...ZZ },
      });
      let bad: any;
      const fail = (g: any, e: any) => {
        if (!bad) bad = [g, e];
      };
      if (MODE === 'unrelated') {
        const root = build(wide(f.schema), { ...f.initial, ...zz() });
        const cmp = () => {
          const g = J([own(root), root.outputValue ?? null]),
            e = J([f.reads[at].own, f.reads[at].output ?? null]);
          if (g !== e) fail(g, e);
        };
        cmp();
        for (const s of f.steps) {
          if (bad) break;
          at++;
          acc(() => applyAnswerStep(root, more(s)));
          cmp();
        }
      }
      if (MODE === 'defaults') {
        const schema = structuredClone(f.schema);
        let n = 0;
        walk(schema, (s) => {
          const t = s.type;
          if (
            (t === 'array' || (Array.isArray(t) && t.includes('array'))) &&
            s.items &&
            s.default === undefined &&
            next() < 0.9
          ) {
            if (!s.controls?.active && next() < 0.5)
              s.controls = { ...s.controls, active: '/on === 1' };
            const it = Array.isArray(s.items.type)
              ? s.items.type[0]
              : s.items.type;
            const one = () =>
              it === 'object'
                ? Object.fromEntries(
                    Object.entries(s.items.properties ?? {})
                      .filter(
                        ([, c]: any) => c.type === 'number' && next() < 0.7,
                      )
                      .map(([k]) => [k, 1 + Math.floor(next() * 3)]),
                  )
                : it === 'number'
                  ? 1 + Math.floor(next() * 3)
                  : undefined;
            if (it === 'object' || it === 'number') {
              s.default = Array.from(
                { length: 1 + Math.floor(next() * 2) },
                one,
              );
              n++;
            }
          }
        });
        if (!n) {
          R.skipped++;
          continue;
        }
        f.changed = schema;
        const strip = (v: any) => v;
        const a = build(schema, strip(f.initial));
        const b = build(wide(schema), { ...f.initial, ...zz() });
        const cmp = () => {
          const g = J([own(b), b.outputValue ?? null]),
            e = J([own(a), a.outputValue ?? null]);
          if (g !== e) fail(g, e);
        };
        cmp();
        for (const s of f.steps) {
          if (bad) break;
          at++;
          acc(() => applyAnswerStep(a, structuredClone(lift(s))));
          acc(() => applyAnswerStep(b, more(s)));
          cmp();
        }
      }
      if (MODE === 'reenter') {
        const schema = structuredClone(f.schema);
        let n = 0;
        walk(schema, (s) => {
          const c = s.controls;
          if (!c) return;
          if (typeof c.derived === 'string' && next() < 0.7) {
            c.derived = '@.tap(' + c.derived + ')';
            n++;
          }
          if (
            process.env.GATES &&
            typeof c.active === 'string' &&
            next() < 0.5
          ) {
            c.active = '@.tap(' + c.active + ')';
            n++;
          }
        });
        if (!n) {
          R.skipped++;
          continue;
        }
        let armed = false;
        let root0: any;
        const tap = (v: any) => {
          if (armed && next() < 0.3) {
            R.taps++;
            try {
              root0.find('/zz0').setValue(Math.floor(next() * 9));
            } catch {
              /* refused */
            }
            try {
              root0.setValue({ zz1: [{ x: 1 }] }, 2);
            } catch {
              /* refused */
            }
          }
          return v;
        };
        const root = (root0 = build(wide(schema), { ...f.initial }, () => ({
          tap,
        })));
        armed = true;
        const cmp = () => {
          const g = J([own(root), root.outputValue ?? null]),
            e = J([f.reads[at].own, f.reads[at].output ?? null]);
          if (g !== e) fail(g, e);
        };
        cmp();
        for (const s of f.steps) {
          if (bad) break;
          at++;
          acc(() => applyAnswerStep(root, structuredClone(s)));
          cmp();
        }
      }
      if (MODE === 'source') {
        const root = build(f.schema, f.initial);
        const computed = new Set<string>();
        walk(f.schema, (s, p) => {
          if (
            s.default !== undefined ||
            s.controls?.derived ||
            s.controls?.inject
          )
            computed.add(p);
        });
        const hasRules =
          JSON.stringify(f.schema).includes('inject') ||
          (f.inject && f.inject.length > 0);
        const gen = (p: string) => p.replace(/\/\d+(?=\/|$)/g, '/*');
        const same = (a: any, b: any) =>
          a === b ||
          (a != null &&
            b != null &&
            typeof a !== 'object' &&
            typeof b !== 'object' &&
            (String(a) === String(b) || Number(a) === Number(b)));
        const covers = (
          out: any,
          src: any,
          path: string,
        ): string | undefined => {
          if (out === undefined || out === null || computed.has(gen(path)))
            return;
          if (Array.isArray(out)) {
            if (!Array.isArray(src)) return path + ' has no list source';
            for (let i = 0; i < out.length; i++) {
              const r = covers(out[i], src[i], path + '/' + i);
              if (r) return r;
            }
            return;
          }
          if (typeof out === 'object') {
            if (!src || typeof src !== 'object')
              return Object.keys(out).every((k) =>
                computed.has(gen(path + '/' + k)),
              )
                ? undefined
                : path + ' has no object source';
            for (const k of Object.keys(out)) {
              const r = covers(out[k], src[k], path + '/' + k);
              if (r) return r;
            }
            return;
          }
          return same(out, src)
            ? undefined
            : path +
                ' shows ' +
                JSON.stringify(out) +
                ' but its source is ' +
                JSON.stringify(src);
        };
        const go = (n: any) => {
          for (const c of n.children ?? []) {
            if (c.type === 'array' && Array.isArray(c.outputValue)) {
              const r = covers(c.outputValue, c.source, c.path);
              if (r) fail(r, 'source covers output');
            }
            go(c);
          }
        };
        const cmp = () => {
          if (!hasRules) go(root);
        };
        if (hasRules) {
          R.skipped++;
          continue;
        }
        cmp();
        for (const s of f.steps) {
          if (bad) break;
          at++;
          acc(() => applyAnswerStep(root, structuredClone(s)));
          cmp();
        }
      }
      if (bad) {
        R.diff++;
        if (R.ex.length < 400)
          R.ex.push({
            name: f.name,
            at,
            step: f.steps[at - 1],
            got: bad[0],
            exp: bad[1],
            f: JSON.stringify({
              schema: f.changed ?? f.schema,
              initial: f.initial,
              steps: f.steps.slice(0, at),
            }),
          });
      } else R.same++;
    } catch (e: any) {
      const r = e?.details?.refusal;
      if (r) R.refused[r] = (R.refused[r] ?? 0) + 1;
      else {
        (R.tf ??= []).push({
          name: f.name,
          at,
          schema: f.changed ?? f.schema,
          initial: f.initial,
          steps: f.steps.slice(0, at),
        });
        (R.threw[String(e?.code) + ' ' + String(e?.message).slice(0, 90)] ??=
          []).push(f.name + '@' + at);
      }
    }
  }
  writeFileSync(process.env.CMP_OUT!, JSON.stringify(R));
}, 580000);
