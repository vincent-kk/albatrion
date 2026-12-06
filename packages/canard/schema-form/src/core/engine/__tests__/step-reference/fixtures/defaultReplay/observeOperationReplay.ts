import ts from 'typescript';

/**
 * Add observations at the interpreter's decision, fill, and publication syntax.
 * @param source - Selected product or base blob for the operation module
 * @param variant - Source graph name used when a semantic boundary is missing
 * @returns Source with every required observer point, or throws on an ambiguous boundary
 */
export function observeOperationReplay(
  source: string,
  variant: string,
): string {
  const file = ts.createSourceFile(
    'operation.ts',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  const points = new Map<string, { at: number; text: string }>();
  const returns: { at: number; text: string }[] = [];
  const solved: number[] = [];
  const add = (
    stage: string,
    at: number,
    view: string,
    proposal = 'undefined',
    details = '{}',
  ) => {
    if (points.has(stage))
      throw new Error(`Duplicate ${variant} replay boundary: ${stage}`);
    points.set(stage, {
      at,
      text: `\nobserveReplay("${stage}", ${view}, ${proposal}, marks,
        chargeLedger, refusedDefaults, refusedDeclarations, warnings, failures, ${details});\n`,
    });
  };
  const name = (node: ts.Node, spelling: string) =>
    ts.isIdentifier(node) && node.text === spelling;
  const member = (node: ts.Node, receiver: string, key: string) =>
    ts.isPropertyAccessExpression(node) &&
    name(node.expression, receiver) &&
    node.name.text === key;
  const methodStatement = (node: ts.Node, receiver: string, key: string) =>
    ts.isExpressionStatement(node) &&
    ts.isCallExpression(node.expression) &&
    member(node.expression.expression, receiver, key);
  const insideSuppression = (node: ts.Node): boolean => {
    for (
      let parent: ts.Node | undefined = node.parent;
      parent;
      parent = parent.parent
    )
      if (ts.isIfStatement(parent) && name(parent.expression, 'automaticOff'))
        return true;
    return false;
  };
  const visit = (node: ts.Node) => {
    if (ts.isReturnStatement(node) && node.expression) {
      let scope = node.parent;
      while (scope && !ts.isFunctionLike(scope)) scope = scope.parent;
      if (scope === operation)
        returns.push(
          { at: node.expression.getStart(file), text: 'observeReplayOutcome(' },
          { at: node.expression.end, text: ', __replayPrevious__)' },
        );
    }
    if (ts.isVariableStatement(node))
      for (const declaration of node.declarationList.declarations) {
        const initializer = declaration.initializer;
        if (name(declaration.name, 'result') && initializer &&
          ts.isCallExpression(initializer) && name(initializer.expression, 'solve'))
          returns.push({ at: node.end, text: '\nobserveLateSolve(previous, result);\n' });
        if (
          name(declaration.name, 'pending') &&
          initializer &&
          ts.isCallExpression(initializer) &&
          name(initializer.expression, 'selectDefault')
        )
          add(
            insideSuppression(node) ? 'suppressed-choice' : 'choice',
            node.end,
            'current',
            'pending',
          );
      }
    if (
      ts.isExpressionStatement(node) &&
      ts.isBinaryExpression(node.expression) &&
      node.expression.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      name(node.expression.left, 'diagnostic') &&
      member(node.expression.right, 'result', 'diagnostic')
    )
      add('failed-solve', node.end, 'diagnostic', 'undefined', '{ budget }');
    if (
      ts.isExpressionStatement(node) &&
      ts.isBinaryExpression(node.expression) &&
      node.expression.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      name(node.expression.left, 'current') &&
      member(node.expression.right, 'result', 'view')
    )
      solved.push(node.end);
    if (
      methodStatement(node, 'marks', 'add') &&
      ts.isBlock(node.parent) &&
      node.parent.statements.some((statement) =>
        methodStatement(statement, 'refusedDefaults', 'add'),
      )
    )
      add('refused-fill', node.end, 'current', 'pending');
    if (
      ts.isContinueStatement(node) &&
      ts.isBlock(node.parent) &&
      ts.isIfStatement(node.parent.parent)
    ) {
      const condition = node.parent.parent.expression;
      if (
        ts.isBinaryExpression(condition) &&
        condition.operatorToken.kind === ts.SyntaxKind.GreaterThanToken &&
        member(condition.left, 'writes', 'length')
      )
        add('fill', node.getStart(file), 'current', 'pending', '{ load }');
    }
    if (
      ts.isReturnStatement(node) &&
      node.expression &&
      ts.isObjectLiteralExpression(node.expression) &&
      node.expression.properties.some(
        (property) =>
          ts.isShorthandPropertyAssignment(property) &&
          property.name.text === 'checkpoint',
      )
    )
      add(
        'commit',
        node.getStart(file),
        'result.published',
        'undefined',
        `{ checkpoint, view: chosen?.view, first: first?.view,
          installedMarks: [...(chosen?.memory ?? callerMemory)].filter(([, entry]) => entry.hasTakenDefault)
            .map(([instance]) => instance), load, reports }`,
      );
    ts.forEachChild(node, visit);
  };
  const operation = file.statements.find(
    (statement) =>
      ts.isFunctionDeclaration(statement) && statement.name?.text === 'operation',
  );
  if (!operation) throw new Error(`Missing ${variant} operation function`);
  visit(operation);
  if (solved.length !== 1)
    throw new Error(`Expected one installed Solve observation in the ${variant} graph`);
  returns.push({ at: solved[0], text: '\nobserveSolvedReplay(current);\n' });
  if (!ts.isFunctionDeclaration(operation) || !operation.body)
    throw new Error(`Missing ${variant} operation body`);
  returns.push({
    at: operation.body.getStart(file) + 1,
    text: '\nconst __replayPrevious__ = state.diagnostic ?? state.baseline;\n',
  });
  const expected = [
    'choice',
    'suppressed-choice',
    'failed-solve',
    'refused-fill',
    'fill',
    'commit',
  ];
  const absent = expected.filter((stage) => !points.has(stage));
  if (absent.length)
    throw new Error(`Missing ${variant} replay boundaries: ${absent.join(', ')}`);
  let result = source;
  for (const { at, text } of [...points.values(), ...returns].sort((a, b) => b.at - a.at))
    result = result.slice(0, at) + text + result.slice(at);
  return result;
}
