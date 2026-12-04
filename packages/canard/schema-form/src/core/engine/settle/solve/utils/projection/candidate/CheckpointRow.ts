import type { BlueprintChildEntry, BlueprintNode } from '../../../../../blueprint';
import type { FieldReading } from '../../../../types/solvedState';
import type { FieldSource } from '../../../../types/sourceState';
import type { DeclarationBinding } from '../../selection/declarationBinding';
import type { CheckpointBranch } from './CheckpointBranch';

/** Facts whose compound values are opened at the requesting layout. */
export const enum OccurrenceFlag {
  Live = 1,
  AlternateChildren = 2,
  Closing = 4,
  Dormant = 8,
  FormulaSupply = 16,
  ScalarReading = 32,
  RequiresProjection = 64,
  AllDeclarations = 128,
  LocalReading = 256,
}

/** Number of low bits reserved for occurrence flags. */
export const OCCURRENCE_TYPE_SHIFT = 9;

/** A window in an ordered table of occurrence or relation addresses. */
export type CheckpointRange = number | { readonly start: number; readonly count: number };

/** Nonempty branches keep their grouping proof with their ordered span. */
export type CheckpointChildRange = CheckpointRange | {
  readonly start: number;
  readonly count: number;
  readonly branch: CheckpointBranch;
};

/** Read the range that owns the grouped child bindings. */
export type GroupedCheckpointRange = Extract<CheckpointChildRange, { branch: CheckpointBranch }>;

/** A bound edge's address when an occurrence has no installed source. */
export type OccurrenceAddress = Pick<FieldSource, 'slot' | 'path' | 'parentSlot'>;

/** One occurrence row, writable only by its owner before the first seal. */
export class CheckpointRow {
  /**
   * Keep geometry and the solved reading at the same occurrence address.
   * @param binding - Installed source or typed address before installation
   * @param template - Blueprint occurrence used by the candidate
   * @param entry - Blueprint edge providing authored declaration bindings
   * @param reading - Sole settled reading when this row wins its slot
   * @param ordinal - Dense position under the typed slot's owning occurrence
   * @param bindings - Exceptional bindings that cannot be recovered from an authored edge
   * @param publicChildren - Ordered public occurrence addresses
   * @param equationChildren - Ordered latent occurrence addresses
   * @param flags - Admission, closure and supply facts
   * @param relation - Ordered demand incidence addresses
   * @param registers - Held register cell when its proof remains installed
   * @param alternate - Earlier occurrence at the same typed slot
   * @param __owner__ - Writer token valid until the directory seals
   */
  constructor(
    public binding: FieldSource | OccurrenceAddress,
    readonly template: BlueprintNode,
    readonly entry: BlueprintChildEntry | undefined,
    public reading: FieldReading | undefined,
    readonly ordinal: number,
    readonly bindings: readonly DeclarationBinding[] | undefined,
    readonly publicChildren: CheckpointChildRange,
    readonly equationChildren: CheckpointChildRange,
    public flags: number,
    public relation: CheckpointRange,
    public registers: object | undefined,
    readonly alternate: number,
    private readonly __owner__: object,
  ) {}

  /** Typed position at the checkpoint, including an occurrence that was never installed. */
  get address(): OccurrenceAddress {
    return this.binding;
  }

  /** Existing source when it owns the row's typed address. */
  get source(): FieldSource | undefined {
    return 'template' in this.binding ? this.binding : undefined;
  }

  /** The authored span behind either the public or latent projection. */
  get group(): GroupedCheckpointRange | undefined {
    const { publicChildren, equationChildren } = this;
    if (typeof publicChildren === 'object' && 'branch' in publicChildren)
      return publicChildren;
    return typeof equationChildren === 'object' && 'branch' in equationChildren
      ? equationChildren : undefined;
  }

  /**
   * Attach the checkpoint's selected source and reading while keeping geometry.
   * @param owner - Current write token from the occurrence directory
   * @param source - Authoritative source owned by the selected version
   * @param reading - Live reading at this occurrence, if any
   * @param hasLocalContext - Whether this view must reopen the reading's context
   * @param preservesProjection - Whether a new source keeps every consumed token
   * @returns The same row when both channels are unchanged
   */
  completeReading(
    owner: object,
    source: FieldSource | undefined,
    reading: FieldReading | undefined,
    hasLocalContext = (this.flags & OccurrenceFlag.LocalReading) !== 0,
    preservesProjection = true,
  ): CheckpointRow {
    const localFlags = hasLocalContext ? this.flags | OccurrenceFlag.LocalReading
      : this.flags & ~OccurrenceFlag.LocalReading;
    const flags = preservesProjection ? localFlags
      : (localFlags & ~OccurrenceFlag.ScalarReading) | OccurrenceFlag.RequiresProjection;
    if (this.source === source && this.reading === reading && flags === this.flags) return this;
    const { slot, path, parentSlot } = this.binding;
    const binding = source ?? (this.source === undefined ? this.binding : { slot, path, parentSlot });
    if (owner === this.__owner__) {
      this.binding = binding;
      this.reading = reading;
      this.flags = flags;
      return this;
    }
    return new CheckpointRow(binding, this.template, this.entry, reading, this.ordinal,
      this.bindings, this.publicChildren, this.equationChildren, flags,
      this.relation, this.registers, this.alternate, owner);
  }

  /**
   * Point to the current demand range and existing held cell.
   * @param owner - Current write token from the occurrence directory
   * @param relation - Current range of addressed incidences
   * @param registers - Cell or range still owned by the held table
   * @returns Row with the same source, geometry and live reading
   */
  completeRelation(owner: object, relation: CheckpointRange, registers: object | undefined): CheckpointRow {
    if (this.relation === relation && this.registers === registers) return this;
    if (owner === this.__owner__) {
      this.relation = relation;
      this.registers = registers;
      return this;
    }
    return new CheckpointRow(this.binding, this.template, this.entry, this.reading, this.ordinal,
      this.bindings, this.publicChildren, this.equationChildren, this.flags,
      relation, registers, this.alternate, owner);
  }

}
