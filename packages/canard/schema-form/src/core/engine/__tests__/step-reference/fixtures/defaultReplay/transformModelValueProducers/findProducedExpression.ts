import ts from 'typescript';

/**
 * Resolve the expression starting at each marked spelling in one product module.
 * @param source - Parsed module containing the exact registered product text
 * @param anchor - Source fragment containing one marker before the expression
 * @param expected - Exact number of occurrences of the registered spelling
 * @returns Each matching outermost expression, in module order
 */
export function findProducedExpression(source: ts.SourceFile, anchor: string, expected: number): readonly ts.Expression[] {
  const marker = anchor.indexOf('§');
  const literal = anchor.replace('§', '');
  const targets = new Set<number>();
  for (let start = source.text.indexOf(literal); start >= 0; start = source.text.indexOf(literal, start + literal.length))
    targets.add(start + marker);
  if (marker < 0 || targets.size !== expected)
    throw new Error(`Model value tap in ${source.fileName}: ${anchor}, expected ${expected}, found ${targets.size}`);
  const result: ts.Expression[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isExpression(node) && targets.delete(node.getStart(source))) result.push(node);
    ts.forEachChild(node, visit);
  };
  visit(source);
  if (targets.size) throw new Error('Model value tap needs an expression in ' + source.fileName + ': ' + anchor);
  return result;
}
