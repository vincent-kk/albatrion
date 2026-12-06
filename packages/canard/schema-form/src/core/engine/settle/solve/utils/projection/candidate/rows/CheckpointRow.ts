import type { BlueprintChildEntry, BlueprintNode } from '../../../../../../blueprint';
import type { FieldReading } from '../../../../../types/solvedState';
import type { FieldSource } from '../../../../../types/sourceState';
import type { FormulaCell, RegisterRange } from '../../../../types/checkpointRegister';
import type { DeclarationBinding } from '../../../selection/declarationBinding';
import type { CheckpointLineage } from './CheckpointLineage';
import type { CheckpointBranch } from '../children/CheckpointBranch';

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

/** Low bits cover every single-kind occurrence, including all selection flags. */
const INLINE_FLAGS = 2 ** 12;

/** Highest coordinate count that keeps the common encoding in a small integer. */
const INLINE_ORDINALS = 2 ** 18;

/** Wider coordinates used when an alternate or a longer type sequence is present. */
type OccurrenceCoordinates = number | {
  readonly ordinal: number;
  readonly alternate: number;
  readonly flags: number;
};

/**
 * Keep common coordinates inline while preserving all addresses and flags.
 * @param ordinal - Position in the owning branch, or minus one for a root
 * @param alternate - Earlier occurrence of the same typed slot
 * @param flags - Selection and encoded type order
 * @returns Same coordinate information with an inline small-integer representation when it fits
 */
function encodeCoordinates(ordinal: number, alternate: number, flags: number): OccurrenceCoordinates {
  return alternate === -1 && ordinal + 1 < INLINE_ORDINALS && flags < INLINE_FLAGS
    ? (ordinal + 1) * INLINE_FLAGS + flags
    : { ordinal, alternate, flags };
}

/** One occurrence row, writable only by its owner before the first seal. */
export class CheckpointRow {
  /** Private calculation state excluded from structural reading observations. */
  declare private __registers__: FormulaCell | RegisterRange | undefined;
  /** Coordinates owned by the row and replaced together when reading flags change. */
  private __coordinates__: OccurrenceCoordinates;
  /** A native type reference not supplied by the row's retained reading. */
  declare private __nativeTypes__?: FieldReading['types'];
  /** A rank array produced by native placement instead of the retained reading. */
  declare private __nativeRank__?: FieldReading['rank'];
  /** Exact projected source of a published row awaiting canonical installation. */
  declare private __projectionSource__?: FieldSource;
  /** Supply, transition and demand evidence present only at a lineage boundary. */
  declare readonly lineage?: CheckpointLineage;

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
   * @param nativeTypes - Current type array when the reading supplies a different reference
   * @param nativeRank - Current rank array when the reading supplies a different reference
   * @param projectionSource - Observed source carried until canonical installation
   * @param lineage - Optional current supply and allocation evidence
   */
  constructor(
    public binding: FieldSource | OccurrenceAddress,
    readonly template: BlueprintNode,
    readonly entry: BlueprintChildEntry | undefined,
    public reading: FieldReading | undefined,
    ordinal: number,
    readonly bindings: readonly DeclarationBinding[] | undefined,
    readonly publicChildren: CheckpointChildRange,
    readonly equationChildren: CheckpointChildRange,
    flags: number,
    public relation: CheckpointRange,
    registers: FormulaCell | RegisterRange | undefined,
    alternate: number,
    private readonly __owner__: object,
    nativeTypes?: FieldReading['types'],
    nativeRank?: FieldReading['rank'],
    projectionSource?: FieldSource,
    lineage?: CheckpointLineage,
  ) {
    this.__coordinates__ = encodeCoordinates(ordinal, alternate, flags);
    Object.defineProperty(this, '__registers__', { value: registers, writable: true });
    if (nativeTypes !== undefined) this.__nativeTypes__ = nativeTypes;
    if (nativeRank !== undefined) this.__nativeRank__ = nativeRank;
    if (projectionSource !== undefined) this.__projectionSource__ = projectionSource;
    if (lineage !== undefined) this.lineage = lineage;
  }

  /** Typed position at the checkpoint, including an occurrence that was never installed. */
  get address(): OccurrenceAddress {
    return this.binding;
  }

  /** Existing source when it owns the row's typed address. */
  get source(): FieldSource | undefined {
    return 'template' in this.binding ? this.binding : undefined;
  }

  /** @returns The source available to read the selected payload before or after installation. */
  get observedSource(): FieldSource | undefined {
    return this.source ?? this.__projectionSource__;
  }

  /** @returns The exact kind array supplied by the current native projection. */
  get nativeTypes(): FieldReading['types'] | undefined {
    return this.__nativeTypes__ ?? this.reading?.types;
  }

  /** @returns The exact rank supplied by native placement. */
  get nativeRank(): FieldReading['rank'] | undefined {
    return this.__nativeRank__ ?? this.reading?.rank;
  }

  /**
   * Keep differing native kind and rank references on the current selected row.
   * @param owner - Current page editor ownership token
   * @param types - Types from the native projection of this occurrence
   * @param rank - Ordered placement from the same native occurrence
   * @param projectedSource - Exact source when the preceding step has not installed it
   * @returns The prior row if the reference remains the same.
   */
  bindNativeInputs(owner: object, types: FieldReading['types'], rank: FieldReading['rank'],
    projectedSource?: FieldSource): CheckpointRow {
    const nativeTypes = types === this.reading?.types ? undefined : types;
    const nativeRank = rank === this.reading?.rank ? undefined : rank;
    const projectionSource = this.source === undefined
      ? projectedSource ?? this.__projectionSource__ : undefined;
    if (nativeTypes === this.__nativeTypes__ && nativeRank === this.__nativeRank__ &&
      projectionSource === this.__projectionSource__) return this;
    if (owner === this.__owner__) {
      if (nativeTypes === undefined) delete this.__nativeTypes__;
      else this.__nativeTypes__ = nativeTypes;
      if (nativeRank === undefined) delete this.__nativeRank__;
      else this.__nativeRank__ = nativeRank;
      if (projectionSource === undefined) delete this.__projectionSource__;
      else this.__projectionSource__ = projectionSource;
      return this;
    }
    return new CheckpointRow(this.binding, this.template, this.entry, this.reading, this.ordinal,
      this.bindings, this.publicChildren, this.equationChildren, this.flags,
      this.relation, this.registers, this.alternate, owner, nativeTypes, nativeRank, projectionSource, this.lineage);
  }

  /** Register cells in the version selected by this occurrence. */
  get registers(): FormulaCell | RegisterRange | undefined {
    return this.__registers__;
  }

  /** Dense position under the owning branch. */
  get ordinal(): number {
    const coordinate = this.__coordinates__;
    return typeof coordinate === 'number' ? Math.floor(coordinate / INLINE_FLAGS) - 1 : coordinate.ordinal;
  }

  /** Earlier occurrence at the same typed slot, if any. */
  get alternate(): number {
    const coordinate = this.__coordinates__;
    return typeof coordinate === 'number' ? -1 : coordinate.alternate;
  }

  /** Selection flags followed by the occurrence's ordered types. */
  get flags(): number {
    const coordinate = this.__coordinates__;
    return typeof coordinate === 'number' ? coordinate % INLINE_FLAGS : coordinate.flags;
  }

  /** Formula result in the row's singleton or range representation. */
  get formula(): FormulaCell | undefined {
    const { registers } = this;
    return registers && ('formula' in registers ? registers.formula : registers);
  }

  /** Gate cells share the occurrence range with its formula when present. */
  get decisions(): RegisterRange['decisions'] | undefined {
    const { registers } = this;
    return registers && 'decisions' in registers ? registers.decisions : undefined;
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
      if (this.reading !== reading || !reading) {
        delete this.__nativeTypes__;
        delete this.__nativeRank__;
      }
      if (source !== undefined || reading === undefined) delete this.__projectionSource__;
      this.reading = reading;
      this.__coordinates__ = encodeCoordinates(this.ordinal, this.alternate, flags);
      return this;
    }
    return new CheckpointRow(binding, this.template, this.entry, reading, this.ordinal,
      this.bindings, this.publicChildren, this.equationChildren, flags,
      this.relation, this.registers, this.alternate, owner,
      reading && reading === this.reading ? this.__nativeTypes__ : undefined,
      reading && reading === this.reading ? this.__nativeRank__ : undefined,
      reading && source === undefined ? this.__projectionSource__ : undefined, this.lineage);
  }

  /**
   * Point to the current demand and register ranges.
   * @param owner - Current write token from the occurrence directory
   * @param relation - Current range of addressed incidences
   * @param registers - Cells owned by this row
   * @returns Row with the same source, geometry and live reading
   */
  completeRelation(
    owner: object,
    relation: CheckpointRange,
    registers: FormulaCell | RegisterRange | undefined,
  ): CheckpointRow {
    if (this.relation === relation && this.registers === registers) return this;
    if (owner === this.__owner__) {
      this.relation = relation;
      this.__registers__ = registers;
      return this;
    }
    return new CheckpointRow(this.binding, this.template, this.entry, this.reading, this.ordinal,
      this.bindings, this.publicChildren, this.equationChildren, this.flags,
      relation, registers, this.alternate, owner, this.__nativeTypes__, this.__nativeRank__,
      this.__projectionSource__, this.lineage);
  }

}
