import { fileURLToPath as localPath } from 'node:url';
// Adapter over the repository's reference interpreter (step-reference/step.ts, written from MODEL.md, imports no
// engine code): create/find/setValue/value surface for the differential scripts. Read-only use of the worktree.
const R = localPath(new URL('../../../../../src/core/engine/__tests__/step-reference', import.meta.url));
const { step: stepRaw } = await import(`${R}/step.ts`);
// Probe C: optional switches (a condition provider for `if`) passed to every step call.
let switches: any = undefined;
const step = (schema: any, state: any, settlement: any) => (switches ? stepRaw(schema, state, settlement, switches) : stepRaw(schema, state, settlement));
export const referenceEngine = {
  useSwitches(next: any) { switches = next; },
  create(schema: any, value: unknown, context?: unknown) {
    let result = step(schema, undefined, { kind: 'load', value, ...(context ? { context } : {}) });
    let collecting: unknown[] | null = null;
    const apply = (settlement: unknown) => {
      if (collecting) collecting.push(settlement);
      else {
        // A refused group write (MODEL line 176, INVALID_VIRTUAL_NODE_VALUES) throws from step; the form is unchanged.
        try {
          result = step(schema, result.state, settlement);
        } catch (error) {
          if (!String(error).includes('Invalid virtual node values')) throw error;
        }
      }
    };
    const node = (path: string): any => {
      const reading = result.readings.get(path);
      if (!reading || !reading.isLive) return null;
      return {
        get value() { return path === "" ? result.readings.get(path)?.output : result.readings.get(path)?.value; },
        get isVisible() { return result.readings.get(path)?.flags?.visible ?? true; },
        get error() { return result.error ? result.error.members.map((m: any) => m.path) : null; },
        get isActive() { return !!result.readings.get(path)?.isLive; },
        find: (p: string) => node(p === '/' ? '' : p),
        setValue(v: unknown) { apply({ path, value: v }); },
        insert(index: number, v: unknown) { result = step(schema, result.state, { kind: 'insert', path, index, value: v }); return node(`${path}/${index}`); },
        push(v: unknown) { result = step(schema, result.state, { kind: 'push', path, value: v }); },
        remove(index: number) { result = step(schema, result.state, { kind: 'remove', path, index }); },
        subscribe() { return () => {}; },
        pop() { result = step(schema, result.state, { kind: 'pop', path }); },
        writePath(p: string, v: unknown) { apply({ path: p, value: v }); },
        changeContext(v: unknown) { result = step(schema, result.state, { kind: 'context', value: v }); },
        // Probe 4 verbs: subtree reset, a write with automatic writes off, a batch of writes collected from `run`.
        resetSubtree() { apply({ kind: 'reset', path }); },
        setValueManual(v: unknown) { apply({ path, value: v, automatic: 'off' }); },
        batch(run: () => void) {
          const outer = collecting;
          if (!outer) collecting = [];
          run();
          if (!outer) { const writes = collecting!; collecting = null; if (writes.length) result = step(schema, result.state, { kind: 'batch', writes }); }
        },
      };
    };
    return node('');
  },
  writeBatch(root: any, members: any[]) {
    root.batch(() => { for (const m of members) m.setValue(1); });
  },
  async settle() {},
  setContext(root: any, context: unknown) {
    root.changeContext(context);
  },
};
