import type {
  EdgeInput,
  GateInput,
} from '../../../structures/contract/types/graphInput';
import type { Standing } from '../../../../../foundations/utils/ranks/standing';
import type {
  PlacedStanding,
  RootOrder,
  RootStanding,
} from '../../../structures/graph/types/relation';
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

/** A declaration that a place brings to the root of a template. What it refers to and its pieces are the template's own. */
export interface RootSite {
  /** Tells it from the others at the root, at every place that uses the template. */
  readonly address: string;
  /** Where it stands in the ranks of the template that is opened for this place. */
  readonly own: Standing;
  /** Where it stands in the enclosing template. */
  readonly standing: RootStanding;
  /** Where it stands where the enclosing template was compiled. */
  readonly placed: PlacedStanding;
  /** Whether the field asks if it is the only shape: a branch that nothing chooses gives settings only then. */
  readonly isCounted: boolean;
}

/** A condition behind a question: one of the enclosing unit, or another question of the template. */
export type PlaceCondition =
  | GateInput
  | {
      /** The index of the question. It is an earlier one. */
      readonly question: number;
      /** Whether the `active`s of fields alone can answer it with yes (`isDecidedByFields`). */
      readonly isOfField: boolean;
    };

/** What a template asks the place that uses it, in the terms of the enclosing unit. */
export interface PlaceQuestion {
  /** The answer is yes while every condition of one list holds. None with `standing`. */
  readonly conditionLists: readonly (readonly PlaceCondition[])[];
  /** Whether the answer is yes whenever the field that uses the template shows. */
  readonly isImplied?: boolean;
  /** Present on the question where a declaration stands. */
  readonly standing?: StandingQuestion;
}

/** Where a declaration stands among those whose order conditions can change. */
export interface StandingQuestion {
  /** Where it stands in the enclosing template. */
  readonly standing: RootStanding;
  /** The declarations of the enclosing template that it and the ones it is compared with extend. */
  readonly roots: readonly number[];
}

/** How the declarations of a unit stand that what lies below extends: those at its root, then those that several ways bring. */
export interface UnitOrder extends RootOrder {
  /** Whether a declaration stands the same to every other fixed one at all places that share the template. */
  readonly isFixed: readonly boolean[];
  /** Whether what lies below asks if more than one way to it is open (`RootSite.isCounted`). */
  readonly isCounted: readonly boolean[];
}

/** The order of the root declarations of a template, with what it asks its place for it. */
export interface TemplateOrder extends UnitOrder {
  /** The question where a declaration stands, for each one of a group whose order can change. */
  readonly questions: ReadonlyMap<number, number>;
}

/** One place that uses a template. */
export interface TemplatePlace
  extends Pick<TemplateRequest, 'id' | 'position' | 'candidates'> {
  readonly template: CompileUnit;
  /** What the place answers, by question of the template. */
  readonly questions: readonly PlaceQuestion[];
  /** The root declarations of the template as this place brings them. */
  readonly sites: readonly RootSite[];
}
