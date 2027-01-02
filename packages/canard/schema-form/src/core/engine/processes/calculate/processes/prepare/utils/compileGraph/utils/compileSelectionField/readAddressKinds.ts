import type {
  EdgeInput,
  Kind,
} from '../../../../../../structures/contract/types/graphInput';

/**
 * List the kinds that the declarations of an address state anywhere, applied or not. They give a discriminator key its
 * node type while no branch applies: the key still needs an input.
 * @param candidates - Every edge of the address in layout order.
 * @returns The kinds in authored order, each once.
 */
export function readAddressKinds(candidates: readonly EdgeInput[]): Kind[] {
  const kinds = candidates.flatMap(({ shape }) => shape.kinds);
  return kinds.filter((kind, index) => kinds.indexOf(kind) === index);
}
