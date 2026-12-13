import type { ModelValue } from '@/schema-form/core/engine/settle/types/modelData';
import type { SelectionPlan } from './selection';
import type { Graph } from './graph';

/**
 * The occurrence table: the columns parallel to `kind`, one entry per occurrence id. `instantiate` gives every column
 * its entry at each new occurrence, except `holderEntry`, which `setHolder` writes at an address slot's first holder
 * change in an operation; `rollback` truncates every column to the occurrence count it restores.
 */
export interface OccurrenceTable {
  /** Template graph of each occurrence. Kind: instance structure. */
  readonly tmpl: Graph[];
  /** Local index of each occurrence in its template. Kind: instance structure. */
  readonly local: number[];
  /** Instance map of each occurrence: local index to occurrence id, externals after the template's own count. Kind: instance structure. */
  readonly inst: number[][];
  /** Propagation rank of each occurrence, from its template. Kind: instance structure. */
  readonly rank: number[];
  /** Mounted coordinates holding a compiled selection plan. */
  readonly selectionAt: (SelectionPlan | undefined)[];
  /** Placement for each mounted child. */
  readonly placeChild: NonNullable<Graph['placeChild']>;
  /** Path reading for each mounted coordinate. */
  readonly readView: NonNullable<Graph['readView']>;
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
  /** Source slot of each occurrence (MODEL line 84: one per address). Kind: instance structure. */
  readonly slot: number[];
  /** Node type of the instance that last held each address slot, -1 when none (MODEL lines 84 and 93). Kind: rule state. */
  readonly holder: number[];
  /** Stored source by slot, as written (a derived field: its held value). Kind: rule state. */
  readonly stored: unknown[];
  /** Read view of the solved state: a field's output, ⊥ (undefined) when it is not live; a flag's boolean. Kind: rule state. */
  readonly solved: unknown[];
  /** What a node publishes: replaced at commit only when the solved value changed structurally. Kind: rule state. */
  readonly published: unknown[];
  /** Liveness of each occurrence in the working state. Kind: rule state. */
  readonly live: boolean[];
  /** Revision in which an occurrence's read value last changed. Kind: stamp. */
  readonly changedAt: number[];
  /** Revision in which an occurrence was last put on the queue. Kind: de-duplication mark. */
  readonly queuedAt: number[];
  /** Revision in which a container's output was last built. Kind: stamp. */
  readonly builtAt: number[];
  /** Operation in which an occurrence was last listed for the commit. Kind: stamp. */
  readonly listedAt: number[];
  /** Revision that made the derived occurrence stale (whole write at an ancestor, or appearance). Kind: stamp. */
  readonly forcedAt: number[];
  /**
   * Operation in which the field last appeared (MODEL 245: absent at operation entry, the load scope's baseline empty):
   * it turned live without being live at entry (`admitLive`), it is live and was not in the baseline x0
   * (`appearAgainstBaseline`), or it is live in the scope of a subtree reset (`resetSubtree`); -1 from creation. Kind: stamp.
   */
  readonly appearedAt: number[];
  /**
   * Operation in which the default fill took the field, using its default opportunity (`fillWaitingDefaults`; marked
   * also when automatic writes are off and no default is written); -1 from creation. Kind: rule state.
   */
  readonly markedAt: number[];
  /** The caller's view object of each occurrence, made on first access; cleared when a range is reused and dropped with the occurrences a rollback removes. Kind: instance structure. */
  readonly nodes: (object | undefined)[];
  /** Listeners of each occurrence, called by the commit when its published value changes. Kind: instance structure. */
  readonly listeners: ((() => void)[] | undefined)[];
  /** Array membership: the item instances' root occurrences in position order. Kind: instance structure. */
  readonly items: (number[] | undefined)[];
  /**
   * Member count of each array occurrence with an item template: its items below this position are members (entries
   * of its value); a fixed-prefix place at or beyond it is vacated, an instance with no membership (MODEL 86, 397).
   * The only definition of the array's extent; journaled. Kind: instance structure.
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
  /** Comparison key K(p) of a loop member: its input tuple at the last successful Solve (MODEL line 202). Kind: rule state. */
  readonly key: (unknown[] | undefined)[];
  /** Revision a loop (by its first member) ran in. Kind: stamp. */
  readonly loopRunAt: number[];
  /** Stamp (MODEL 208, 220): the revision in which an occurrence's result was last verified for its reads: found not stale, or evaluated with a normal return that stored its key. Journaled with the key. Kind: stamp. */
  readonly verifiedAt: number[];
  /** Operation in which a field's liveness first flipped. Kind: stamp. */
  readonly flipOp: number[];
  /** Operation of a field's first liveness flip since the baseline (its `wasLive` is then x0's liveness). Kind: stamp. */
  readonly baseFlipAt: number[];
  /** Liveness of a field in x0, kept at its first flip since the baseline. Kind: de-duplication mark. */
  readonly wasLive: boolean[];
  /** Operation in which a field was live at the end of a Solve (membership of L). Kind: stamp. */
  readonly inLAt: number[];
  /**
   * Original data of each item root: the value that created it, undefined for a whole write; after a first operation
   * that is not a load, the load data's portion at its position (`alignLoadedOriginals`). Kind: rule state.
   */
  readonly original: ModelValue[];
  /** The injection baseline x_seen of each rule field (MODEL line 266, operation working memory, line 98): its reading and attachment in the solved state the last layer saw; at an operation's start, x0. Kind: rule state. */
  readonly seenValue: unknown[];
  /** Attachment of each rule field in the state the last injection layer saw. Kind: rule state. */
  readonly seenLive: boolean[];
  /** Layer in which a rule field was last listed as touched. Kind: de-duplication mark. */
  readonly touchedAt: number[];
  /** MODEL line 287: firings of each rule in this settlement, with the operation they count in. Kind: rule state. */
  readonly firedCount: number[];
  /** Operation in which a rule's firings were counted. Kind: rule state. */
  readonly firedOp: number[];
  /** A derived field whose supplied initial value it holds during the load. Kind: rule state. */
  readonly initialHeld: boolean[];
  /** Operation in which a slot's stored source was last set (MODEL 126, 434: the edge publishes `source` and the pathwise difference of readings). Kind: stamp. */
  readonly sourceAt: number[];
  /** Generation of each occurrence; grows when its range is reused. Kind: instance structure. */
  readonly gen: number[];
  /** Position of an item root in its array. Kind: instance structure. */
  readonly pos: number[];
  /** Per address slot, the stored source and the declared keys against which its extras were read. Kind: de-duplication mark. */
  readonly extrasSrc: (readonly [source: unknown, declared: ReadonlyMap<string, unknown>] | undefined)[];
  /** Undeclared keys ([key, copy] pairs, or null) of the stored object of each address slot. Kind: rule state. */
  readonly extrasList: ([string, unknown][] | null)[];
  /** Operation in which a slot's holder first changed. Kind: stamp. */
  readonly holderOp: number[];
  /** Holder of an address slot at the entry of the operation that changed it. Kind: operation scratch. */
  readonly holderEntry: number[];
  /**
   * The engine's own copy of a live container's output (`buildOutput` on the state of the last commit that refreshed it),
   * patched from the children that changed (`refreshTwin`); null when the container keeps none. Never published, never
   * handed to an expression, a listener or the contract: `solved` receives a copy (`copyTwin`). Null wherever an
   * occurrence is allocated or reused (`instantiate`); a twin left on an occurrence that is not live is never read (a
   * container that turns live is rebuilt in full). Kind: rule state (`out(p)`, MODEL 123; `outputTwins.test.ts` compares it with `buildOutput`).
   */
  readonly twin: (Record<string, unknown> | unknown[] | null)[];
}

/** Every column of `OccurrenceTable`, in declaration order; the occurrence-table test checks their lengths. */
export const OCCURRENCE_COLUMNS = [
  'tmpl',
  'local',
  'inst',
  'rank',
  'parent',
  'depth',
  'kind',
  'slot',
  'holder',
  'stored',
  'solved',
  'published',
  'live',
  'changedAt',
  'queuedAt',
  'builtAt',
  'listedAt',
  'forcedAt',
  'appearedAt',
  'markedAt',
  'nodes',
  'listeners',
  'items',
  'members',
  'itemsAt',
  'extReaders',
  'watch',
  'chain',
  'rebindLevel',
  'key',
  'loopRunAt',
  'verifiedAt',
  'flipOp',
  'baseFlipAt',
  'wasLive',
  'inLAt',
  'original',
  'seenValue',
  'seenLive',
  'touchedAt',
  'firedCount',
  'firedOp',
  'initialHeld',
  'sourceAt',
  'gen',
  'pos',
  'extrasSrc',
  'extrasList',
  'holderOp',
  'holderEntry',
  'twin',
] as const satisfies readonly (keyof OccurrenceTable)[];
