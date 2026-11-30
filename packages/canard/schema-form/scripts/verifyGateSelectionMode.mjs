import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const roundHelpers = [
  'verifyTableGate',
  'verifyUnvisitedGateStep',
  'finishGateTableRound',
  'watchGateSelectionDirty',
];
for (const name of ['index.mjs', 'index.node.mjs', 'index.cjs']) {
  const bytes = readFileSync(new URL('../dist/' + name, import.meta.url));
  const ast = ts.createSourceFile(
    name,
    bytes.toString(),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.JS,
  );
  assert.equal(ast.parseDiagnostics.length, 0, name + ': parseable artifact');
  const declarations = ast.statements
    .filter(ts.isVariableStatement)
    .flatMap((statement) => [...statement.declarationList.declarations]);
  const control = declarations.find(
    (declaration) =>
      ts.isIdentifier(declaration.name) && declaration.name.text === 'modes',
  );
  assert.ok(
    control && ts.isObjectLiteralExpression(control.initializer),
    name + ': real retained mode switch',
  );
  const mode = control.initializer.properties.find(
    (property) =>
      ts.isPropertyAssignment(property) &&
      property.name.getText(ast) === 'gateSelection',
  );
  assert.ok(
    mode && ts.isStringLiteral(mode.initializer),
    name + ': explicit literal default',
  );
  assert.equal(mode.initializer.text, 'table', name + ': shipped default');
  const slots = control.initializer.properties.find(
    (property) =>
      ts.isPropertyAssignment(property) &&
      property.name.getText(ast) === 'slots',
  );
  assert.equal(slots, undefined, name + ': no retired source-mode switch');
  const retired = [
    ...roundHelpers,
    'captureExitedSource',
    'setLatentSource',
    'writeLatentSource',
    'restoreLatentState',
    'updateInactiveValuesMemo',
    'createSlotShadowSession',
  ];
  assert.equal(
    declarations.some(
      (declaration) =>
        ts.isIdentifier(declaration.name) &&
        retired.includes(declaration.name.text),
    ),
    false,
    name + ': retired general source path is absent',
  );
  const retained = declarations.filter(
    (declaration) =>
      ts.isIdentifier(declaration.name) &&
      declaration.name.text === 'verifyGateSelection',
  );
  const operation = ast.statements.find(
    (statement) =>
      ts.isFunctionDeclaration(statement) && statement.name?.text === 'settle',
  );
  assert.ok(operation?.body, name + ': one settlement entry');
  const calls = new Set();
  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression))
      calls.add(node.expression.text);
    ts.forEachChild(node, visit);
  };
  visit(operation.body);
  for (const role of [
    'solve',
    'selectDefault',
    'collectInjects',
    'commit',
    'closeSettlement',
  ])
    assert.ok(calls.has(role), name + ': settlement invokes ' + role);
  console.log(
    'GATE_SELECTION_DIST_OK ' +
      JSON.stringify({
        name,
        mode: mode.initializer.text,
        sourceModel: 'retained-slots',
        bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        verifyHelpers: retained.length,
        verifyHelperDeclarationBytes: retained.reduce(
          (sum, declaration) =>
            sum + Buffer.byteLength(declaration.getText(ast)),
          0,
        ),
      }),
  );
}
