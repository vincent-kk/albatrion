import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../blueprint';
import type { BoundDeclaration, GateFrame } from '../../types/boundDeclaration';
import { bindOwnDeclaration } from '../projection/prepareFieldProjection/bindOwnDeclaration';

/** Blueprint declaration and the parts of its binding determined at projection time. */
interface OwnDeclarationBinding {
  /** Authored facts owned by the blueprint. */
  readonly authored: PropertyDeclaration;
  /** Concrete location from which this occurrence resolves its reads. */
  readonly gateFrame: GateFrame;
  /** Unconditional type restriction of this route, when supplied. */
  readonly typeAnchor: readonly SchemaTypeName[] | undefined;
}

/** An own-declaration handle or an explicit synthetic control contribution. */
export type DeclarationBinding = OwnDeclarationBinding | BoundDeclaration;

/** Internal provenance attached only to unmodified blueprint declarations. */
export const OWN_DECLARATION = Symbol('ownDeclaration');

/** Read the compact handle, preserving synthetic declarations explicitly. */
export function readDeclarationBinding(
  declaration: BoundDeclaration & {
    readonly [OWN_DECLARATION]?: OwnDeclarationBinding;
  },
): DeclarationBinding {
  return declaration[OWN_DECLARATION] ?? declaration;
}

/** Reconstruct a canonical bound declaration when an observer asks for one. */
export function expandDeclarationBinding(
  binding: DeclarationBinding,
): BoundDeclaration {
  return 'authored' in binding
    ? bindOwnDeclaration(
        binding.authored,
        binding.gateFrame,
        binding.typeAnchor,
      )
    : binding;
}
