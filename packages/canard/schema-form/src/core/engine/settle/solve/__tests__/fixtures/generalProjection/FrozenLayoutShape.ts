// Frozen projection geometry comparator from d57b9e2b0.
import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isPlainObject } from '@winglet/common-utils/filter';

import { sameModelValue } from '../../../../utils/readings/sameModelValue';
import { BoundFormula } from '../../../utils/derived/collectDerived/BoundFormula';
import { expandDeclarationBinding, readDeclarationBinding } from '../../../utils/selection/declarationBinding';
import type { DeclarationBinding } from '../../../utils/selection/declarationBinding';
import type { BoundDeclaration } from '../../../types/boundDeclaration';
import type { ProjectedField } from '../../../types/projectedField';

/** The graph-visible coordinates of a projected occurrence, without its value. */
interface LayoutFrame {
  /** Current occurrence and original typed slot coordinates. */
  readonly pointer: ProjectedField['pointer'];
  readonly slot: ProjectedField['source']['slot'];
  readonly path: ProjectedField['source']['path'];
  /** Selected kind and allowed types affect candidate collection. */
  readonly kind: ProjectedField['template']['kind'];
  readonly types: string;
  /** Public and latent projection placement in authoring order. */
  readonly children: readonly string[];
  readonly alternates: readonly string[] | undefined;
  /** Authored sources and bound frames used by occurrence collectors. */
  readonly declarations: DeclarationBinding | readonly DeclarationBinding[];
}

/** A leaf whose existing formula already owns the same projection coordinates. */
type Frame = LayoutFrame | BoundFormula;

/** Writes exact canonical layout evidence while the projector binds the tree. */
export class FrozenLayoutShape {
  /** Number of canonical occurrences encountered in this candidate. */
  private __count__ = 0;
  /** A replacement starts only at the first coordinate that differs. */
  private __replacement__: Frame[] | undefined;
  /** Coordinates of the shape currently owned by the relation. */
  private readonly __previous__: readonly Frame[];

  /**
   * Start a candidate shape relative to the existing relation.
   * @param previous - Complete frames from that layout or an empty initial boundary
   */
  constructor(previous: readonly Frame[] = []) {
    this.__previous__ = previous;
  }

  /** Whether every candidate coordinate agrees in the same order. */
  get isUnchanged(): boolean {
    return this.__replacement__ === undefined && this.__count__ === this.__previous__.length;
  }

  /** Ordered coordinates with the original table shared by an unchanged layout. */
  get frames(): readonly Frame[] {
    return this.__replacement__ ?? (
      this.__count__ === this.__previous__.length
        ? this.__previous__
        : (this.__replacement__ = this.__previous__.slice(0, this.__count__))
    );
  }

  /**
   * Record the graph facts of one occurrence as the projector closes it.
   * @param field - Canonical projection with both public and alternate bindings
   */
  record(field: ProjectedField): void {
    const ordinal = this.__count__++;
    const before = this.__previous__[ordinal];
    const { pointer, source: { slot, path }, template: { kind }, types,
      children, equationChildren, declarations } = field;
    const orderedTypes = types.length === 1 ? types[0] : types.join(',');
    const agrees =
      before instanceof BoundFormula
        ? before.pointer === pointer &&
          before.source.slot === slot &&
          sameModelValue(before.source.path, path, true) &&
          before.projectedKind === kind &&
          before.orderedTypes === orderedTypes &&
          children.length === 0 &&
          equationChildren === undefined &&
          declarations.length === 1 &&
          sameDeclaration(before.binding, declarations[0])
        : before !== undefined &&
      before.pointer === pointer && before.slot === slot && before.kind === kind &&
      sameModelValue(before.path, path, true) &&
      before.types === orderedTypes &&
      sameChildren(before.children, children) &&
      sameChildren(before.alternates, equationChildren) &&
      sameDeclarations(before.declarations, declarations);
    if (!agrees) {
      (this.__replacement__ ??= this.__previous__.slice(0, ordinal)).push({
        pointer, slot, path, kind, types: orderedTypes,
        children: children.length ? children.map(({ pointer }) => pointer) : EMPTY_ARRAY,
        alternates: equationChildren?.map(({ pointer }) => pointer),
        declarations: declarations.length === 1
          ? readDeclarationBinding(declarations[0])
          : declarations.map(readDeclarationBinding),
      });
    } else this.__replacement__?.push(before);
  }

}

/** Compare ordered child addresses, including absence of the entire latent channel. */
function sameChildren(before: readonly string[] | undefined, current: readonly ProjectedField[] | undefined): boolean {
  if (before === undefined || current === undefined) return before === current;
  return before.length === current.length && current.every((field, ordinal) => before[ordinal] === field.pointer);
}

/** Compare the retained singleton or ordered alternatives with the current bindings. */
function sameDeclarations(
  before: LayoutFrame['declarations'],
  declarations: readonly BoundDeclaration[],
): boolean {
  if ('id' in before || 'authored' in before)
    return declarations.length === 1 && sameDeclaration(before, declarations[0]);
  return declarations.length === before.length &&
    declarations.every((declaration, index) => sameDeclaration(before[index], declaration));
}

/**
 * Compare bound coordinates and immutable authored inputs without examining input values.
 * @param before - Declaration from the existing layout
 * @param current - Candidate declaration at the corresponding occurrence
 * @returns Whether collectors bind the same declaration and relative reads
 */
function sameDeclaration(before: DeclarationBinding, current: BoundDeclaration) {
  const next = readDeclarationBinding(current);
  if ('authored' in before && 'authored' in next && before.authored === next.authored)
    return before.pointer === next.pointer &&
      sameModelValue(before.gateParent, next.gateParent, true) &&
      sameModelValue(before.typeAnchor, next.typeAnchor, true);
  const { schema: oldSchema, gates: oldGates, ...oldFrame } = expandDeclarationBinding(before);
  const { schema, gates, ...frame } = current;
  return sameModelValue(oldFrame, frame, true) &&
    sameModelValue(oldGates, gates, true) &&
    (oldSchema === schema ||
      (oldFrame.controlHost !== undefined &&
        isPlainObject(oldSchema) && isPlainObject(schema) &&
        sameModelValue(oldSchema.controls, schema.controls, true)));
}
