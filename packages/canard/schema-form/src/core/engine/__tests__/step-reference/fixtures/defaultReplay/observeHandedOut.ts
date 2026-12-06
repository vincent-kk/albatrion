import { encodeReplayData } from './encodeReplayData';

/** Every property publish writes to a node that a consumer can read. */
const nodeProperties = [
  '__value__', '__outputValue__', '__schema__', 'source', 'extras', 'children', 'errors', '__selectedDeclarationIds__',
] as const;

/** The minimal node surface the observation subscribes through. */
interface ObservedNode {
  subscribe(listener: (event: unknown) => void): unknown;
}

/**
 * Observe what the engine hands out, with objects numbered by first sight across one replay, so two runs compare
 * object identity exactly: the properties of every node ever created (a consumer may hold a node after it is
 * detached or disposed) walked deeply, every listener payload with the number of the node that received it, and
 * the root outputs. Runs in a pass of its own:
 * subscribing changes delivery, which packs payloads only for nodes with a listener, so the compared replay runs
 * without it. Each node is subscribed when it is created, so a payload delivered in its creating operation is seen.
 * @returns `created`, called by the node factory probe; `record`, called after mount and after each operation with
 * that step's root output; and the channels
 */
export function observeHandedOut() {
  const numbers = new WeakMap<object, number>();
  let next = 0;
  const identity = (value: object) => {
    const known = numbers.get(value);
    if (known !== undefined) return known;
    numbers.set(value, next);
    return next++;
  };
  const created: ObservedNode[] = [];
  const isOpaque = (value: object) => created.length > 0 && value instanceof created[0].constructor;
  const encode = (value: unknown) => encodeReplayData(value, identity, new Map(), isOpaque);
  // A node's own ids copy is kept while its content is equal, which the base does not do: encoded by content and outside
  // the first-sight numbering; its identity is judged by defaultReplaySelectedIds.test.ts (replayExemptions.md).
  const readNodeProperty = (node: ObservedNode, key: (typeof nodeProperties)[number]) => {
    const value: unknown = Reflect.get(node, key);
    return key === '__selectedDeclarationIds__' ? ['ids by content', JSON.stringify(value) ?? 'undefined'] : encode(value);
  };
  let pending: unknown[] = [];
  const nodes: unknown[][] = [];
  const payloads: unknown[][] = [];
  const outputs: unknown[] = [];
  // The ids' own identity, numbered apart from everything else so it cannot shift the base comparison.
  const idsNumbers = new WeakMap<object, number>();
  const selectedIds: (number | undefined)[][] = [];
  // Each node's path when it was created, in creation order.
  const createdPaths: unknown[] = [];
  let nextIds = 0;
  const readIdsIdentity = (node: ObservedNode) => {
    const value: unknown = Reflect.get(node, '__selectedDeclarationIds__');
    if (!value || typeof value !== 'object') return undefined;
    const known = idsNumbers.get(value);
    if (known !== undefined) return known;
    idsNumbers.set(value, nextIds);
    return nextIds++;
  };
  return {
    channels: { nodes, payloads, outputs, selectedIds, createdPaths },
    created(node: ObservedNode) {
      created.push(node);
      createdPaths.push(Reflect.get(node, 'path'));
      identity(node);
      node.subscribe((event) => { pending.push([identity(node), encode(event)]); });
    },
    record(output: unknown) {
      nodes.push(created.map((node) => [identity(node), ...nodeProperties.map((key) => readNodeProperty(node, key))]));
      selectedIds.push(created.map(readIdsIdentity));
      payloads.push(pending);
      pending = [];
      outputs.push(encode(output));
    },
  };
}
