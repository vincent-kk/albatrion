import type {
  ContributionInput,
  EdgeInput,
  GateInput,
} from '../../../structures/contract/types/graphInput';
import type {
  OrderPair,
  OrderedWay,
} from '../../../structures/graph/types/graphAdmission';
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
  /** The root declaration of the enclosing template it comes from; -1 where no place decides the order of those. */
  readonly root: number;
  /** Its position among all ways, by rank. */
  readonly position: number;
  /** Present on a declaration that only refers to the one of the next way and says nothing itself. */
  readonly isBare?: true;
}

/** A declaration at the root of a template, however many ways lead there. */
export interface RootSite {
  /** Tells it from the other declarations at the root, at every place that uses the template. */
  readonly address: string;
  /** Its ways by rank. The last one gives the template the declaration's rank where the template is compiled. */
  readonly ways: readonly RootWay[];
}

/** What a template asks the place that uses it, in the terms of the enclosing unit. */
export interface PlaceQuestion {
  /** The answer is yes while every condition of one list holds. With `order`, the conditions of each way instead. */
  readonly conditionLists: readonly (readonly GateInput[])[];
  /** Present on the question whether the first of two declarations comes last: the ways of both, one per list. */
  readonly order?: readonly OrderedWay[];
}

/** Two root declarations of a template whose order the place decides. */
export interface OrderQuestion {
  /** Index of the first one. */
  readonly left: number;
  /** Index of the second one. */
  readonly right: number;
  /** The question whether the first one comes last. */
  readonly question: number;
}

/** What the enclosing unit decides about the ways of the root declarations: the last one that applies counts. */
export interface ChosenWays {
  /** The bound conditions of every way, by declaration and way; empty where it has only one. */
  readonly conditions: readonly (readonly (readonly GateCoordinate[])[])[];
  /** The order of the ways where the place of the enclosing unit decides it. */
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
