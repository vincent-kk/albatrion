import ts from 'typescript';

import { readModelValueProducerAnchors } from './readModelValueProducerAnchors';
import { findProducedExpression } from './transformModelValueProducers/findProducedExpression';

/**
 * Mark model data at the registered expressions, passing the identical value onward.
 * @param code - Untransformed product module text
 * @param file - Package-source-relative module path
 * @param observer - Fixture module providing the identity tap
 * @param transformed - Receives each anchor successfully resolved in this bundle
 * @returns Original text for unlisted modules or source with registered expressions tapped
 */
export function transformModelValueProducers(code: string, file: string, observer: string, transformed?: (id: string) => void): string {
  const producers = readModelValueProducerAnchors(file);
  if (!producers.length) return code;
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true);
  const inserts = new Map<number, string>();
  for (const { id, name, anchor, expected, condition } of producers) {
    for (const expression of findProducedExpression(source, anchor, expected)) {
      const start = expression.getStart(source);
      const end = expression.getEnd();
      if (inserts.has(start) || inserts.has(end))
        throw new Error('Overlapping model value tap at ' + file + ': ' + anchor);
      const property = ts.isShorthandPropertyAssignment(expression.parent)
        ? expression.getText(source) + ': '
        : '';
      inserts.set(start, `${property}recordReplayModelValue(${JSON.stringify(name)}, `);
      inserts.set(end, ', ' + JSON.stringify(id) + (condition ? ', ' + condition : '') + ')');
    }
    transformed?.(id);
  }
  let result = code;
  for (const [offset, fragment] of [...inserts].sort(([left], [right]) => right - left))
    result = result.slice(0, offset) + fragment + result.slice(offset);
  return `import { recordReplayModelValue } from ${JSON.stringify(observer)};\n${result}`;
}
