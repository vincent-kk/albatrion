import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';

/**
 * Seed dormant payloads through the timing device's public replacement path.
 * @param count - Number of mutually exclusive authored branches
 * @returns Public root whose first branch is live and other payloads are latent
 */
export const createInactiveContractTree = (count = 8) => {
  const tree = makeFieldNodeTree({
    type: 'object',
    properties: { kind: { type: 'string' } },
    oneOf: Array.from({ length: count }, (_, index) => ({
      controls: { active: `./kind === "kind_${index}"` },
      properties: { [`payload_${index}`]: { type: 'string' } },
    })),
  });
  tree.root.setValue({ kind: 'kind_0' });
  const kind = tree.root.find('/kind')!;
  // Each branch takes its payload while it applies; it stays with the hidden field afterwards.
  for (let index = count - 1; index >= 0; index--) {
    kind.setValue(`kind_${index}`);
    tree.root.find(`/payload_${index}`)!.setValue(`value_${index}`);
  }
  return tree;
};
