import { mountForm } from '../corpus/mountForm';
import type { CorpusRoot, CorpusScene, CorpusStep } from '../corpus/types';
import { requireAt, writeAt } from '../corpus/writeAt';

/** One handler call as a context scene records it. */
export interface ContextCall {
  /** Which handler ran: `<pointer> inject` or `<pointer> onInactive`. */
  readonly handler: string;
  /** The context's own keys in the order the handler received them. */
  readonly keys: readonly string[];
  /** JSON text of the received parentValue, rootValue and form context. */
  readonly parentValue: string;
  readonly rootValue: string;
  readonly context: string;
  /** Whether the received schemas are absent (`null`) or present. */
  readonly parentJSONSchema: 'null' | 'present';
  readonly rootJSONSchema: 'null' | 'present';
}

/** A node that accepts an exit resolver, as the public field node does. */
interface ResolverNode extends CorpusRoot {
  onInactive(
    listener: (value: unknown, context: Record<string, unknown>) => unknown,
  ): () => void;
}

/** Narrow a mounted node to one that accepts an exit resolver. */
const hasResolver = (node: CorpusRoot): node is ResolverNode =>
  typeof Reflect.get(node, 'onInactive') === 'function';

/** JSON text that keeps `undefined` visible. */
const show = (value: unknown): string =>
  value === undefined ? 'undefined' : JSON.stringify(value);

/**
 * Record one handler call.
 * @param calls - Receives the call
 * @param handler - Handler label
 * @param context - Context the handler received
 */
const record = (
  calls: ContextCall[],
  handler: string,
  context: Readonly<Record<string, unknown>>,
) => {
  calls.push({
    handler,
    keys: Object.keys(context),
    parentValue: show(context.parentValue),
    rootValue: show(context.rootValue),
    context: show(context.context),
    parentJSONSchema: context.parentJSONSchema === null ? 'null' : 'present',
    rootJSONSchema: context.rootJSONSchema === null ? 'null' : 'present',
  });
};

/**
 * A step that registers a recording exit resolver at an address.
 * @param calls - Receives every call of the resolver
 * @param path - Absolute pointer of the field
 * @returns A labelled corpus step that settles no operation
 */
const registerResolver = (calls: ContextCall[], path: string): CorpusStep => [
  `${path} onInactive`,
  (root) => {
    const node = requireAt(root, path);
    if (!hasResolver(node)) throw new Error('The field node has no onInactive');
    node.onInactive((_value, context) => {
      record(calls, `${path} onInactive`, context);
      return undefined;
    });
  },
];

/**
 * The scenes reviewer section 6 adds to design 4 scene a: an omitted parent, a child that
 * departs with its parent, a virtual group, and an injection that fires in the Solve before its
 * own field departs in the same operation.
 * @param calls - Receives every handler call of every scene, in call order
 * @returns Scenes named for what each pins
 */
export function createContextScenes(calls: ContextCall[]): CorpusScene[] {
  const omittedParent = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      p: {
        type: 'object',
        options: { omitEmpty: true },
        properties: {
          a: { type: 'string', controls: { active: '../../on' } },
        },
      },
    },
  } as const;
  const departingParent = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      p: {
        type: 'object',
        controls: { active: '../on' },
        properties: { a: { type: 'string' } },
      },
    },
  } as const;
  const pair = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      a: { type: 'string', controls: { active: '../on' } },
      b: { type: 'string' },
    },
    options: { virtual: { pair: { fields: ['a', 'b'] } } },
  } as const;
  const injectThenDepart = {
    type: 'object',
    properties: {
      on: { type: 'boolean' },
      a: {
        type: 'number',
        controls: {
          active: '../on',
          injectTo: (value: unknown, context: Record<string, unknown>) => {
            record(calls, '/a inject', context);
            return value === 5 ? { '../on': false } : {};
          },
        },
      },
    },
  } as const;
  return [
    {
      name: 'context omitted parent',
      mount: () => mountForm(omittedParent, { on: true, p: { a: '' } }),
      steps: [registerResolver(calls, '/p/a'), writeAt('/on', false)],
    },
    {
      name: 'context child departs with its parent',
      mount: () => mountForm(departingParent, { on: true, p: { a: 'x' } }),
      steps: [
        registerResolver(calls, '/p'),
        registerResolver(calls, '/p/a'),
        writeAt('/on', false),
      ],
    },
    {
      name: 'context virtual group whose member departs',
      mount: () => mountForm(pair, { on: true, a: 'x', b: 'y' }),
      steps: [registerResolver(calls, '/a'), writeAt('/on', false)],
    },
    {
      name: 'context injection fires, then its field departs in the same operation',
      mount: () => mountForm(injectThenDepart, { on: true, a: 1 }),
      steps: [registerResolver(calls, '/a'), writeAt('/a', 5)],
    },
  ];
}
