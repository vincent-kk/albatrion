/** Transcribes `models/Wave/StepWave/Form/Output.lean`: what a field contributes to its parent. */
import {
  type Address,
  type Raw,
  isArray,
  isObject,
  objectFrom,
} from './algebra';

/** The effective output options of one field. */
export interface OutputOptions {
  readonly omitEmpty: boolean | undefined;
  readonly omitTrailingEmpty: boolean;
  readonly terminal: boolean;
}
/** Look up the options at a data address, or `undefined` where no field is declared. */
export type OptionsAt = (path: Address) => OutputOptions | undefined;

/** Tell whether a present value is an empty string, object or array. */
const isEmpty = (value: Raw): boolean =>
  value === '' ||
  (isArray(value) && value.length === 0) ||
  (isObject(value) && Object.keys(value).length === 0);
/** Omission is on by default except at an array item. */
const omits = (options: OutputOptions, path: Address): boolean =>
  options.omitEmpty ?? typeof path[path.length - 1] !== 'number';

/** Apply a field's own trimming and omission to its assembled value. */
function send(optionsAt: OptionsAt, path: Address, value: Raw): Raw {
  const options = optionsAt(path);
  if (options === undefined) return value;
  let output = value;
  if (isArray(value) && options.omitTrailingEmpty && !options.terminal) {
    let length = value.length;
    while (length > 0 && isTrailing(value[length - 1])) length--;
    output = value.slice(0, length);
  }
  const isRootContainer =
    path.length === 0 && (isArray(output) || isObject(output));
  return omits(options, path) && !isRootContainer && isEmpty(output)
    ? undefined
    : output;
}
/** Trailing trimming also removes vacancies and nulls. */
const isTrailing = (value: Raw): boolean => value == null || isEmpty(value);

/** Collect the contributions of the declared children. */
export function assembleOutput(
  optionsAt: OptionsAt,
  path: Address,
  value: Raw,
): Raw {
  const options = optionsAt(path);
  if (options === undefined || options.terminal) return value;
  const child = (step: string | number, item: Raw) =>
    item === undefined
      ? undefined
      : projectOutput(optionsAt, [...path, step], item);
  if (isObject(value))
    return objectFrom(
      Object.entries(value).map(([key, item]) => [key, child(key, item)]),
    );
  return isArray(value)
    ? value.map((item, index) => child(index, item))
    : value;
}
/** Project a reading to what the enclosing value receives. */
export const projectOutput = (
  optionsAt: OptionsAt,
  path: Address,
  value: Raw,
): Raw => send(optionsAt, path, assembleOutput(optionsAt, path, value));
