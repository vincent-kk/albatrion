import type {
  BlueprintGate,
  PropertyDeclaration,
} from '../../../structures/blueprint';

/** The conditions under which a declaration gives the children of a container. */
export interface Admission {
  /** Those of the declaration itself. */
  readonly held: readonly BlueprintGate[];
  /** What the open alternatives around it ask besides, the innermost first. */
  readonly askedGates: readonly BlueprintGate[];
}

/** What a declaration of a node tells about the ways that bring it. */
export type BroughtDeclaration = Pick<
  PropertyDeclaration,
  'branch' | 'gates' | 'schemaPath' | 'fragmentId' | 'ways'
>;
