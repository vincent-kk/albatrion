import type { ModelValue } from '@/schema-form/core/engine/processes/calculate/structures/contract/types/modelData';

import type { ContributionInput } from '../../contract/types/graphInput';
import type { Graph } from '../../graph/types/graph';
import type { SelectionPlan } from '../../graph/types/selection';
import type { Portion } from './portion';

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
  readonly instanceMap: number[][];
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
  /** Listeners of each occurrence, called by the commit when its published value changes. Kind: instance structure. */
  readonly listeners: ((() => void)[] | undefined)[];
  /** Array membership: the item instances' root occurrences in position order. Kind: instance structure. */
  readonly items: (number[] | undefined)[];
  /**
   * Item count of each array occurrence with an item template, the length of its `items`. The only definition of the
   * array's extent; journaled. Kind: instance structure.
   */
  readonly members: number[];
  /**
   * Operation in which an array occurrence's membership last changed: its item list was assigned (`notifyItems`, which
   * every statement that assigns an item list calls, and `instantiate`) or its member count set (`setMembers`). A
   * reading keeps its previous child list while this is not the current operation. Not journaled: after a rollback it
   * can only name an operation whose membership ended as it began, which costs one rebuild. Kind: stamp.
   */
  readonly itemsAt: number[];
  /** Readers of an occurrence in item instances of an enclosed template, registered per instance. Kind: instance structure. */
  readonly extReaders: (Set<number> | undefined)[];
  /**
   * Rule P1a, `watch`: per array occurrence, position k ↦ the position cells whose address reads position k of this
   * array instance, flat as [cell, level, cell, level, …]; undefined when none. Journaled. Kind: instance structure.
   */
  readonly watch: (Map<number, number[]> | undefined)[];
  /** Rule P1a, `chain`: per position cell, (I_2..I_m, q) of its last resolution, -1 where it did not resolve. Journaled. Kind: instance structure. */
  readonly chain: (readonly number[] | undefined)[];
  /** Rule P1a, `pending`: per position cell, the lowest level whose membership changed since the last flush (0 at creation), Infinity when none. Kind: operation scratch. */
  readonly rebindLevel: number[];
  /**
   * What a rule last observed, by address slot, so the occurrences of one address share it: the facts a formula read,
   * led by the selected expression where a selection picks it. For a flag or a gate, which are their own slot, the
   * facts of its last evaluation. Undefined before the first observation and once the field leaves. Kind: rule state.
   */
  readonly key: (unknown[] | undefined)[];
  /** The handler a field last ran for and the published value it saw, by address slot; undefined as for `key`. Kind: rule state. */
  readonly injectKey: (
    | readonly [contribution: ContributionInput, value: unknown]
    | undefined
  )[];
  /** Operation in which the value at an address slot became protected, because its field appeared with it; -1 when none. Kind: stamp. */
  readonly heldAt: number[];
  /** Operation of a field's first liveness flip since the baseline, so `flipped` lists it once. Kind: stamp. */
  readonly baseFlipAt: number[];
  /**
   * Original data of each item root: the value that created it, undefined for a whole write; after a first operation
   * that is not a load, the load data's portion at its position (`alignLoadedOriginals`). Kind: rule state.
   */
  readonly original: ModelValue[];
  /** Operation in which a slot's stored source was last set (the commit publishes `source` and the difference of readings by path). Kind: stamp. */
  readonly sourceAt: number[];
  /** Generation of each occurrence; grows when its range is reused. Kind: instance structure. */
  readonly gen: number[];
  /** Position of an item root in its array. Kind: instance structure. */
  readonly pos: number[];
  /** Per address slot, the stored source and the declared keys against which its extras were read. Kind: de-duplication mark. */
  readonly extrasSrc: (
    | readonly [source: unknown, declared: ReadonlyMap<string, unknown>]
    | undefined
  )[];
  /**
   * Originals below an address slot that no field of the row's template reads: an undeclared field of an object, or
   * everything below a value whose place has another type. A row that moves between the places of a tuple and the items
   * after them brings them along, and shows them where a template declares them again. Journaled. Kind: rule state.
   */
  readonly unplaced: (Portion | undefined)[];
  /**
   * Whether the source stored at the slot of a row belongs to the array and to no field: no applied declaration offered
   * the position when the value came. Such a value shows as it was written, as an undeclared key of an object does, and
   * ends when a field appears there. Journaled. Kind: rule state.
   */
  readonly ownRows: (true | undefined)[];
  /** Undeclared keys ([key, copy] pairs, or null) of the stored object of each address slot. Kind: rule state. */
  readonly extrasList: ([string, unknown][] | null)[];
  /**
   * The engine's own copy of a live container's output (`buildOutput` on the state of the last commit that refreshed it),
   * patched from the children that changed (`refreshTwin`); null when the container keeps none. Never published, never
   * handed to an expression, a listener or the contract: `solved` receives a copy (`copyTwin`). Null wherever an
   * occurrence is allocated or reused (`instantiate`); a twin left on an occurrence that is not live is never read (a
   * container that turns live is rebuilt in full). Kind: rule state (`outputTwins.test.ts` compares it with `buildOutput`).
   */
  readonly twin: (Record<string, unknown> | unknown[] | null)[];
  /** Operation in which some entry of an occurrence was last journaled. Kind: stamp. */
  readonly savedAt: number[];
  /** Container revision in which the objects around the fields of an occurrence last held a source each. Kind: stamp. */
  readonly containersAt: number[];
  /** The columns whose entry that operation journaled, as bits of `JOURNALED_COLUMNS`. Kind: stamp. */
  readonly savedColumns: number[];
}

/** Every column of `OccurrenceTable`, in declaration order; the occurrence-table test checks their lengths. */
export const OCCURRENCE_COLUMNS = [
  'template',
  'local',
  'instanceMap',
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
  'listeners',
  'items',
  'members',
  'itemsAt',
  'extReaders',
  'watch',
  'chain',
  'rebindLevel',
  'key',
  'injectKey',
  'heldAt',
  'baseFlipAt',
  'original',
  'sourceAt',
  'gen',
  'pos',
  'extrasSrc',
  'unplaced',
  'ownRows',
  'extrasList',
  'twin',
  'savedAt',
  'containersAt',
  'savedColumns',
] as const satisfies readonly (keyof OccurrenceTable)[];
