// Probe 6 setup file (added by p6/vitest.*.config.mts): per test, the roots attached and the roots that received an
// entry call, by engine, from globalThis.__p6 (p6/router.mts); a start line and an end line per test to the log (file totals come from the router's per-root lines)
// named by P6_LOG (set by the config's test.env).
import { afterEach, beforeEach } from 'vitest';
import { appendFileSync } from 'node:fs';

const LOG = process.env.P6_LOG;
const newScope = () => ({
  attached: 0, core: 0, product: 0, features: {} as Record<string, number>, touchedCore: 0, touchedProduct: 0,
  touched: new WeakSet(), opNotImplemented: {} as Record<string, number>, unrouted: 0, switched: 0,
});
const g: any = ((globalThis as any).__p6 ??= { file: newScope(), test: null });
g.file = newScope();
g.test = null;
let fileName = '';

const strip = (s: any) => ({
  attached: s.attached, core: s.core, product: s.product, features: s.features, touchedCore: s.touchedCore,
  touchedProduct: s.touchedProduct, opNotImplemented: s.opNotImplemented, unrouted: s.unrouted, switched: s.switched,
});

function fullName(task: any): string {
  const names: string[] = [];
  for (let t = task; t && !t.filepath; t = t.suite) names.unshift(t.name);
  return names.join(' ');
}

beforeEach((context: any) => {
  g.test = newScope();
  const task = context.task;
  if (LOG) appendFileSync(LOG, JSON.stringify({ kind: 'start', file: task.file?.filepath, name: fullName(task) }) + '\n');
});

afterEach((context: any) => {
  const task = context.task;
  fileName = task.file?.filepath ?? fileName;
  if (LOG) appendFileSync(LOG, JSON.stringify({ kind: 'test', file: fileName, name: fullName(task), ...strip(g.test) }) + '\n');
  g.test = null;
});
