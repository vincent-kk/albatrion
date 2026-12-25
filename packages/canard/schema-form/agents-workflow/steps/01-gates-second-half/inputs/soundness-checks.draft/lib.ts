
import { isDeepStrictEqual } from 'node:util';
import { installAnswerHandlers } from '@engine/core/engine/__tests__/fixtures/modelAnswers';
import { applyAnswerStep } from '@engine/core/engine/__tests__/fixtures/applyAnswerStep';
import { createTestValidator } from '@engine/core/__tests__/fixtures/createTestValidator';
import { buildFieldNodeTree, mountFieldNode } from '@engine/core/surface';
export const isConflict = (e: any): boolean =>
  /SHARED_NODE_CONFLICT/.test(String(e?.code)) || (/MULTIPLE/.test(String(e?.code)) && (e.details?.errors ?? []).every(isConflict));
export const accept = (f: () => void) => { try { f(); } catch (e: any) { if (!isConflict(e)) throw e; } };
export const build = (f: any): any => buildFieldNodeTree({ jsonSchema: installAnswerHandlers(f) as any, defaultValue: structuredClone(f.initial), validator: createTestValidator() } as any);
export const mountRoot = (root: any) => mountFieldNode(root);
export const step = (root: any, s: any) => applyAnswerStep(root, structuredClone(s));
/** Plain copy: functions by name only, errors by message, sets/maps as lists, cycles cut. */
export const norm = (v: any, seen: any[] = []): any => {
  if (typeof v === 'function') return 'fn';
  if (typeof v !== 'object' || v === null) return v === undefined ? '~' : Object.is(v, -0) ? '-0' : v;
  if (seen.includes(v)) return 'cycle';
  const next = [...seen, v];
  if (v instanceof Error) return ['error', v.message];
  if (Array.isArray(v)) { const o = []; for (let i = 0; i < v.length; i++) o.push(i in v ? norm(v[i], next) : '~'); return o; }
  if (v instanceof Set) return ['set', ...[...v].map((e) => norm(e, next))];
  if (v instanceof Map) return ['map', ...[...v].map(([k, e]) => [norm(k, next), norm(e, next)])];
  return Object.fromEntries(Object.entries(v).map(([k, e]) => [k, norm(e, next)]));
};
const SKIPPED = new Set(['edge', 'typedEdge', 'selections', 'conflict', 'kinds', 'activeGatedBranches']);
export const normReading = (r: any) => norm(Object.fromEntries(Object.entries(r).filter(([k]) => !SKIPPED.has(k))));
export const readings = (es: any) => [...es.readings].sort((a: any, b: any) => a[0] - b[0]).map(([ref, r]: any) => [ref, normReading(r)]);
export const same = (a: unknown, b: unknown) => a === b || isDeepStrictEqual(a, b);
export const J = JSON.stringify;
/** What a user of the nodes reads. */
export const surface = (root: any) => {
  const out: any = {};
  const visit = (n: any) => { out[n.path] = [norm(n.value), norm(n.outputValue), norm(n.source), n.isActive, n.type]; for (const c of n.children ?? []) visit(c); };
  visit(root); return out;
};
