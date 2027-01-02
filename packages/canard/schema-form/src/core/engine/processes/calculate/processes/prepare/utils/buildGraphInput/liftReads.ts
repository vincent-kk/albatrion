import type {
  ContributionInput,
  ExpressionInput,
  ReadInput,
} from '../../../../structures/contract/types/graphInput';

/** The settings of a contribution that read other places. */
type ReadingFacets = Pick<ContributionInput, 'flags' | 'derived'>;

/**
 * State what the formula and the flags read from the field they apply to, where another field wrote them (`controls.fields`): their relative paths
 * start at the author, a number of steps above the field.
 * @param facets - The settings as their author wrote them.
 * @param climbSteps - The steps from the field to the author.
 * @returns The same settings with every relative read starting at the field.
 */
export function liftReads<Facets extends ReadingFacets>(
  facets: Facets,
  climbSteps: number,
): Facets {
  const { flags, derived } = facets;
  const liftRead = (read: ReadInput): ReadInput =>
    'climbSteps' in read
      ? Object.freeze({ ...read, climbSteps: read.climbSteps + climbSteps })
      : read;
  const lift = <Rule>(rule: Rule): Rule | ExpressionInput =>
    isExpression(rule)
      ? Object.freeze({ ...rule, reads: Object.freeze(rule.reads.map(liftRead)) })
      : rule;
  return {
    ...facets,
    ...(flags && {
      flags: {
        visible: lift(flags.visible),
        readOnly: lift(flags.readOnly),
        disabled: lift(flags.disabled),
      },
    }),
    ...(derived && {
      derived: { ...derived, expression: lift(derived.expression) },
    }),
  };
}

/** Tell an expression from a rule that is stated as a literal. */
const isExpression = (rule: unknown): rule is ExpressionInput =>
  typeof rule === 'object' && rule !== null && 'reads' in rule;
