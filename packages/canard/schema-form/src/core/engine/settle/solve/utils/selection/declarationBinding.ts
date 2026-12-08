import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../blueprint';
import type { BoundDeclaration, GateFrame } from '../../types/boundDeclaration';
import { bindOwnDeclaration } from '../projection/prepareFieldProjection/bindOwnDeclaration';

/** Blueprint declaration and the parts of its binding determined at projection time. */
export interface OwnDeclarationBinding {
  /** Authored facts owned by the blueprint. */
  readonly authored: PropertyDeclaration;
  /** Concrete address at which the declaration is bound. */
  readonly pointer: string;
  /** Enclosing occurrence, shared with the parent binding. */
  readonly gateParent: GateFrame | undefined;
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

/**
 * Reconstruct a canonical bound declaration when an observer asks for one. It carries its binding
 * as provenance, as a declaration bound at projection does, so a declaration rebuilt from a row
 * equals the one its occurrence held.
 * @param binding - A row's compact handle or a synthetic contribution
 * @returns The bound declaration
 */
export function expandDeclarationBinding(
  binding: DeclarationBinding,
): BoundDeclaration {
  if (!('authored' in binding)) return binding;
  const declaration = bindOwnDeclaration(
    binding.authored,
    { pointer: binding.pointer, parent: binding.gateParent },
    binding.typeAnchor,
  );
  Object.defineProperty(declaration, OWN_DECLARATION, { value: binding });
  return declaration;
}
