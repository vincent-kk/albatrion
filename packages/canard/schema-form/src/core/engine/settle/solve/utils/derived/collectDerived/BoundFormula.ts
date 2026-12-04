import type { BoundDeclaration } from '../../../types/boundDeclaration';
import type { BoundDerived } from '../../../types/boundDerived';
import type { ProjectedField } from '../../../types/projectedField';
import { expandDeclarationBinding } from '../../selection/declarationBinding';
import type {
  DeclarationBinding,
  OwnDeclarationBinding,
} from '../../selection/declarationBinding';

/** A bound formula carrying a shared declaration handle through layout reuse. */
export class BoundFormula implements BoundDerived {
  /** Slot and typed address provided by the bound source. */
  readonly source: BoundDerived['source'];
  /** Canonical pointer of the affected field. */
  readonly pointer: BoundDerived['pointer'];
  /** Compiled rule owned by the blueprint. */
  readonly expression: BoundDerived['expression'];
  /** Bound evaluation arguments in authored order. */
  readonly arguments: BoundDerived['arguments'];
  /** Complete bound dependency tuple, including authored watches. */
  readonly reads: BoundDerived['reads'];

  private readonly __declaration__:
    | OwnDeclarationBinding['authored']
    | BoundDeclaration;
  private readonly __parent__: OwnDeclarationBinding['gateParent'];
  private readonly __typeAnchor__: OwnDeclarationBinding['typeAnchor'];

  /** Keep the blueprint declaration and the varying parts of its bound location. */
  constructor(
    facts: Omit<
      BoundDerived,
      'declaration' | 'key' | 'element' | 'reportPointer'
    >,
    binding: DeclarationBinding,
    readonly projectedKind: ProjectedField['template']['kind'],
    readonly orderedTypes: string,
  ) {
    this.source = facts.source;
    this.pointer = facts.pointer;
    this.expression = facts.expression;
    this.arguments = facts.arguments;
    this.reads = facts.reads;
    this.__declaration__ = 'authored' in binding ? binding.authored : binding;
    this.__parent__ = 'authored' in binding ? binding.gateParent : undefined;
    this.__typeAnchor__ =
      'authored' in binding ? binding.typeAnchor : undefined;
  }

  /** Canonical occurrence identity when a diagnostic, charge or graph patch requests it. */
  get key(): BoundDerived['key'] {
    return JSON.stringify([this.source.slot, this.expression.schemaPath]);
  }

  /** Authored order can be read directly from the blueprint declaration. */
  get order(): BoundDerived['declaration'] {
    return this.__declaration__;
  }

  /** Shared blueprint address or explicit binding for a synthetic declaration. */
  get binding(): DeclarationBinding {
    const authored = this.__declaration__;
    return 'gateFrame' in authored
      ? authored
      : {
          authored,
          pointer: this.pointer,
          gateParent: this.__parent__,
          typeAnchor: this.__typeAnchor__,
        };
  }

  /** Tuple position provided by an authored virtual group. */
  get element(): BoundDerived['element'] {
    const declaration = this.__declaration__;
    return 'tupleElement' in declaration ? declaration.tupleElement : undefined;
  }

  /** A virtual formula reports at its group and a direct formula at its field. */
  get reportPointer(): string {
    return this.element?.groupPointer ?? this.pointer;
  }

  /** Canonical bound declaration for an attempt or complete graph observation. */
  get declaration(): BoundDerived['declaration'] {
    return expandDeclarationBinding(this.binding);
  }

  /** Read this formula as a canonical plain occurrence record. */
  observe(): BoundDerived {
    return {
      key: this.key,
      source: this.source,
      pointer: this.pointer,
      reportPointer: this.reportPointer,
      expression: this.expression,
      element: this.element,
      arguments: this.arguments,
      reads: this.reads,
      declaration: this.declaration,
    };
  }
}
