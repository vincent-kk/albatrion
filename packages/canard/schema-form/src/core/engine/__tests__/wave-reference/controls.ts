/** Compile the text and functions of `controls` into the readings the model observes. */
import {
  type Address,
  type Raw,
  isObject,
  keyOf,
  readAt,
  readStep,
} from './algebra';
import type { Formula, Handler, HandlerEntry } from './program';

/** Compiled text with the paths it reads, in argument order. */
interface Expression {
  readonly paths: readonly string[];
  readonly evaluate: (values: readonly Raw[], context: Raw) => Raw;
}

const PATH =
  /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|((?:(?:\.\.?|#)\/(?:\.\.\/)*[\w$]|\/[A-Za-z_$])[\w$~-]*(?:\/[\w$~-]+)*|\.\.(?=[^./\w]|$))|@/g;

/** Replace every path in an expression by its argument. */
function compileExpression(text: string): Expression {
  const paths: string[] = [];
  const body = text.replace(PATH, (_, literal?: string, path?: string) => {
    if (literal !== undefined) return literal;
    if (path === undefined) return 'context';
    if (!paths.includes(path)) paths.push(path);
    return `values[${paths.indexOf(path)}]`;
  });
  const evaluate = new Function('values', 'context', `return (${body});`);
  return {
    paths,
    evaluate: (values, context) => evaluate(values, context) as Raw,
  };
}

/** Decode a pointer against the field, or owner object, that carries it. */
function resolveNames(pointer: string, base: Address): readonly string[] {
  const isAbsolute = /^#?\//.test(pointer);
  const names: string[] = isAbsolute ? [] : base.map(String);
  for (const token of pointer.replace(/^#?\//, '').split('/')) {
    if (token === '' || token === '.') continue;
    if (token === '..') names.pop();
    else names.push(token.replace(/~1/g, '/').replace(/~0/g, '~'));
  }
  return names;
}
/** Type decoded names by the containers actually present. */
function readNames(root: Raw, names: readonly string[]): Address {
  let value = root;
  return names.map((name) => {
    const step = Array.isArray(value) ? Number(name) : name;
    value = readStep(value, step);
    return step;
  });
}
/** Resolve a pointer to an address that keeps the indices of its own base. */
function resolveAddress(pointer: string, base: Address): Address {
  const names = resolveNames(pointer, base);
  let isShared = true;
  return names.map((name, index) => {
    isShared &&= String(base[index]) === name;
    if (isShared) return base[index]!;
    return /^(0|[1-9]\d*)$/.test(name) ? Number(name) : name;
  });
}
/** The function form of `controls.inject`. */
export type InjectFunction = (value: Raw, context: object) => unknown;
/** A grouped control reads paths from its owner, a field's own control from the field. */
const baseOf = (path: Address, isOwner: boolean): Address =>
  isOwner ? path.slice(0, -1) : path;

/** Compile an `active` value into a guard over the published root. */
export function compileActive(
  active: Raw,
  isOwner: boolean,
  context: Raw,
): (output: Raw, path: Address) => boolean {
  if (typeof active !== 'string') return () => active === true;
  const { paths, evaluate } = compileExpression(active);
  return (output, path) =>
    Boolean(
      evaluate(
        paths.map((pointer) => {
          const names = resolveNames(pointer, baseOf(path, isOwner));
          return readAt(output, readNames(output, names));
        }),
        context,
      ),
    );
}
/** Compile a `derived` expression. A result that is no value requests nothing. */
export function compileDerived(
  derived: Raw,
  isOwner: boolean,
  context: Raw,
): (path: Address) => Formula {
  const { paths, evaluate } = compileExpression(String(derived));
  return (path) => ({
    sources: paths.map((pointer) =>
      resolveAddress(pointer, baseOf(path, isOwner)),
    ),
    evaluate: (values) => {
      const result = evaluate(values, context);
      return Number.isNaN(result) ? undefined : result;
    },
  });
}
/** Bind an `inject` function. Its paths start at the field, or at the owner for a grouped control. */
export function compileInject(
  inject: InjectFunction,
  isOwner: boolean,
  context: Raw,
): (path: Address) => Handler {
  return (path) => (value, reading) => {
    const result = inject(value, {
      rootValue: reading.published,
      dataPath: keyOf(path),
      context,
    });
    if (!isObject(result)) return [];
    return Object.entries(result).map(
      ([pointer, written]): HandlerEntry => ({
        names: resolveNames(pointer, baseOf(path, isOwner)),
        value: written,
      }),
    );
  };
}
