import type { Aside } from './aside';
import type { Graph } from './graph';
import type { Instrument } from './instrument';

/**
 * One mounted form: state columns by occurrence id. The form is one instance of its graph at ids 0..count-1; each
 * array item is an instance of the array's item template, allocated after them.
 */
export interface Form {
  /** The form's graph: the template of instance 0. Kind: instance structure. */
  readonly graph: Graph;
  /** Check counters a differential script reads; undefined in normal use, so no counter is on the path. Kind: instance structure. */
  readonly instrument: Instrument | undefined;
  /** Template graph of each occurrence. Kind: instance structure. */
  readonly tmpl: Graph[];
  /** Local index of each occurrence in its template. Kind: instance structure. */
  readonly local: number[];
  /** Instance map of each occurrence: local index to occurrence id, externals after the template's own count. Kind: instance structure. */
  readonly inst: number[][];
  /** Propagation rank of each occurrence, from its template. Kind: instance structure. */
  readonly rank: number[];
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
  /** Operation in which the field appeared, and in which its default opportunity was used. Kind: stamp. */
  readonly appearedAt: number[];
  /** Operation in which a field's default opportunity was used. Kind: rule state. */
  readonly markedAt: number[];
  /** The caller's view object of each occurrence, made on first access; cleared when a range is reused and dropped with the occurrences a rollback removes. Kind: instance structure. */
  readonly nodes: (object | undefined)[];
  /** Listeners of each occurrence, called by the commit when its published value changes. Kind: instance structure. */
  readonly listeners: ((() => void)[] | undefined)[];
  /** Array membership: the item instances' root occurrences in position order. Kind: instance structure. */
  readonly items: (number[] | undefined)[];
  /** Readers of an occurrence in item instances of an enclosed template, registered per instance. Kind: instance structure. */
  readonly extReaders: (Set<number> | undefined)[];
  /** Comparison key K(p) of a loop member: its input tuple at the last successful Solve (MODEL line 202). Kind: rule state. */
  readonly key: (unknown[] | undefined)[];
  /** Revision a loop (by its first member) ran in. Kind: stamp. */
  readonly loopRunAt: number[];
  /** Stamp (MODEL 208, 220): the revision in which an occurrence's result was last verified for its reads: found not stale, or evaluated with a normal return that stored its key. Journaled with the key. Kind: stamp. */
  readonly verifiedAt: number[];
  /** The propagation work list carried between operations (MODEL 228): candidates reached without a verification; an entry is pending while it is attached and reached later than it was verified, and every settlement starts from it. Kind: rule state. */
  readonly pending: number[];
  /** The budget error of the last operation: the exhausted loop's member paths, else null. Kind: rule state. */
  error: string[] | null;
  /** Operation in which a field's liveness first flipped. Kind: stamp. */
  readonly flipOp: number[];
  /** MODEL 345, 98: x0 is the state at the entry of operation `baselineOp`, the operation after the last one whose checkpoint was a solution (a failed first Solve keeps it). Kind: rule state. */
  baselineOp: number;
  /** Operation of a field's first liveness flip since the baseline (its `wasLive` is then x0's liveness). Kind: stamp. */
  readonly baseFlipAt: number[];
  /** Liveness of a field in x0, kept at its first flip since the baseline. Kind: de-duplication mark. */
  readonly wasLive: boolean[];
  /** Operation in which a field was live at the end of a Solve (membership of L). Kind: stamp. */
  readonly inLAt: number[];
  /** Fields whose liveness flipped in this operation. Kind: operation scratch. */
  readonly flipped: number[];
  /** Fields that flipped since the end of the last Solve. Kind: operation scratch. */
  readonly solveFlips: number[];
  /** Journal length after the caller's install. Kind: operation scratch. */
  installMark: number;
  /** The load data (MODEL lines 92, 411). Kind: rule state. */
  loadData: unknown;
  /** Original data of each item root: the value that created it, undefined for a whole write. Kind: rule state. */
  readonly original: unknown[];
  /** The current operation runs with automatic writes off. Kind: operation scratch. */
  manual: boolean;
  /** Batch nesting depth. Kind: operation scratch. */
  batchDepth: number;
  /** Published value at the batch start of each node notified in a batch. Kind: operation scratch. */
  readonly batchBefore: Map<number, unknown>;
  /** Every change an operation makes to persistent state as [array, index, earlier value] (or [UNDO, function, 0]), replayed backwards when a loop exhausts so that the operation changes nothing. Kind: operation scratch. */
  readonly journal: unknown[];
  /** The injection baseline x_seen of each rule field (MODEL line 266, operation working memory, line 98): its reading and attachment in the solved state the last layer saw; at an operation's start, x0. Kind: rule state. */
  readonly seenValue: unknown[];
  /** Attachment of each rule field in the state the last injection layer saw. Kind: rule state. */
  readonly seenLive: boolean[];
  /** Rule fields whose reading or attachment changed since the last layer, deduped by layer. Kind: operation scratch. */
  readonly ruleTouched: number[];
  /** Layer in which a rule field was last listed as touched. Kind: de-duplication mark. */
  readonly touchedAt: number[];
  /** Injection layer counter of the current operation. Kind: operation scratch. */
  layer: number;
  /** MODEL line 287: firings of each rule in this settlement, with the operation they count in. Kind: rule state. */
  readonly firedCount: number[];
  /** Operation in which a rule's firings were counted. Kind: rule state. */
  readonly firedOp: number[];
  /** Load protection (MODEL lines 387, 393): slots with an accepted initial value. Kind: rule state. */
  readonly protectedSlots: Set<number>;
  /** Revision counter: one per Solve step. Kind: stamp. */
  revision: number;
  /** Operation counter (an operation spans several revisions when defaults fill). Kind: stamp. */
  operation: number;
  /** Load scope (MODEL line 391): a derived field with a supplied initial value holds it. Kind: operation scratch. */
  loading: boolean;
  /** A derived field whose supplied initial value it holds during the load. Kind: rule state. */
  readonly initialHeld: boolean[];
  /** The queue: occurrences ordered by rank. Kind: operation scratch. */
  readonly heap: number[];
  /** Occurrences listed for the commit's rebuild and notification. Kind: operation scratch. */
  readonly changed: number[];
  /** Rebuilt container -> its direct children that changed or were rebuilt in this commit. Kind: operation scratch. */
  readonly commitKids: Map<number, number[]>;
  /** Fields that appeared in the current operation. Kind: operation scratch. */
  readonly appeared: number[];
  /** The address slots the current operation's write supplied (cleared per operation). Kind: operation scratch. */
  readonly supplied: Set<number>;
  /** The queue's buckets of equal rank. Kind: operation scratch. */
  readonly buckets: number[][];
  /** Operation in which a slot's stored source was last set (MODEL 126, 434: the edge publishes `source` and the pathwise difference of readings). Kind: stamp. */
  readonly sourceAt: number[];
  /** The slots whose stored source the current operation set, in order of first touch (cleared by the caller before each operation). Kind: operation scratch. */
  readonly sourceTouched: number[];
  /** The stored source of each touched slot at its first touch, parallel to `sourceTouched`. Kind: operation scratch. */
  readonly sourceBefore: unknown[];
  /** Occurrences the last commit published (values and flags). Kind: operation scratch. */
  lastNotify: readonly number[];
  /** Free occurrence ranges by template, reused by later instances. Kind: instance structure. */
  readonly freeRanges: Map<Graph, number[]>;
  /** Instances retired by the current operation, freed at its commit. Kind: operation scratch. */
  readonly retiredNow: [Graph, number][];
  /** Generation of each occurrence; grows when its range is reused. Kind: instance structure. */
  readonly gen: number[];
  /** Position of an item root in its array. Kind: instance structure. */
  readonly pos: number[];
  /** Per address slot, the stored object the extras were read from. Kind: de-duplication mark. */
  readonly extrasSrc: unknown[];
  /** The published copy of each stored container element of an array with no item template, by the stored element (never mutated in place), so an unchanged element keeps its published object across builds. Kind: de-duplication mark. */
  readonly bareCopies: WeakMap<object, unknown>;
  /** Undeclared keys ([key, copy] pairs, or null) of the stored object of each address slot. Kind: rule state. */
  readonly extrasList: ([string, unknown][] | null)[];
  /** MODEL 84: kept subtrees set aside by an admission of another node type in this operation: the address, the entering occurrence, the node type that held the address at entry, and [slot, source, holder] triples as they were before the admission (the address's own first). Kind: operation scratch. */
  readonly asides: Aside[];
  /** Operation in which a slot's holder first changed. Kind: stamp. */
  readonly holderOp: number[];
  /** Holder of an address slot at the entry of the operation that changed it. Kind: operation scratch. */
  readonly holderEntry: number[];
  /** MODEL 345: the selected checkpoint is the diagnostic readings of a failed first Solve. Kind: operation scratch. */
  diagnostic: boolean;
  /** MODEL 65: set when the last write's input held a container that is its own ancestor and was refused. Kind: operation scratch. */
  refusedInput: boolean;
  /** MODEL 86: the refusal code of the last array verb (ARRAY_METHOD_ON_NON_ARRAY), else null. Kind: operation scratch. */
  verbRefusal: string | null;
}
