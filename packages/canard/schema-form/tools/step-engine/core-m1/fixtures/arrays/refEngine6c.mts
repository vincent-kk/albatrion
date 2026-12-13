import { fileURLToPath as localPath } from 'node:url';
// Probe 6c: adapter over the repository's reference interpreter (step-reference/step.ts, written from MODEL.md, imports
// no engine code), as scratch/refEngine.mts of probe 6 plus `clear` and the refusal of an array verb: a verb that the
// reference refuses with a SchemaFormError leaves its state unchanged and its code readable as `verbRefusal`
// (the last 'ARRAY_METHOD_ON_NON_ARRAY'-like specific part of the code, else null). Read-only use of the worktree.
const R = localPath(new URL('../../../../../src/core/engine/__tests__/step-reference', import.meta.url));
const { step } = await import(`${R}/step.ts`);
export const referenceEngine6c = {
  create(schema: any, value: unknown) {
    let result = step(schema, undefined, { kind: 'load', value });
    let refusal: string | null = null;
    const apply = (settlement: any) => {
      refusal = null;
      try {
        result = step(schema, result.state, settlement);
      } catch (error: any) {
        const code = String(error?.code ?? '');
        if (!code) throw error;
        refusal = code.slice(code.lastIndexOf('.') + 1);
      }
    };
    const node = (path: string): any => {
      const reading = result.readings.get(path);
      if (!reading || !reading.isLive) return null;
      return {
        get value() { return path === '' ? result.readings.get(path)?.output : result.readings.get(path)?.value; },
        get isVisible() { return result.readings.get(path)?.flags?.visible ?? true; },
        get isActive() { return !!result.readings.get(path)?.isLive; },
        get error() { return result.error ? result.error.members.map((m: any) => m.path) : null; },
        get verbRefusal() { return refusal; },
        find: (p: string) => node(p === '/' ? '' : p),
        setValue(v: unknown) { apply({ path, value: v }); },
        insert(index: number, v: unknown) { apply({ kind: 'insert', path, index, value: v }); },
        push(v: unknown) { apply({ kind: 'push', path, value: v }); },
        remove(index: number) { apply({ kind: 'remove', path, index }); },
        pop() { apply({ kind: 'pop', path }); },
        clear() { apply({ kind: 'clear', path }); },
        resetSubtree() { apply({ kind: 'reset', path }); },
      };
    };
    return node('');
  },
};
