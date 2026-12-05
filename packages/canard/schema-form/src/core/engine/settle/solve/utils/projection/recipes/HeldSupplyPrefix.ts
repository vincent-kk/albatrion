import { readParentPointerEnd } from '@/schema-form/helpers/jsonPointer';

import type { ProjectedField } from '../../../types/projectedField';

/** Proof of one scalar supply at a single canonical prefix. */
interface ScalarSupply {
  readonly slot: string;
  readonly declaration: string;
  readonly revision: number;
  readonly previous: ScalarSupply | undefined;
}

/** Scalar supply markers admitted by the current layout, in prefix order. */
export class HeldSupplyPrefix {
  /** Formula identity and prefix at which its scalar hold first became visible. */
  private __supply__: Map<string, ScalarSupply> | undefined;
  /** Earliest reached descendant of a projected parent, excluding its own cell. */
  private __descendants__: Map<string, number> | undefined;
  /** Current cutoff for newly opened projection readings. */
  private __revision__ = 0;

  /** Current scalar supply cutoff. */
  get revision(): number { return this.__revision__; }

  /**
   * Make a proven scalar hold visible to newly reached projection reads.
   * @param pointer - Address of the derived occurrence
   * @param slot - Typed slot of the covered source
   * @param declaration - Formula selection whose held result supplied the slot
   */
  install(pointer: string, slot: string, declaration: string): void {
    const revision = ++this.__revision__;
    const supply = this.__supply__ ??= new Map();
    supply.set(pointer, { slot, declaration, revision, previous: supply.get(pointer) });
    for (let boundary = readParentPointerEnd(pointer, pointer.length); boundary >= 0;
      boundary = readParentPointerEnd(pointer, boundary)) {
      const parent = pointer.slice(0, boundary);
      const descendants = this.__descendants__ ??= new Map();
      if (!descendants.has(parent)) descendants.set(parent, revision);
    }
  }

  /** Whether the observed leaf matches a scalar hold visible at its cutoff. */
  hasSupply(field: ProjectedField, revision: number): boolean {
    let supply = this.__supply__?.get(field.pointer);
    while (supply && supply.revision > revision) supply = supply.previous;
    return supply !== undefined && field.isLive && supply.slot === field.source.slot &&
      supply.declaration === field.derivedChoice?.schemaPath;
  }

  /** Whether a demanded branch contains a scalar hold visible at its cutoff. */
  hasDescendant(pointer: string, revision: number): boolean {
    const earliest = this.__descendants__?.get(pointer);
    return earliest !== undefined && earliest <= revision;
  }
}
