import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import { createDispatchTree } from '@/schema-form/core/engine/__tests__/fixtures/createDispatchTree';
import type { DispatchTestNode } from '@/schema-form/core/engine/__tests__/fixtures/createDispatchTree';
import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import { ValidationMode } from '@/schema-form/core/engine/foundations/types/state';
import { dispatchMount, dispatchSetValue } from '@/schema-form/core/engine/processes/dispatch';

/*
 * Gate binding through recursive references: an item takes its own branch, an outer item's
 * contribution reaches its children, a presence gate reads across references, and an item's own
 * keyword follows its own discriminator. Each case is also compared with a fresh load.
 */

export type Node = DispatchTestNode;

export const mount = (schema: BlueprintSchema, value: unknown): Node => {
  const { root, runtime } = createDispatchTree(
    schema,
    value,
    createTestValidator(),
  );
  runtime.validationMode = ValidationMode.None;
  dispatchMount(root, value, undefined, { deferValidation: true });
  return root;
};

export const at = (root: Node, path: string): Node | undefined => {
  let node: Node | undefined = root;
  for (const name of path.split('/').slice(1)) {
    node = node?.__childrenByName__?.[name];
    if (!node) return undefined;
  }
  return node;
};

export const write = (root: Node, path: string, value: unknown): string => {
  const node = at(root, path);
  if (!node) return `absent ${path}`;
  try {
    dispatchSetValue(node, value);
    return 'ok';
  } catch (error) {
    return `threw ${String(error instanceof Error ? error.message : error)}`;
  }
};

export const UNBOUNDED_LINK = {
  type: 'object',
  properties: {
    enabled: { type: 'boolean', default: true },
    next: {
      type: 'array',
      default: [{}],
      items: { $ref: '#/$defs/UnboundedLink' },
      controls: { active: '../enabled === true' },
    },
    distant: {
      type: 'boolean',
      controls: { active: `${'../'.repeat(20)}grow === true` },
    },
  },
} as const;

/** Copy of `addUnboundedFillChain({ type: 'object' })` (656ad11d2 fixture). */
export const chainB3: BlueprintSchema = {
  type: 'object',
  properties: {
    grow: { type: 'boolean' },
    chain: {
      type: 'array',
      default: [{}],
      items: { $ref: '#/$defs/UnboundedLink' },
      controls: { active: '../grow === true' },
    },
  },
  $defs: { UnboundedLink: UNBOUNDED_LINK },
};
