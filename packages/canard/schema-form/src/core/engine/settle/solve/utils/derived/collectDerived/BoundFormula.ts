import type { BoundDerived } from '../../../types/boundDerived';
import { expandDeclarationBinding } from '../../selection/declarationBinding';
import type { DeclarationBinding } from '../../selection/declarationBinding';

/** A bound formula carrying a shared declaration handle through layout reuse. */
export class BoundFormula implements BoundDerived {
  /** Stable identity used by the ordered relation and the held register table. */
  readonly key: BoundDerived['key'];
  /** Slot and typed address provided by the bound source. */
  readonly source: BoundDerived['source'];
  /** Canonical pointer of the affected field. */
  readonly pointer: BoundDerived['pointer'];
  /** Published path that receives a report for this occurrence. */
  readonly reportPointer: BoundDerived['reportPointer'];
  /** Compiled rule owned by the blueprint. */
  readonly expression: BoundDerived['expression'];
  /** Tuple member, when the rule is declared by a virtual group. */
  readonly element: BoundDerived['element'];
  /** Bound evaluation arguments in authored order. */
  readonly arguments: BoundDerived['arguments'];
  /** Complete bound dependency tuple, including authored watches. */
  readonly reads: BoundDerived['reads'];

  /** Keep a binding handle while sharing the immutable authored rule. */
  constructor(
    facts: Omit<BoundDerived, 'declaration'>,
    private readonly __binding__: DeclarationBinding,
  ) {
    this.key = facts.key;
    this.source = facts.source;
    this.pointer = facts.pointer;
    this.reportPointer = facts.reportPointer;
    this.expression = facts.expression;
    this.element = facts.element;
    this.arguments = facts.arguments;
    this.reads = facts.reads;
  }

  /** Authored order can be read directly from the blueprint declaration. */
  get order(): BoundDerived['declaration'] {
    return 'authored' in this.__binding__
      ? this.__binding__.authored
      : this.__binding__;
  }

  /** Canonical bound declaration for an attempt or complete graph observation. */
  get declaration(): BoundDerived['declaration'] {
    return expandDeclarationBinding(this.__binding__);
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
