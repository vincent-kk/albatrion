import { encodeReplayData } from './encodeReplayData';
import { encodeReplayStructure } from './encodeReplayStructure';

/**
 * Every property publish writes to a node that a consumer can read, and every public FieldNode getter that returns an
 * object: the consumer holds what it reads, so each is walked with its identity.
 */
const nodeProperties = [
  '__value__', '__outputValue__', '__schema__', 'source', 'extras', 'children', 'errors', '__selectedDeclarationIds__',
  'jsonSchema', 'defaultValue', 'inactiveValues', 'watchValues', 'state', 'globalState', 'misfits', 'unboundErrors',
  'globalErrors', 'context', 'diagnostics',
] as const;

/**
 * Public FieldNode getters that return the engine's own structures: the consumer can hold them, so their identity is
 * judged by a label, but their insides are not walked (`runtime` would make every internal object a contract).
 */
const labelledProperties = ['behavior', 'blueprintNode', 'runtime'] as const;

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
  const readLabel = (node: ObservedNode, key: (typeof labelledProperties)[number]) => {
    const value: unknown = Reflect.get(node, key);
    return value !== null && typeof value === 'object' ? ['label', identity(value)] : encode(value);
  };
  let pending: unknown[] = [];
  const nodes: unknown[][] = [];
  const payloads: unknown[][] = [];
  const outputs: unknown[] = [];
  // Per step: each report record the error reporter received, and each error a mount or an operation threw.
  const errors: unknown[][] = [];
  let pendingErrors: unknown[] = [];
  // Per step: each call of an authored function or a validator member, in call order.
  const calls: unknown[][] = [];
  let pendingCalls: unknown[] = [];
  // Per step: each evaluation of an engine-compiled expression, by value: [site, occurrence, arguments, result].
  const evaluations: (readonly [string, string, string, string])[][] = [];
  let pendingEvaluations: (readonly [string, string, string, string])[] = [];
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
    channels: { nodes, payloads, outputs, errors, calls, evaluations, selectedIds, createdPaths },
    created(node: ObservedNode) {
      created.push(node);
      createdPaths.push(Reflect.get(node, 'path'));
      identity(node);
      node.subscribe((event) => { pending.push([identity(node), encode(event)]); });
    },
    /** @param record - A report record as the error reporter receives it */
    report(record: unknown) { pendingErrors.push(['report', encode(record)]); },
    /** @param error - An error the mount or an operation threw to the caller */
    thrown(error: unknown) { pendingErrors.push(['thrown', encode(error)]); },
    /**
     * An author observes each call of a function they wrote, so the call list is compared exactly.
     * @param site - Where the called function sits in the scene, or the validator member's name
     * @param args - The arguments it received; a fresh object per call gets a new number, as at the base
     */
    call(site: string, args: unknown[]) { pendingCalls.push([site, encode(args)]); },
    /**
     * An engine-compiled expression runs no authored code, so only its values are recorded.
     * @param site - The schema path it was compiled from
     * @param occurrence - The data path of the occurrence it ran for, or undefined when no call-site probe named one
     * @param args - The values it read
     * @param result - What it returned
     */
    evaluation(site: string, occurrence: string | undefined, args: unknown[], result: unknown) {
      pendingEvaluations.push([site, occurrence ?? '(unnamed)', JSON.stringify(encodeReplayStructure(args)), JSON.stringify(encodeReplayStructure(result)) ?? 'undefined']);
    },
    record(output: unknown) {
      nodes.push(created.map((node) => [
        identity(node), ...nodeProperties.map((key) => readNodeProperty(node, key)),
        ...labelledProperties.map((key) => readLabel(node, key)),
      ]));
      errors.push(pendingErrors);
      pendingErrors = [];
      calls.push(pendingCalls);
      pendingCalls = [];
      evaluations.push(pendingEvaluations);
      pendingEvaluations = [];
      selectedIds.push(created.map(readIdsIdentity));
      payloads.push(pending);
      pending = [];
      outputs.push(encode(output));
    },
  };
}
