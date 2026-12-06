import { encodeReplayData } from './encodeReplayData';

/** Every property publish writes to a node that a consumer can read. */
const nodeProperties = ['__value__', '__outputValue__', '__schema__', 'source', 'extras', 'children', 'errors'] as const;

/** The minimal node surface the observation walks and subscribes through. */
interface ObservedNode {
  readonly children?: readonly ObservedNode[] | null;
  subscribe(listener: (event: unknown) => void): unknown;
}

/**
 * Observe what the engine hands out, with objects numbered by first sight across one replay, so two runs compare
 * object identity exactly: node properties walked deeply, every listener payload, and the root outputs.
 * Subscribes on every node reached, before the first operation and after each one; nodes inside a value or a
 * payload are encoded by their number alone.
 * @param root - The replay's root node, before mount
 * @returns `record`, called after mount and after each operation with that step's root output, and the channels
 */
export function observeHandedOut(root: ObservedNode) {
  const numbers = new WeakMap<object, number>();
  let next = 0;
  const identity = (value: object) => {
    const known = numbers.get(value);
    if (known !== undefined) return known;
    numbers.set(value, next);
    return next++;
  };
  const isOpaque = (value: object) => value instanceof root.constructor;
  const encode = (value: unknown) => encodeReplayData(value, identity, new Map(), isOpaque);
  const subscribed = new WeakSet<object>();
  let pending: unknown[] = [];
  const nodes: unknown[][] = [];
  const payloads: unknown[][] = [];
  const outputs: unknown[] = [];
  const visit = (node: ObservedNode, each: (node: ObservedNode) => void) => {
    each(node);
    for (const child of node.children ?? []) visit(child, each);
  };
  const subscribe = (node: ObservedNode) => {
    if (subscribed.has(node)) return;
    subscribed.add(node);
    node.subscribe((event) => { pending.push(encode(event)); });
  };
  visit(root, subscribe);
  return {
    channels: { nodes, payloads, outputs },
    record(output: unknown) {
      const step: unknown[] = [];
      visit(root, (node) => {
        step.push([identity(node), ...nodeProperties.map((key) => encode(Reflect.get(node, key)))]);
        subscribe(node);
      });
      nodes.push(step);
      payloads.push(pending);
      pending = [];
      outputs.push(encode(output));
    },
  };
}
