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
  /** In the order they came. */
  readonly entries: SlotEntry[];
  /** By everything that tells two declarations of one authored address apart (`nameEntry`); absent until a second one comes. */
  entriesByName?: Map<string, SlotEntry>;
  /**
   * What each authored address states, by the address and whether it stands as a fragment (`checkAuthored`); absent until a second
   * declaration comes.
   */
  read?: Map<string, AuthoredFacts>;
}

/** What a declaration states whatever leads to it. */
export interface AuthoredFacts {
  /** The types it states or implies by itself. */
  readonly ownTypes: readonly SchemaTypeName[] | undefined;
}

/** A declaration of an address and the ways that bring it. */
export interface SlotEntry {
  /** Can still be completed until the slot is sealed (`sealSlot`). */
  readonly declaration: {
    -readonly [Key in keyof PropertyDeclaration]: PropertyDeclaration[Key];
  };
  /** The fragment of the declaration, completed at the same time. */
  readonly fragment: MutableFragment;
  /** What brought it first, with the context its own conditions give it. */
  readonly input: SchemaInput;
  /** What it states. */
  readonly facts: AuthoredFacts;
  /** Whether a condition stands on its first way. */
  readonly isGated: boolean;
  /** Every way found so far. */
  readonly ways: SlotWay[];
  /** Its conditions once all ways are known (`sealSlot`). */
  gates?: readonly BlueprintGate[];
  /** The declarations of the field that lead to it, by id (`listOwners`). */
  owners?: readonly number[];
  /** Whether it can stand at several places (`sealSlot`). */
  isMovable?: boolean;
  /** What its `$ref` refers to. */
  target?: SlotEntry;
  /** Its pieces in the order of the keywords. */
  readonly pieces: SlotEntry[];
}

/** One way that brings a declaration to the address. */
export interface SlotWay {
  /** What holds it as a piece, declares its field, or refers to it; undefined for the root. */
  readonly holder: SchemaInput['fragment'];
  /**
   * The declaration of the address that holds it or refers to it; undefined for one of the address itself. The first condition of
   * the way then stands for all conditions of that one (`HOLDER_CONDITIONS`), and no way without one has such a condition.
   */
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
