import { OutsideReferenceError } from './OutsideReferenceError';
import { replaceExpressionPaths } from './replaceExpressionPaths';
import type { Expression, Value } from './types';

/**
 * Compile pointer expressions against an operation-independent dependency list.
 * @param input - Expression text, or a literal boolean for an admission gate.
 * @param keyword - Control to name when its declaration is outside the subset.
 * @returns Formula and the paths it reads.
 */
export function compileExpression(input: Value, keyword: string): Expression {
  if (keyword === 'active' && typeof input === 'boolean')
    return { paths: [], run: () => input };
  if (typeof input !== 'string') throw new OutsideReferenceError(keyword);
  const paths: string[] = [];
  const expression = replaceExpressionPaths(input, (path) => {
    const normalized = path.startsWith('#/') ? path.slice(1) : path;
    let index = paths.indexOf(normalized);
    if (index < 0) index = paths.push(normalized) - 1;
    return 'dependencies[' + index + ']';
  })
    .trim()
    .replace(/;$/, '');
  if (expression.length === 0) throw new OutsideReferenceError(keyword);
  const body =
    expression.startsWith('{') && expression.endsWith('}')
      ? expression.slice(1, -1).trim()
      : 'return ' + expression;
  try {
    const evaluate = new Function('dependencies', body);
    return { paths, run: (dependencies) => evaluate(dependencies) };
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    throw new OutsideReferenceError(keyword);
  }
}
