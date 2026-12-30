import type { SchemaTypeName } from '../../../../foundations/types/schemaType';
import type { Standing } from '../../../../foundations/utils/ranks/standing';
import type {
  BlueprintGate,
  PropertyDeclaration,
} from '../../../../structures/blueprint';
import type { MutableFragment, SchemaInput } from '../../types/analysis';

/** The declarations of one address while they are collected. Each stands here once, however many ways bring it. */
export interface Slot {
  /** Data host of the address. */
  readonly path: string;
  /** By everything that tells two declarations of one authored address apart (`nameEntry`). */
  readonly entries: Map<string, SlotEntry>;
  /** By the condition that stands for those of a declaration while its ways are collected. */
  readonly pending: Map<BlueprintGate, SlotEntry>;
  /** What each authored address states, by the address and whether it stands as a fragment (`checkAuthored`). */
  readonly read: Map<string, AuthoredFacts>;
}

/** What a declaration states whatever leads to it. */
export interface AuthoredFacts {
  /** The types it states or implies by itself. */
  readonly ownTypes: readonly SchemaTypeName[] | undefined;
}

/** A declaration of an address and the ways that bring it. */
export interface SlotEntry {
  readonly declaration: {
    -readonly [Key in keyof PropertyDeclaration]: PropertyDeclaration[Key];
  };
  readonly fragment: MutableFragment;
  /** What the pieces of the declaration inherit until all ways are known. */
  readonly pending: BlueprintGate;
  /** Whether a condition stands on its first way. */
  readonly isGated: boolean;
  readonly ways: SlotWay[];
  /** What its `$ref` refers to. */
  target?: SlotEntry;
  /** Its pieces in the order of the keywords. */
  readonly pieces: SlotEntry[];
}

/** One way that brings a declaration to the address. */
export interface SlotWay {
  /** What holds it as a piece, declares its field, or refers to it; undefined for the root. */
  readonly holder: SchemaInput['fragment'];
  /** The declaration of the address that holds it or refers to it; undefined for one of the address itself. */
  readonly from?: SlotEntry;
  /** The `$ref` of the holder leads here. */
  readonly isTarget: boolean;
  /** Its own rank with the references that lead to it. */
  readonly standing: Standing;
  /** All of its conditions, those of the holder first. */
  readonly gates: readonly BlueprintGate[];
  /** Whether what the way goes through can stand at several places (`PropertyDeclaration.isMovable`). */
  readonly isMovable: boolean;
}
