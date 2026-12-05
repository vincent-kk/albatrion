import ts from 'typescript';

/**
 * Observe every iterable Map construction at the slot publication boundary.
 * @param source - The product slot editor source before bundling
 * @returns Source that passes slot clones to the counter unchanged
 */
export function instrumentSlotCopies(source: string): string {
  const file = ts.createSourceFile(
    'CheckpointSlots.ts', source, ts.ScriptTarget.Latest, true,
  );
  const editor = file.statements.find(
    (node) => ts.isClassDeclaration(node) && node.name?.text === 'CheckpointSlots',
  );
  const finish = editor && ts.isClassDeclaration(editor)
    ? editor.members.find(
        (node) => ts.isMethodDeclaration(node) &&
          ts.isIdentifier(node.name) && node.name.text === 'finish',
      )
    : undefined;
  if (!finish) throw new Error('Missing slot publication boundary');
  const copies: [number, number][] = [];
  const visit = (node: ts.Node) => {
    if (ts.isNewExpression(node) && node.arguments?.length) {
      const constructor = node.expression;
      if (
        (ts.isIdentifier(constructor) && constructor.text === 'Map') ||
        (ts.isPropertyAccessExpression(constructor) &&
          constructor.name.text === 'Map' &&
          ts.isIdentifier(constructor.expression) &&
          constructor.expression.text === 'globalThis')
      )
        copies.push([node.getStart(file), node.end]);
    }
    ts.forEachChild(node, visit);
  };
  visit(finish);
  let result = source;
  const insertions = copies.flatMap(([start, end]): [number, string][] => [
    [start, 'observeSlotCopy('],
    [end, ')'],
  ]);
  for (const [index, code] of insertions.sort(([a], [b]) => b - a))
    result = result.slice(0, index) + code + result.slice(index);
  return result;
}
