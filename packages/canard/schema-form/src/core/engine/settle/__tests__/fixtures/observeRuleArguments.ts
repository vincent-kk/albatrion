import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { cloneLite } from '@winglet/common-utils/object';

/** Values delivered by an authored callback just before its own code runs. */
interface RuleArguments {
  /** Authored control whose invocation was observed. */
  readonly control: 'injectTo' | 'inactiveValue';
  /** Complete arguments, including the callback's independent reading snapshot. */
  readonly inputs: readonly unknown[];
}

/**
 * Instrument authored callable controls without supplying any engine or reference readings.
 * @param authored - One member of the shared schema under test
 * @param calls - Argument log reset between the independently run interpreters
 * @returns The same declarations with callback observation around each supported callable
 */
export function observeRuleArguments(
  authored: Readonly<Record<string, unknown>>,
  calls: RuleArguments[],
): Readonly<Record<string, unknown>> {
  return Object.fromEntries(
    Object.entries(authored).map(([key, value]) => {
      if (
        (key === 'injectTo' || key === 'inactiveValue') &&
        typeof value === 'function'
      ) {
        return [
          key,
          (input: unknown, context: unknown) => {
            calls.push({ control: key, inputs: cloneLite([input, context]) });
            return value(input, context);
          },
        ];
      }
      return [key, visitMember(value, calls)];
    }),
  );
}

/**
 * Traverse acyclic schema data without exposing sibling presence to either interpreter.
 * @param value - Authored datum or subtree
 * @param calls - Recorder shared by the wrapped schema
 * @returns Original value or independently instrumented schema subtree
 */
function visitMember(value: unknown, calls: RuleArguments[]): unknown {
  if (isArray(value))
    return value.map((element) => visitMember(element, calls));
  return isPlainObject<Readonly<Record<string, unknown>>>(value)
    ? observeRuleArguments(value, calls)
    : value;
}
