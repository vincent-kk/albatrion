import type { PropertyDeclaration } from './node';
import type { BlueprintSchema } from './schema';

/** Immutable merge result: renderer hints plus the signal settlement reads. */
export interface EffectiveSchema {
  /** Frozen hints for this active set; false when a contributing schema forbids every value. */
  readonly schema: BlueprintSchema;
  /** True when the active gated types share nothing with the static accepted set. */
  readonly hasTypeConflict: boolean;
  /** Root-local identity of the declaration that first emptied the runtime type intersection. */
  readonly typeConflictDeclaration?: number;
}

/** The merged schema of one field's selected declarations and the facts that state solved kinds in it. */
export interface SelectedSchema {
  /** The merge of the selected facets. */
  readonly merged: EffectiveSchema;
  /** Whether a selected facet authors `null` inside an array `type`. */
  readonly hasInlineNull: boolean;
  /** Whether an author wrote `null` for the field; without that no `nullable` key is published. */
  readonly hasAuthoredNull: boolean;
  /** The first selected facet that states kinds, whose row is the field's behavior row; absent when the kinds are the template's. */
  readonly typed?: PropertyDeclaration;
}
