import type { BoundDerived } from '../../../../types/boundDerived';
import { BoundFormula } from '../../../derived/collectDerived/BoundFormula';
import type { DerivedEquation, Equation } from '../../../../types/equation';

/** Bound gate, formula or flag in the graph's canonical occurrence order. */
type Occurrence = Exclude<Equation, { kind: 'derived' }> | BoundDerived;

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
  /** Only stable identities whose scheduling positions differ from their numeric addresses. */
  private readonly __moved__: ReadonlyMap<number, number> | undefined;
  /** Ordinals of the equations that write the decision register, by register key. */
  private readonly __decisions__: ReadonlyMap<string, number> | undefined;

  /** Keep bound rules without retaining their temporary formula wrappers. */
  constructor(equations: readonly Equation[], readerIds?: readonly number[]) {
    let decisions: Map<string, number> | undefined;
    this.__rules__ = equations.map((equation, ordinal) => {
      if (equation.kind === 'derived') return equation.rule;
      (decisions ??= new Map()).set(equation.rule.key, ordinal);
      return equation;
    });
    this.__decisions__ = decisions;
    let moved: Map<number, number> | undefined;
    if (readerIds)
      for (const [ordinal, id] of readerIds.entries())
        if (id !== ordinal) (moved ??= new Map()).set(id, ordinal);
    this.__moved__ = moved;
  }

  /** Number of bound occurrences in scheduling order. */
  get size(): number {
    return this.__rules__.length;
  }

  /**
   * Read the ordinal of a reader known to be registered by an occurrence row.
   * @param reader - Stable identity supplied by the preceding version
   */
  ordinal(reader: number): number {
    return this.__moved__?.get(reader) ?? reader;
  }

  /**
   * Match an equation that writes the decision register by its key: a gate independently of the
   * alternative supplying its host, or a flag.
   * @param key - Decision register key
   */
  decisionOrdinal(key: string): number | undefined {
    return this.__decisions__?.get(key);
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
