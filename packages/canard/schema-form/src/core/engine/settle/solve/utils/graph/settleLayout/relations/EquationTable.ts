import type { BoundDerived } from '../../../../types/boundDerived';
import { BoundFormula } from '../../../derived/collectDerived/BoundFormula';
import type { DerivedEquation, Equation } from '../../../../types/equation';

/** Bound gate or formula in the graph's canonical occurrence order. */
type Occurrence = Extract<Equation, { kind: 'gate' }> | BoundDerived;

/** Formula wrapper whose singleton target is needed only by a consumer of that route. */
class FormulaEquation implements DerivedEquation {
  /** This schedule member writes a formula register. */
  readonly kind = 'derived';

  /** Bind an existing formula rule to the scheduler's equation interface. */
  constructor(readonly rule: BoundDerived) {}

  /** The formula's only directly affected field. */
  get targets(): ReadonlySet<string> {
    return new Set([this.rule.pointer]);
  }
}

/** One ordered rule table shared by the schedule and its graph observations. */
export class EquationTable {
  private readonly __rules__: readonly Occurrence[];

  /** Keep bound rules without retaining their temporary formula wrappers. */
  constructor(equations: readonly Equation[]) {
    this.__rules__ = equations.map((equation) =>
      equation.kind === 'gate' ? equation : equation.rule,
    );
  }

  /** Read one ordered occurrence's canonical key and declaration. */
  rule(ordinal: number): Equation['rule'] {
    const occurrence = this.__rules__[ordinal];
    return 'kind' in occurrence ? occurrence.rule : occurrence;
  }

  /** Read a schedule member at its installed ordinal. */
  read(ordinal: number): Equation {
    const occurrence = this.__rules__[ordinal];
    return 'kind' in occurrence ? occurrence : new FormulaEquation(occurrence);
  }

  /** Reconstruct the ordinary equation records for a consumer of the full relation. */
  observe(): readonly Equation[] {
    return this.__rules__.map((occurrence) =>
      'kind' in occurrence
        ? occurrence
        : {
            kind: 'derived',
            rule: occurrence instanceof BoundFormula ? occurrence.observe() : occurrence,
            targets: new Set([occurrence.pointer]),
          },
    );
  }
}
