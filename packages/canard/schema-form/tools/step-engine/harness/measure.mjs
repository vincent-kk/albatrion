import { fileURLToPath as localPath } from 'node:url';
// Payment 1, C6 (2) and (3): per added file, exports, unexported helpers with body lines, line count; per function,
// branches (if, for, for-in/of, while, do, ternary, &&, ||, ??). Usage: node measure.mjs <files...>
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const ts = createRequire(localPath(new URL('../../../../../../package.json', import.meta.url)))('typescript');
const files = process.argv.slice(2);
const K = ts.SyntaxKind;
let over = [];
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.ES2022, true);
  const name = file.replace(/.*\/calculate\//, 'calculate/');
  const isTypeFile = /\/types\/|index\.ts$/.test(file);
  let exportsValue = 0, exportsType = 0; const helpers = [];
  for (const st of sf.statements) {
    const exported = st.modifiers?.some((m) => m.kind === K.ExportKeyword) || ts.isExportDeclaration(st);
    const typeOnly = ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st) || (ts.isExportDeclaration(st) && st.isTypeOnly);
    if (exported) { if (typeOnly) exportsType++; else exportsValue += ts.isExportDeclaration(st) && st.exportClause ? st.exportClause.elements.length : 1; }
    else if (ts.isFunctionDeclaration(st)) {
      const body = st.body; const lines = body ? sf.getLineAndCharacterOfPosition(body.end).line - sf.getLineAndCharacterOfPosition(body.getStart()).line - 1 : 0;
      helpers.push(`${st.name.text}:${lines}`);
    }
  }
  const lines = text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
  const fns = [];
  const visit = (node, fn) => {
    let cur = fn;
    if (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) || ts.isGetAccessor(node) || ((ts.isArrowFunction(node) || ts.isFunctionExpression(node)) && !fn)) {
      cur = { name: node.name?.getText?.() ?? '(anonymous)', branches: 0 }; fns.push(cur);
    }
    if (cur) {
      if ([K.IfStatement, K.ForStatement, K.ForInStatement, K.ForOfStatement, K.WhileStatement, K.DoStatement, K.ConditionalExpression].includes(node.kind)) cur.branches++;
      if (ts.isBinaryExpression(node) && [K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken].includes(node.operatorToken.kind)) cur.branches++;
    }
    ts.forEachChild(node, (c) => visit(c, cur));
  };
  visit(sf, null);
  const flag = (!isTypeFile && exportsValue > 1) || helpers.length > 2 || helpers.some((h) => +h.split(':')[1] > 8) || lines > 100;
  console.log(`${flag ? '!!' : '  '} ${name} lines=${lines} exports=${exportsValue}+${exportsType}t helpers=[${helpers.join(' ')}] fns=${fns.map((f) => `${f.name}:${f.branches}`).join(' ')}`);
  for (const f of fns) if (f.branches > 20) over.push(`${name} ${f.name} ${f.branches}`);
}
console.log('functions over 20 branches:', over.length ? over.join('; ') : 'none');
