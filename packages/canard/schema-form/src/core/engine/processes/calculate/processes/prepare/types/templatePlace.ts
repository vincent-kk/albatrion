import type {
  ContributionInput,
  EdgeInput,
  GateInput,
} from '../../../structures/contract/types/graphInput';
import type {
  AskedOrder,
  OrderPair,
} from '../../../structures/graph/types/graphAdmission';
import type {
  RelatedPair,
  Relation,
  RootStanding,
} from '../../../structures/graph/types/relation';
import type { GateCoordinate } from '../../../structures/graph/types/selection';
import type { CompileUnit } from './compileUnit';

/** What a place uses a template for. */
export interface TemplateRequest {
  /** The recursive property or the list, in the enclosing unit. */
  readonly id: number;
  /** Position of the row, or the number of tuple positions for the repeated item; undefined for a property. */
  readonly position?: number;
  /** The edges the place offers for the root. */
  readonly candidates: readonly EdgeInput[];
  /** What else tells two templates apart. */
  readonly name: unknown;
}

/** One way a declaration reaches the root of a template: under which conditions around the template, and from where. */
export interface RootWay {
  /** Index of the candidate edge that brings it. */
  readonly candidate: number;
  /** The declaration and everything it refers to, by rank. */
  readonly contributions: readonly ContributionInput[];
  /** The conditions around the template. The declaration applies this way while all of them hold. */
  readonly conditions: readonly GateInput[];
  /** Names of the same conditions, equal for one condition on two ways (`nameCondition`). */
  readonly conditionNames: readonly string[];
  /** Where it stands in the enclosing template, among all ways. The last way that applies gives the settings. */
  readonly standing: RootStanding;
  /** The place at which it lays out its fields, among the declarations of its candidate. The first way places them. */
  readonly layoutPlace: number;
  /** Present on a declaration that only refers to the one of the next way and says nothing itself. */
  readonly isBare?: true;
  /** The address of what a bare reference refers to, among the declarations at the root (`RootSite.address`). */
  readonly target?: string;
}

/** A declaration at the root of a template, however many ways lead there. */
export interface RootSite {
  /** Tells it from the other declarations at the root, at every place that uses the template. */
  readonly address: string;
  /** Its ways by rank. */
  readonly ways: readonly RootWay[];
  /**
   * Present on the second one of two that stand for one declaration (`repeatSite`). It applies while two of the ways do and
   * has the place of the first one of them; every other declaration has that of the last one.
   */
  readonly standsFirst?: true;
}

/** What a template asks the place that uses it, in the terms of the enclosing unit. */
export interface PlaceQuestion {
  /** The answer is yes while every condition of one list holds. With `order`, the conditions of each way instead. */
  readonly conditionLists: readonly (readonly GateInput[])[];
  /** Whether the answer is yes whenever the field that uses the template shows. */
  readonly isImplied?: boolean;
  /** Present when the answer is yes only while two of the lists hold. */
  readonly needsTwo?: true;
  /** Present on the question whether the first of two declarations stands to the second one in a relation. */
  readonly order?: AskedOrder;
}

/** Two root declarations of a template that do not simply stand in their order. */
export type OrderQuestion = RelatedPair<AskedRelation>;

/** A relation two root declarations can have. */
interface AskedRelation {
  readonly relation: Relation;
  /** The question whether the two stand so. Absent on the last relation. */
  readonly question?: number;
}

/** What the enclosing unit decides about the ways of the root declarations. */
interface ChosenWays {
  /** The bound conditions of every way, by declaration and way; empty where it has only one. */
  readonly conditions: readonly (readonly (readonly GateCoordinate[])[])[];
  /** How the root declarations of the enclosing unit stand to each other. */
  readonly pairs: readonly OrderPair[];
}

/** One place that uses a template. */
export interface TemplatePlace
  extends Pick<TemplateRequest, 'id' | 'position' | 'candidates'> {
  readonly template: CompileUnit;
  /** What the place answers, by question of the template. */
  readonly questions: readonly PlaceQuestion[];
  /** The root declarations of the template as this place brings them. */
  readonly sites: readonly RootSite[];
  /** Which way each declaration has, for the rank of a handler below it. Present once the unit answered (`bindPlaceAnswers`). */
  chosenWays?: ChosenWays;
}
