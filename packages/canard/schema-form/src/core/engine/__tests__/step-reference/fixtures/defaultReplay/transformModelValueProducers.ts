import ts from 'typescript';

import { modelValueProducers } from './modelValueProducers';
import { findProducedExpression } from './transformModelValueProducers/findProducedExpression';

/**
 * Mark model data at the registered expressions, passing the identical value onward.
 * @param code - Untransformed product module text
 * @param file - Package-source-relative module path
 * @param observer - Fixture module providing the identity tap
 * @returns Original text for unlisted modules or source with registered expressions tapped
 */
export function transformModelValueProducers(code: string, file: string, observer: string): string {
  const producers = modelValueProducers.filter((row) => row.file === file);
  if (!producers.length) return code;
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true);
  const inserts = new Map<number, string>();
  for (const producer of producers) {
    const { name, anchors } = producer;
    const condition = 'condition' in producer ? producer.condition : undefined;
    for (const [anchor, expected] of anchors) {
      for (const expression of findProducedExpression(source, anchor, expected)) {
        const start = expression.getStart(source);
        const end = expression.getEnd();
        if (inserts.has(start) || inserts.has(end))
          throw new Error('Overlapping model value tap at ' + file + ': ' + anchor);
        const property = ts.isShorthandPropertyAssignment(expression.parent)
          ? expression.getText(source) + ': '
          : '';
        inserts.set(start, `${property}recordReplayModelValue(${JSON.stringify(name)}, `);
        inserts.set(end, condition ? ', ' + condition + ')' : ')');
      }
    }
  }
  let transformed = code;
  for (const [offset, fragment] of [...inserts].sort(([left], [right]) => right - left))
    transformed = transformed.slice(0, offset) + fragment + transformed.slice(offset);
  return `import { recordReplayModelValue } from ${JSON.stringify(observer)};\n${transformed}`;
}
