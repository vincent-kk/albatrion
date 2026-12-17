import { fileURLToPath as localPath } from 'node:url';
import { fileURLToPath } from 'node:url';
import { originalPositionFor, TraceMap } from '@jridgewell/trace-mapping';
import ts from 'typescript';

const copy = process.env.SP4_WALK_SOURCE
  ? process.env.SP4_WALK_SOURCE.replace(/\/?$/, '/')
  : fileURLToPath(new URL('../../', import.meta.url));
const product = localPath(new URL('../../../../../../', import.meta.url));
const staticWalks = new Set([
  'Array.from', 'Object.entries', 'Object.fromEntries', 'Object.keys', 'Object.values', 'Object.getOwnPropertyNames',
  'Object.getOwnPropertySymbols', 'Object.getOwnPropertyDescriptors', 'Reflect.ownKeys',
]);
const receiverWalks = new Set([
  'concat', 'copyWithin', 'every', 'filter', 'find', 'findIndex', 'findLast', 'findLastIndex',
  'flat', 'flatMap', 'forEach', 'includes', 'indexOf', 'join', 'lastIndexOf', 'map', 'reduce',
  'reduceRight', 'reverse', 'slice', 'some', 'sort', 'splice', 'toReversed', 'toSorted',
  'toSpliced', 'values', 'keys', 'entries',
]);

function pathOf(url) {
  if (!url.startsWith('file:')) return;
  const path = fileURLToPath(url);
  if (path.startsWith(copy) && /^(settle|core-m1|record|behaviors|blueprint|harness\/loadOriginal)\//.test(path.slice(copy.length)))
    return path.slice(copy.length);
  if (path.startsWith(product) && /^(canard\/schema-form\/src\/|winglet\/)/.test(path.slice(product.length)))
    return path.slice(product.length);
}

export async function load(url, context, next) {
  const result = await next(url, context);
  const path = pathOf(url);
  if (!path || result.format !== 'module' || !result.source) return result;
  const source = typeof result.source === 'string' ? result.source : Buffer.from(result.source).toString();
  const mapMatch = source.match(/sourceMappingURL=data:application\/json[^,]*,([a-z0-9+/=]+)\s*$/i);
  const map = mapMatch && new TraceMap(Buffer.from(mapMatch[1], 'base64').toString());
  const file = ts.createSourceFile(path + '.js', source, ts.ScriptTarget.ESNext, true, ts.ScriptKind.JSX);
  const edits = [];

  function site(node, kind) {
    const offset = node.getStart(file);
    const generated = file.getLineAndCharacterOfPosition(offset);
    const original = map && originalPositionFor(map, { line: generated.line + 1, column: generated.character });
    return JSON.stringify(`${path}:${original?.line ?? generated.line + 1}:${(original?.column ?? generated.character) + 1} ${kind}`);
  }

  function before(node, code) {
    edits.push({ position: node.getStart(file), depth: 1, code });
  }

  function after(node, code) {
    edits.push({ position: node.end, depth: 0, code });
  }

  function measure(node, kind, argument = node, functionName = 'input', extra = '') {
    before(argument, ` globalThis.__sp4Walks.${functionName}(${site(node, kind)},(`);
    after(argument, `)${extra})`);
  }

  function visit(node) {
    if (ts.isSpreadAssignment(node) || ts.isSpreadElement(node))
      measure(node, 'spread', node.expression);
    if (ts.isForInStatement(node)) measure(node, 'for-in keys', node.expression);
    if (ts.isForOfStatement(node) || ts.isForInStatement(node) || ts.isForStatement(node) ||
        ts.isDoStatement(node) || ts.isWhileStatement(node)) {
      const body = node.statement;
      const tick = `globalThis.__sp4Walks.add(${site(node, 'loop')},1);`;
      if (ts.isBlock(body)) edits.push({ position: body.getStart(file) + 1, depth: 1, code: tick });
      else {
        before(body, '{' + tick);
        after(body, '}');
      }
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const fn = node.expression.getText(file);
      const method = node.expression.name.text;
      if (staticWalks.has(fn)) measure(node, fn, node, 'output');
      else if (fn === 'Object.assign')
        node.arguments.slice(1).filter((argument) => !ts.isSpreadElement(argument))
          .forEach((argument) => measure(node, fn, argument));
      else if (receiverWalks.has(method) && (!ts.isOptionalChain(node) || node.expression.questionDotToken) &&
               node.expression.expression.kind !== ts.SyntaxKind.SuperKeyword)
        measure(node, method, node.expression.expression, 'receiver', ',' + JSON.stringify(method));
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  let end = source.length;
  const output = [];
  const ordered = edits.map((edit, order) => ({ ...edit, order }));
  ordered.sort((a, b) => b.position - a.position || b.depth - a.depth ||
    (a.depth ? b.order - a.order : a.order - b.order));
  for (const { position, code } of ordered) {
    output.push(source.slice(position, end), code);
    end = position;
  }
  output.push(source.slice(0, end));
  return { ...result, source: output.reverse().join('') };
}
