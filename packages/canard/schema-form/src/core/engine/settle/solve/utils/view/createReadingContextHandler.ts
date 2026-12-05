import type { InstanceId } from '../../../types/address';
import type { FieldReading, HandlerContext } from '../../../types/solvedState';
import type { LocalReadingContext } from './LocalReadingContext';

/** Enumerable metadata exposed to consumers of a settled context, in authored view order. */
const contextKeys = [
  'dataPath', 'schemaPath', 'jsonSchema', 'parentValue', 'parentJSONSchema',
  'context', 'rootValue', 'rootJSONSchema',
] satisfies (keyof HandlerContext)[];

/**
 * Open a local context against one publication without copying its root and parent into each row.
 * @param anchor - Root value, root schema and form context of the publication
 * @param readParent - Lookup pinned to the same publication
 * @returns Shared proxy handler exposing the same own keys as an eager context
 */
export function createReadingContextHandler(
  anchor: Pick<HandlerContext, 'context' | 'rootValue' | 'rootJSONSchema'>,
  readParent: (instance: InstanceId) => FieldReading | undefined,
): ProxyHandler<LocalReadingContext> {
  const get = (local: LocalReadingContext, key: PropertyKey): unknown => {
    if (key === 'rootValue' || key === 'rootJSONSchema' || key === 'context') return anchor[key];
    if (key === 'parentValue' || key === 'parentJSONSchema') {
      const parent = local.parent === undefined ? undefined : readParent(local.parent);
      return key === 'parentValue' ? parent ? parent.output : null : parent?.context.jsonSchema ?? null;
    }
    if (key === 'constructor') return Object;
    return Reflect.get(local, key);
  };
  return {
    get,
    set: () => false,
    defineProperty: () => false,
    deleteProperty: () => false,
    preventExtensions: () => false,
    setPrototypeOf: () => false,
    getPrototypeOf: () => Object.prototype,
    ownKeys: () => contextKeys,
    getOwnPropertyDescriptor(local, key) {
      if (!contextKeys.some((name) => name === key)) return undefined;
      return { value: get(local, key), configurable: true, enumerable: true };
    },
  };
}
