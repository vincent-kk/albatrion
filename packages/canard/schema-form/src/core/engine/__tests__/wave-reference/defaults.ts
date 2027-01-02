/** Transcribes `Form/Input/Supply.lean` and `Form/Input/EntryDefaults.lean`: values for entering fields. */
import {
  type Address,
  type Fields,
  NO_FIELDS,
  type Raw,
  fieldsOf,
  isArray,
  isObject,
  overlay,
  positionsOf,
  readAt,
  readKey,
} from './algebra';
import { liveNames } from './extras';
import { type Layout, isLive } from './graph';
import { readField, startField, startItems } from './interpretation';
import { type Program, fallbackAt, ruleAt } from './program';

/** The default an entering field takes: its own, or the one inside an ancestor's, completed by its children's. */
export function effectiveDefault(
  program: Program,
  layout: Layout,
  path: Address,
): Raw {
  const inherited = path.reduce<Raw>((value, step, index) => {
    const own = fallbackAt(program, layout, path.slice(0, index));
    return readAt(own === undefined ? value : own, [step]);
  }, undefined);
  return enterFields(program, layout, path, inherited, undefined);
}
/** Fill a fresh subtree with defaults. A child's own default comes before the one inside its parent's. */
export function enterFields(
  program: Program,
  layout: Layout,
  path: Address,
  inherited: Raw,
  raw: Raw,
): Raw {
  if (!isLive(layout, path)) return raw;
  const rule = ruleAt(program, layout, path);
  const own = fallbackAt(program, layout, path);
  const fallback = own === undefined ? inherited : own;
  const input =
    fallback !== undefined && readField(rule, raw) === undefined
      ? undefined
      : raw;
  const names = liveNames(layout).keys(path);
  const enterChild = (step: string | number, childFallback: Raw, item: Raw) =>
    enterFields(program, layout, [...path, step], childFallback, item);
  const enterObject = (base: Fields) =>
    overlay(
      base,
      names.map((name) => [
        name,
        enterChild(
          name,
          readKey(fieldsOf(fallback), name),
          readKey(fieldsOf(input), name),
        ),
      ]),
    );
  const started = startField(rule, fallback, raw);
  if (isObject(started)) return enterObject(started);
  if (rule.allows('object') && readField(rule, started) === undefined) {
    const entered = enterObject(NO_FIELDS);
    if (names.some((name) => readKey(entered, name) !== undefined))
      return entered;
  }
  if (!isArray(started)) return started;
  return startItems(fallback, started, (index, childFallback, item) =>
    isLive(layout, [...path, index])
      ? enterChild(index, childFallback, positionsOf(input)[index])
      : item,
  );
}
