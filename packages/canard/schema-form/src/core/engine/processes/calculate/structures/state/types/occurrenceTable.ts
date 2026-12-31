import type { ModelValue } from '@/schema-form/core/engine/processes/calculate/structures/contract/types/modelData';

import type { Graph } from '../../graph/types/graph';
import type { SelectionPlan } from '../../graph/types/selection';
import type { PlaceAnswer } from '../../graph/types/graphAdmission';
import type { BudgetDeclaration } from './budgetParticipant';
import type { Twin } from './formerOutput';
import type { Portion } from './portion';

/** The place an instance stands at. */
export interface InstancePlace {
  /** The instance that holds the list or the recursive property; the conditions are in its coordinates. */
  readonly enclosingInstance: InstanceMap;
  /** What it answers, by question. */
  readonly answers: readonly PlaceAnswer[];
  /** The question whose answer each local occurrence holds (`GraphAdmission.answers`). */
  readonly questions: ReadonlyMap<number, number>;
}

/** A template's coordinates, including the decisions supplied by its enclosing shell. */
export type InstanceMap = number[] & {
  /** The occurrence that decides each answer of the place, by the local occurrence that holds it. */
  forwardedAnswers?: Map<number, number>;
  /** What the place of the template answers, for a reading in which its conditions differ from those in effect. */
  place?: InstancePlace;
};

/**
 * The occurrence table: the columns parallel to `kind`, one entry per occurrence id. `instantiate` gives every column
 * its entry at each new occurrence; `rollback` truncates every column to the occurrence count it restores.
 */
export interface OccurrenceTable {
  /** Template graph of each occurrence. Kind: instance structure. */
  readonly template: Graph[];
  /** Local index of each occurrence in its template. Kind: instance structure. */
  readonly local: number[];
  /** Instance map of each occurrence: local index to occurrence id, externals after the template's own count. Kind: instance structure. */
  readonly instanceMap: InstanceMap[];
  /**
   * Template of the fields below each occurrence. It is `template`, except at a recursive property that opened: what the
   * address decides stays with the template that holds the property, and its fields come from a template of their own. The
   * first occurrence of an instance names the template of the instance here. Journaled, as the next two. Kind: instance
   * structure.
   */
  readonly contentTemplate: Graph[];
  /** Coordinate of each occurrence in `contentTemplate`; 0 at a recursive property that opened. Kind: instance structure. */
  readonly contentLocal: number[];
  /** Instance map of the fields below, by the coordinates of `contentTemplate`. Kind: instance structure. */
  readonly contentMap: InstanceMap[];
  /** Propagation rank of each occurrence, from its template. Kind: instance structure. */
  readonly rank: number[];
  /** Mounted coordinates holding a compiled selection plan. */
  readonly selectionAt: (SelectionPlan | undefined)[];
  /** Placement for each mounted child. */
  readonly placeChild: NonNullable<Graph['placeChild']>;
  /** Source installation for each mounted coordinate. */
  readonly installValue: NonNullable<Graph['installValue']>;
  /** Source acceptance for each mounted coordinate. */
  readonly readAccepted: NonNullable<Graph['readAccepted']>;
  /** Fixed accepted-kind mask for every mounted coordinate. */
  readonly acceptAt: number[];
  /** Fixed formula at each mounted coordinate, if any. */
  readonly formulaAt: Graph['formula'];
  /** Parent occurrence (-1 for the root; an item root's parent is its array). Kind: instance structure. */
  readonly parent: number[];
  /** Nesting depth of each occurrence across instances. Kind: instance structure. */
  readonly depth: number[];
  /** Occurrence kind (OBJECT, LEAF, ARRAY, FLAG, CONTEXT, GATE, VIRTUAL). Kind: instance structure. */
  readonly kind: number[];
  /** Source slot of each occurrence (one per address). Kind: instance structure. */
  readonly slot: number[];
  /** Stored source by slot, as written (a derived field: its held value). Kind: rule state. */
  readonly stored: unknown[];
  /** Read view of the solved state: a field's output, ⊥ (undefined) when it is not live; a flag's boolean. Kind: rule state. */
  readonly solved: unknown[];
  /** What a node publishes: replaced at commit only when the solved value changed structurally. Kind: rule state. */
  readonly published: unknown[];
  /** Liveness of each occurrence in the working state. Kind: rule state. */
  readonly live: boolean[];
  /** Revision in which a condition or a selection, or observation in which a formula, was last queued. Kind: de-duplication mark. */
  readonly queuedAt: number[];
  /** Revision in which a container's output was last built. Kind: stamp. */
  readonly builtAt: number[];
  /** Operation in which an occurrence was last listed for the commit. Kind: stamp. */
  readonly listedAt: number[];
  /**
   * Operation in which a default filled the field; -1 from creation. Kind: rule state.
   */
  readonly markedAt: number[];
  /** Array membership: the item instances' root occurrences in position order. Kind: instance structure. */
  readonly items: (number[] | undefined)[];
  /**
   * Item count of each array occurrence with an item template. The only definition of the array's extent; journaled. It is
   * the length of `items` once an input has settled; until then a list can have more rows than its value
   * (`SettlementWork.overlongLists`). Kind: instance structure.
   */
  readonly members: number[];
  /**
   * Operation in which the children of an occurrence last changed as a whole: the item list of an array was assigned
   * (`notifyItems`, which every statement that assigns an item list calls, and `instantiate`), its member count set
   * (`setMembers`), or the occurrence took over a node from a place of another kind (`passLifetimeOn`). A reading keeps
   * its previous child list while this is not the current operation. Not journaled: after a rollback it
   * can only name an operation whose membership ended as it began, which costs one rebuild. Kind: stamp.
   */
  readonly itemsAt: number[];
  /**
   * Rules that read an occurrence from item instances of an enclosed template, registered per instance. Kind: instance
   * structure.
   */
  readonly extReaders: (Set<number> | undefined)[];
  /**
   * Per address slot, the position cells whose value the address can change (`flushRebinds`); undefined when none. A cell
   * compares what it read itself, so it is told of a changed address even where a rule waits for a changed value.
   * `compareAddress`, which every change of an address passes, tells it, and `enqueueReaders` does not. Kind: instance structure.
   */
  readonly cellReaders: (Set<number> | undefined)[];
  /**
   * Per address slot, position k ↦ the position cells whose address reads position k of the array instance
   * there, and -1 ↦ those that pass an address of several types (`SHOWN_TYPE`); undefined when none. Journaled. Kind:
   * instance structure.
   */
  readonly watch: (Map<number, number[]> | undefined)[];
  /** Per position cell, the places its address passed when it was last bound, from the list to the last one that existed. Journaled. Kind: instance structure. */
  readonly chain: (readonly number[] | undefined)[];
  /**
   * What a rule last observed, by address slot, so the occurrences of one address share it: the facts of a formula, led by
   * what their values belong to (`FACT_VALUES`), so that they move with the field and tell there what is still the same. For
   * a flag or a gate, which are their own slot, the facts of its last evaluation. Undefined before the first
   * observation and once the field leaves. Kind: rule state.
   */
  readonly key: (unknown[] | undefined)[];
  /** The handler a field last ran for and the published value it saw, by address slot; undefined as for `key`. Kind: rule state. */
  readonly injectKey: (
    | readonly [declaration: BudgetDeclaration, value: unknown]
    | undefined
  )[];
  /** Operation in which the value at an address slot became protected, because its field appeared with it; -1 when none. Kind: stamp. */
  readonly heldAt: number[];
  /** Operation of a field's first liveness flip since the baseline, so `flippedOccurrences` lists it once. Kind: stamp. */
  readonly baseFlipAt: number[];
  /**
   * Original data of each item root: the value that created it, undefined for a whole write; after a first operation
   * that is not a load, the load data's portion at its position (`alignLoadedOriginals`). Kind: rule state.
   */
  readonly original: ModelValue[];
  /** Operation in which a slot's stored source was last set (the commit publishes `source` and the difference of readings by path). Kind: stamp. */
  readonly sourceAt: number[];
  /** Generation of each occurrence; grows when its range is reused. Kind: instance structure. */
  readonly generation: number[];
  /**
   * Position of an item in its array, held at the address slot of the item; the fields of its other types hold -1, and so
   * does every named field. It tells what an occurrence is below its parent, whatever kind the parent has by then: an
   * address that takes both an object and a list has one occurrence, whose kind follows its value. Kind: instance structure.
   */
  readonly pos: number[];
  /** Per address slot, the stored source and the declared keys against which its extras were read. Kind: de-duplication mark. */
  readonly extrasSrc: (
    | readonly [source: unknown, declared: ReadonlyMap<string, unknown>]
    | undefined
  )[];
  /**
   * Originals below an address slot that no field of the row's template reads: an undeclared field of an object, or
   * everything below a value whose place has another type or no declaration. A row that moves between the places of a
   * tuple and the items after them brings them along, and shows them where a template declares them again. Journaled.
   * Kind: rule state.
   */
  readonly unplaced: (Portion | undefined)[];
  /**
   * The value an array has itself at the slot of a row, beside what a field keeps there (`stored`); undefined when it has
   * none. No applied declaration offered the position when the value came. It shows as it was written while no field
   * does, as an undeclared key of an object, and ends when a field appears there. Journaled. Kind: rule state.
   */
  readonly ownRows: unknown[];
  /** Undeclared keys ([key, copy] pairs, or null) of the stored object of each address slot. Kind: rule state. */
  readonly extrasList: ([string, unknown][] | null)[];
  /**
   * The engine's own copy of what a live container published last, patched by the commit from the children that changed
   * (`repairOutput`); null when the container keeps none. Never handed out: `published` receives a copy (`exposeOutput`).
   * Null wherever an occurrence is allocated or reused (`instantiate`), once a container has left, and after an input that is
   * undone while it commits. Kind: rule state (`outputTwins.test.ts` compares it with `buildOutput`).
   */
  readonly twin: (Twin | null)[];
  /**
   * How many rows a list that leaves its empty end out published last, beside its `twin`; undefined for any other field, and
   * where nobody counted since the twin was given up. Counting passes every empty row (`readFormerEnd`). Kind: rule state.
   */
  readonly twinEnd: (number | undefined)[];
  /**
   * The same for the output rules and handlers read (`solved`), patched by the waves. Null for a container nothing reads,
   * whose `solved` is what it published, and after an input that is undone.
   */
  readonly solvedTwin: (Twin | null)[];
  /** Operation in which some entry of an occurrence was last journaled. Kind: stamp. */
  readonly savedAt: number[];
  /** The columns whose entry the operation of `savedAt` journaled, as bits of `JOURNALED_COLUMNS`. Kind: stamp. */
  readonly savedColumns: number[];
  /**
   * Container revision in which the objects around the fields of an occurrence last held a source each. Kind: stamp. While it is the
   * current one the parents are not asked again, which saves 126 calls for 64 formulas side by side, and 510 for 256.
   */
  readonly containersAt: number[];
}

/** Every column of `OccurrenceTable`, in declaration order; the occurrence-table test checks their lengths. */
export const OCCURRENCE_COLUMNS = [
  'template',
  'local',
  'instanceMap',
  'contentTemplate',
  'contentLocal',
  'contentMap',
  'rank',
  'selectionAt',
  'placeChild',
  'installValue',
  'readAccepted',
  'acceptAt',
  'formulaAt',
  'parent',
  'depth',
  'kind',
  'slot',
  'stored',
  'solved',
  'published',
  'live',
  'queuedAt',
  'builtAt',
  'listedAt',
  'markedAt',
  'items',
  'members',
  'itemsAt',
  'extReaders',
  'cellReaders',
  'watch',
  'chain',
  'key',
  'injectKey',
  'heldAt',
  'baseFlipAt',
  'original',
  'sourceAt',
  'generation',
  'pos',
  'extrasSrc',
  'unplaced',
  'ownRows',
  'extrasList',
  'twin',
  'twinEnd',
  'solvedTwin',
  'savedAt',
  'savedColumns',
  'containersAt',
] as const satisfies readonly (keyof OccurrenceTable)[];
