import { isPlainObject } from '@winglet/common-utils/filter';

/**
 * Number the items of every array in the order they are created, as the nodes of the former engine were: each array
 * counts from 0 and never gives a number twice. The nodes carry the names the tests read: `__itemKey__`, null on a
 * node that is no item, and `__nextItemKey__`. No enumeration shows them, and the engine keeps no such number.
 * @param root - The root of a form without children yet.
 * @throws Error when the root carries no tree runtime.
 */
export function numberArrayItems(root: object): void {
  const runtime: unknown = Reflect.get(root, 'runtime');
  const create: unknown = Reflect.get(Object(runtime), 'nodeFactory');
  if (!isPlainObject(runtime) || typeof create !== 'function')
    throw new Error('Expected the root of a node tree');
  const next = new WeakMap<object, number>();
  const count = (node: object, value: number): void => {
    next.set(node, value);
    defineHidden(node, '__nextItemKey__', value);
  };
  count(root, 0);
  defineHidden(root, '__itemKey__', null);
  Reflect.set(runtime, 'nodeFactory', (entry: unknown, host: object, ...rest: unknown[]) => {
    const node = create(entry, host, ...rest);
    const key = readKind(host) === 'array' ? next.get(host)! : null;
    count(node, 0);
    defineHidden(node, '__itemKey__', key);
    if (key !== null) count(host, key + 1);
    return node;
  });
}
/** Read the kind of a node, which a node without the public members states on its blueprint alone. */
const readKind = (node: object): unknown =>
  Reflect.get(node, 'type') ??
  Reflect.get(Object(Reflect.get(node, 'blueprintNode')), 'kind');
/** Set a property that no enumeration of the node shows. */
const defineHidden = (node: object, name: string, value: number | null): void =>
  void Object.defineProperty(node, name, {
    value,
    configurable: true,
    enumerable: false,
  });
