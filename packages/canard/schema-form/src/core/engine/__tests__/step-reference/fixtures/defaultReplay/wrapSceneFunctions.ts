import type { ReplayScene } from './types';

/**
 * Copy a scene so every authored function in its schema, and every validator member the engine calls, records its
 * arguments before it runs. Plain objects and arrays are copied, other objects are kept; a function or object
 * reached twice is wrapped once, so authored sharing survives the copy. A function a validator member returns is
 * wrapped too.
 * @param scene - The replay scene to copy
 * @param record - Receives the place of the called function (`schema` plus its key path, or `validator.<member>`)
 * and its arguments, at each call
 * @returns The copied scene
 */
export function wrapSceneFunctions(scene: ReplayScene, record: (site: string, args: unknown[]) => void): ReplayScene {
  const copies = new Map<unknown, unknown>();
  function wrap<T>(value: T, site: string): T;
  function wrap(value: unknown, site: string): unknown {
    if (typeof value === 'function') {
      const known = copies.get(value);
      if (known) return known;
      const wrapped = function (this: unknown, ...args: unknown[]): unknown {
        record(site, args);
        return Reflect.apply(value, this, args);
      };
      copies.set(value, wrapped);
      return wrapped;
    }
    if (!value || typeof value !== 'object') return value;
    const known = copies.get(value);
    if (known) return known;
    if (Array.isArray(value)) {
      const copy: unknown[] = [];
      copies.set(value, copy);
      value.forEach((item, index) => copy.push(wrap(item, `${site}.${index}`)));
      return copy;
    }
    if (Object.getPrototypeOf(value) !== Object.prototype) return value;
    const copy: Record<string, unknown> = {};
    copies.set(value, copy);
    for (const [key, item] of Object.entries(value)) copy[key] = wrap(item, `${site}.${key}`);
    return copy;
  }
  const validator = scene.validator;
  return {
    ...scene,
    schema: wrap(scene.schema, 'schema'),
    ...(validator && {
      validator: new Proxy(validator, {
        get(target, key) {
          const member: unknown = Reflect.get(target, key);
          return typeof member === 'function'
            ? (...args: unknown[]) => {
                record(`validator.${String(key)}`, args);
                const result: unknown = Reflect.apply(member, target, args);
                // The guard or validate function a member returns is authored too; it receives the value.
                return typeof result === 'function'
                  ? (...inner: unknown[]) => { record(`validator.${String(key)} result`, inner); return Reflect.apply(result, undefined, inner); }
                  : result;
              }
            : member;
        },
      }),
    }),
  };
}
