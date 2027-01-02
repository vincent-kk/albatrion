import {
  type BlueprintGate,
  createBlueprintGate,
} from '../../../../structures/blueprint';

/**
 * What a declaration hands down to its pieces and to what it refers to while the ways to it are still collected: one condition that
 * stands for all of its own. It is the first one of every way from a declaration, so `sealSlot` knows by its place whose it stands for.
 */
export const HOLDER_CONDITIONS: readonly BlueprintGate[] = Object.freeze([
  createBlueprintGate({
    kind: 'ways',
    schemaPath: '',
    condition: Object.freeze({ id: -1, lists: [] }),
  }),
]);
