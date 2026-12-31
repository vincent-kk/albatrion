import type { AbsentRows, SchemaSite } from '../../contract/types/calculator';
import type {
  ContributionInput,
  EdgeInput,
} from '../../contract/types/graphInput';
import type { HandlerOrder } from '../../contract/types/handlerOrder';
import type { InjectionRule } from '../../state/types/injectionState';
import type { RecursiveRead } from './recursiveRead';
import type { KeyAddress } from './keyAddress';
import type { PlacedStanding, RootStanding } from './relation';
import type {
  GateCoordinate,
  SelectionContribution,
  SlotWalk,
} from './selection';

/** What a place tells a template it uses about one question. */
export interface PlaceAnswer {
  /** The occurrence in the enclosing graph whose decision is true exactly while the answer is yes. */
  readonly occurrence: number;
  /** The conditions behind it. The answer is yes while every condition of one list holds. None with `selectStanding`. */
  readonly conditionLists: readonly (readonly GateCoordinate[])[];
  /** Present when the place is asked where a declaration stands. The answer is that and no yes or no (`PlacedStanding`). */
  readonly selectStanding?: StandingSelector;
  /** The occurrences that `selectStanding` reads: where the declarations stand that it is compared by. */
  readonly around?: readonly number[];
}

/**
 * Tells where a declaration at the root of a template stands at a place, by what reads the standings around it. It gives one object
 * while those that its group extends stand the same to each other.
 */
export type StandingSelector = (
  read: (occurrence: number) => PlacedStanding | undefined,
) => PlacedStanding;

/**
 * Where the declarations stand that those of one group at the root of a template extend, by index (`RootStanding.root`). Only how
 * they stand to each other is told, in ranks that hold for this group alone.
 */
export type RootSurroundings = ReadonlyMap<number, PlacedStanding>;

/** Where the declarations of an address stand by the ways that are open, by position; without those that do not apply. */
export type SlotStandings = ReadonlyMap<number, PlacedStanding>;

/** Walks the open ways of an address in a reading that does not take the decisions in effect. */
export interface SlotReader {
  /** The decisions it asks. */
  readonly guards: readonly GateCoordinate[];
  /** The occurrences it reads: where the declarations around the address stand. */
  readonly around: readonly number[];
  /** Lists what stands at the address when `holds` answers the conditions and `read` tells where those around stand. */
  readonly walk: (
    holds: (guard: GateCoordinate) => boolean,
    read: (occurrence: number) => PlacedStanding | undefined,
  ) => SlotStandings;
}

/** Finds a declaration among those of its address. */
export interface WalkedStanding {
  /** The occurrence that holds where they stand. */
  readonly slot: number;
  /** Reads where this one stands; for one that does not apply, where the template was compiled. */
  readonly find: (standings: SlotStandings) => PlacedStanding;
}

/** Where the declarations at the root of a template stand in the enclosing template at one place. */
export interface PlacedHeads {
  /** By declaration, in the order of the ranks at the root (`RootStanding.root`). */
  readonly standings: readonly RootStanding[];
}

/** A declaration below the root of a template that several ways bring, with what tells where it stands. */
export interface WalkedAround {
  /** The first field occurrence of its address. */
  readonly field: number;
  /** Finds the ways of the address that are open. */
  readonly walk: SlotWalk;
  /** The contributions of its address. */
  readonly contributions: readonly Pick<
    SelectionContribution,
    'edge' | 'input' | 'guards'
  >[];
  /** Its positions among them, one for each candidate that carries it. */
  readonly nodes: readonly number[];
}

/** Tells where the declarations of a template stand, for what is ordered by rank across fields. */
export interface GraphStandings {
  /**
   * Find where a contribution of a field stands in the template.
   * @param local - The field.
   * @param edge - The edge that carries the contribution.
   * @param contribution - The contribution.
   */
  readonly find: (
    local: number,
    edge: EdgeInput,
    contribution: ContributionInput,
  ) => RootStanding;
  /** The declarations below the root that several ways bring, by index (`RootStanding.root`). */
  readonly walkedDeclarations: ReadonlyMap<number, WalkedAround>;
}

/** What admission binds for one compiled template. `injectionFacts` alone stands on the graph of the form. */
export interface GraphAdmission<T> {
  /** On-demand expansions of property shells, by their local binding. */
  propertyRegions?: Map<number, T>;
  /** Root coordinates of reads whose bindings do not follow the lexical enclosing template. */
  rootExternals?: Map<number, number>;
  /** Arguments whose supplier is bound through each actual occurrence path. */
  recursiveReads?: Map<number, RecursiveRead>;
  /** Reads that follow an answer of the place to the occurrence that decides it, by external, each with its question. */
  answerReads?: Map<number, number>;
  /** The occurrences that hold an answer of the place, each with the index of its question. */
  answers?: Map<number, number>;
  /**
   * The joined conditions, by occurrence, with those they join. A reading that does not take the decisions in effect asks what
   * is behind them.
   */
  joinedGates?: Map<number, readonly (readonly GateCoordinate[])[]>;
  /** What walks the ways of an address whose declarations others extend, by the occurrence that holds `SlotStandings`. */
  slotReaders?: Map<number, SlotReader>;
  /** Where each declaration that several ways bring is found, by the occurrence that holds its `PlacedStanding`. */
  walkedStandings?: Map<number, WalkedStanding>;
  /** The occurrences that hold no yes or no: where one declaration stands, or all those of an address. */
  standingCells?: Set<number>;
  /**
   * What this graph answers to the templates it uses: by the coordinate of the list or the recursive property, then by tuple
   * position, with the repeated item after the last one.
   */
  answersAt?: Map<number, (readonly PlaceAnswer[])[]>;
  /**
   * What each list shows of the rows that are not there yet, by the coordinate of the list: the facts where no condition can
   * change them, else the occurrence that holds them (`ABSENT_ROWS`).
   */
  absentRows?: Map<number, AbsentRows | number>;
  /**
   * A handler of this graph, or of one around a place that uses it, observes a whole object or list. It only saves the way
   * up to such a handler: 323 calls when 64 rows open whose handlers each observe one field, and 1,283 for 256.
   */
  hasHandlerAround?: true;
  /** The objects and lists that can hold null, which shows none of their children. */
  nullableContainers?: Set<number>;
  /** The address each `KEY` occurrence reads. */
  keyAddresses?: Map<number, KeyAddress>;
  /** The `KEY` occurrences below each holder, by the coordinate of its first layout and by the first name they read. */
  keysBelow?: Map<number, Map<string, number[]>>;
  /** The empty container (`OBJECT` or `ARRAY`) an item of this template starts as when it is inserted without a value. */
  emptyStart?: number;
  /** The `omitEmpty` setting stated for a coordinate; one without an entry follows its position in the data. */
  omitEmpty?: Map<number, boolean>;
  /** Coordinates whose output, when it is an array, loses the empty positions at its end. */
  omitTrailingEmpty?: Set<number>;
  /**
   * Lists that can leave out their empty end and have a handler on a row: what the end hides or shows wakes it. The end of any other
   * list is not looked at, which saves 65 calls when 64 nested lists open, and 257 for 256.
   */
  hidingLists?: Set<number>;
  /** The declarations of every field, for the handlers that read their schemas. Present in a form with a handler (`hasHandlers`). */
  injectionFacts?: ReadonlyMap<
    T,
    readonly Pick<SchemaSite, 'edge' | 'selections' | 'kinds'>[]
  >;
  /**
   * Where the declarations at the root of each template that this graph uses stand here: by the coordinate of the list or of the
   * recursive property, then by tuple position, with the repeated item after the last one.
   */
  placedHeads?: Map<number, PlacedHeads[]>;
  /** Where its declarations stand. */
  standings?: GraphStandings;
  /** Handler declarations by template-local occurrence: the one of the field, or those a selection chooses from. */
  injectionRules?: Map<number, InjectionRule[]>;
  /**
   * The order in which handlers are asked below each object that several declarations give names; the layout has another. A
   * recursive property has its order here, in the graph that holds it, and not in the region it opens.
   */
  handlerOrder?: Map<number, HandlerOrder>;
  /** Decisions that must be yes before a direct gate evaluates: gates of fields around it, and answers of the place. */
  gatePrerequisites?: Map<number, number[]>;
  /**
   * An object or list of this graph, or of one around a place that uses it, states a default, which the fields below
   * inherit. It only saves the way up to such a default: 960 calls when 64 nested rows open, and 3,840 for 256.
   */
  hasDefaultAround?: true;
}
