/**
 * Import model: an owner may directly read its internals and ancestor internals.
 * U: importing an owner's or ancestor's own index is forbidden.
 * D: descendant fractals are reached only through the topmost child fractal index.
 * S1: non-lineage fractals are reached through their own index, never internals.
 * B1: organs do not import their owner's direct child fractals, subject to B7.
 * Reachability: every product source file is reached from the package entry point.
 * Index retention: every name an index under core/engine exports is imported by product code outside its directory; other indexes state it without assertion.
 * D7: public-API tests under __tests__/e2e, scenarios, migration and agents-examples may read the root index.
 * O and deeper non-lineage index re-exports are outside these assertions.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { expect, it } from 'vitest';

/** Source root derived from this test, independent of the checkout location. */
const sourceRoot = resolve(fileURLToPath(new URL('../', import.meta.url)));

/** A resolved edge rejected by the U, D or S1 rules. */
interface ImportViolation {
  /** Source-root-relative importing file. */
  importer: string;
  /** One-based line at the import or re-export node. */
  line: number;
  /** Source-root-relative resolved target file. */
  target: string;
  /** Rule violated by this edge, excluding the O classification. */
  verdict: 'U' | 'D' | 'S1';
}

/**
 * Enumerates source and contract files without generated compartments.
 * @param directory - Existing directory beneath the package source root.
 * @returns Files available to the import-model census.
 */
function walkFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (
      entry.name.startsWith('.') ||
      ['node_modules', 'dist', 'build'].includes(entry.name)
    )
      return [];
    const file = join(directory, entry.name);
    return entry.isDirectory() ? walkFiles(file) : [file];
  });
}

/**
 * Resolves the model's relative and package-local alias specifiers.
 * @param specifier - Literal import target; external dependencies are ignored.
 * @param importer - Absolute path used as the base for relative imports.
 * @returns Existing TS, TSX or explicit JSON target, or undefined when unresolved.
 */
function resolveImport(
  specifier: string,
  importer: string,
): string | undefined {
  let base: string;
  if (specifier.startsWith('.')) base = resolve(dirname(importer), specifier);
  else if (specifier.startsWith('@/schema-form'))
    base = join(sourceRoot, specifier.slice('@/schema-form'.length));
  else return undefined;

  return [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    join(base, 'index.ts'),
    join(base, 'index.tsx'),
  ].find((file) => existsSync(file) && statSync(file).isFile());
}

/**
 * Checks whether a file or owner belongs to a directory's subtree.
 * @param file - Absolute file or directory path to classify.
 * @param directory - Absolute subtree root.
 * @returns True for the root itself or any of its descendants.
 */
function isWithin(file: string, directory: string): boolean {
  return file === directory || file.startsWith(`${directory}${sep}`);
}

/**
 * Finds the nearest contract owner, with src as the unconditional root fractal.
 * @param file - Resolved file inside src.
 * @param fractals - Reused index of directories containing INTENT or DETAIL.
 * @returns The closest containing fractal directory.
 */
function findOwner(file: string, fractals: ReadonlySet<string>): string {
  let directory = dirname(file);
  while (!fractals.has(directory)) directory = dirname(directory);
  return directory;
}

/**
 * Reads literal import/export declarations, string dynamic import() and import type nodes.
 * @param file - Existing TS or TSX file, parsed without type checking.
 * @returns Specifiers and their one-based declaration lines, including type-only edges.
 */
function readImports(file: string): { specifier: string; line: number }[] {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const imports: { specifier: string; line: number }[] = [];
  const visit = (node: ts.Node): void => {
    let literal: ts.StringLiteral | undefined;
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    )
      literal = node.moduleSpecifier;
    else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0])
    )
      literal = node.arguments[0];
    else if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument) &&
      ts.isStringLiteral(node.argument.literal)
    )
      literal = node.argument.literal;
    if (literal)
      imports.push({
        specifier: literal.text,
        line: source.getLineAndCharacterOfPosition(node.getStart()).line + 1,
      });
    ts.forEachChild(node, visit);
  };
  visit(source);
  return imports;
}

it('keeps the settlement roles and the published path on the role modules, their shared foundations and contracts', () => {
  const engine = join(sourceRoot, 'core/engine');
  const settle = join(engine, 'settle');
  const implementation = ['entries', 'operation', 'solve', 'react', 'commit', 'publish'];
  const foundations = [
    'budget',
    'loadProtection',
    'modelState',
    'order',
    'readings',
    'sources',
    'writes',
  ].map((topic) => join(settle, 'utils', topic));
  const contracts = join(settle, 'types');
  const retiredContracts = new Set(['settlement.ts', 'slots.ts', 'writeRange.ts']);
  const owners = implementation.map((name) => join(settle, name));
  const retired = (file: string) => {
    if (isWithin(file, join(engine, 'derive'))) return true;
    if (!isWithin(file, settle)) return false;
    if (file === join(settle, 'index.ts')) return false;
    if (file === join(settle, 'utils', 'collectIfGateReadNames.ts')) return false;
    if (isWithin(file, contracts)) return retiredContracts.has(basename(file));
    return ![...owners, ...foundations].some((owner) => isWithin(file, owner));
  };
  const violations: string[] = [];
  for (const owner of owners) {
    for (const file of walkFiles(owner)) {
      if (!/\.tsx?$/.test(file) || file.split(sep).includes('__tests__')) continue;
      for (const { specifier, line } of readImports(file)) {
        const target = resolveImport(specifier, file);
        if (!target) continue;
        const connectsOperationAndPublish =
          (owner === join(settle, 'operation') && isWithin(target, join(settle, 'publish'))) ||
          (owner === join(settle, 'publish') && isWithin(target, join(settle, 'operation')));
        if (retired(target) || connectsOperationAndPublish)
          violations.push(`${relative(sourceRoot, file)}:${line} -> ${relative(sourceRoot, target)}`);
      }
    }
  }
  const entry = join(sourceRoot, 'index.ts');
  const reachable = new Set([entry]);
  for (const file of reachable) {
    if (!/\.tsx?$/.test(file)) continue;
    if (retired(file)) violations.push(`Public entry reaches ${relative(sourceRoot, file)}`);
    for (const { specifier } of readImports(file)) {
      const target = resolveImport(specifier, file);
      if (target && isWithin(target, sourceRoot)) reachable.add(target);
    }
  }
  expect(violations).toEqual([]);
}, 60000);

/**
 * Lists the constants whose name ends in LIMIT, CAP, BUDGET or DEPTH and whose initializer is a number literal.
 * @param file - Existing TS or TSX file, parsed without type checking.
 * @returns Names of those constants in declaration order.
 */
function readLimitLiterals(file: string): string[] {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  const names: string[] = [];
  const visit = (node: ts.Node): void => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      /(LIMIT|CAP|BUDGET|DEPTH)$/.test(node.name.text) &&
      node.initializer &&
      (ts.isNumericLiteral(node.initializer) ||
        (ts.isPrefixUnaryExpression(node.initializer) &&
          ts.isNumericLiteral(node.initializer.operand)))
    )
      names.push(node.name.text);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return names;
}

it('declares the settlement budget, origin volume budget and supplied recursive depth once, and every other limit in settle and write reads them', () => {
  const engine = join(sourceRoot, 'core/engine');
  const homes = new Map([
    [join(engine, 'settle/utils/budget/settlementBudget.ts'), 'SETTLEMENT_BUDGET'],
    [
      join(engine, 'settle/utils/budget/originVolumeBudget.ts'),
      'ORIGIN_VOLUME_BUDGET',
    ],
    [
      join(engine, 'settle/utils/loadProtection/suppliedRecursiveDepth.ts'),
      'SUPPLIED_RECURSIVE_DEPTH',
    ],
  ]);
  const literals: string[] = [];
  for (const directory of [join(engine, 'settle'), join(engine, 'write')])
    for (const file of walkFiles(directory)) {
      const parts = file.split(sep);
      if (
        !/\.tsx?$/.test(file) ||
        parts.includes('__tests__') ||
        parts.includes('__benchmarks__') ||
        homes.has(file)
      )
        continue;
      for (const name of readLimitLiterals(file))
        literals.push(`${relative(sourceRoot, file)}: ${name}`);
    }
  expect(literals).toEqual([]);
  for (const [file, name] of homes)
    expect(readLimitLiterals(file), relative(sourceRoot, file)).toEqual([name]);
});

/**
 * Classifies one resolved edge under the U, D and S1 rules.
 * @param importer - Absolute source file path inside src.
 * @param target - Absolute resolved target inside src, including JSON fixtures.
 * @param fractals - Contract directories defining the model's owner tree.
 * @returns A forbidden verdict, or undefined for edges outside these rules.
 */
function classifyImport(
  importer: string,
  target: string,
  fractals: ReadonlySet<string>,
): ImportViolation['verdict'] | undefined {
  const importerOwner = findOwner(importer, fractals);
  const targetOwner = findOwner(target, fractals);
  const ownIndex =
    /^index\.tsx?$/.test(basename(target)) && dirname(target) === targetOwner;

  if (isWithin(importerOwner, targetOwner)) return ownIndex ? 'U' : undefined;
  if (!isWithin(targetOwner, importerOwner)) return ownIndex ? undefined : 'S1';

  let gateway = targetOwner;
  for (
    let directory = targetOwner;
    directory !== importerOwner;
    directory = dirname(directory)
  )
    if (fractals.has(directory)) gateway = directory;
  return ownIndex && dirname(target) === gateway ? undefined : 'D';
}

it('keeps U outside D7, D and S1 import-model edges at zero', () => {
  const files = walkFiles(sourceRoot);
  const fractals = new Set([
    sourceRoot,
    ...files
      .filter((file) => /^(INTENT|DETAIL)\.md$/.test(basename(file)))
      .map((file) => dirname(file)),
  ]);
  const violations: ImportViolation[] = [];
  let totalUpward = 0;
  let exemptUpward = 0;
  const revealRuntimeBridges: string[] = [];
  for (const importer of files.filter((file) => /\.tsx?$/.test(file))) {
    for (const { specifier, line } of readImports(importer)) {
      const target = resolveImport(specifier, importer);
      if (!target || !isWithin(target, sourceRoot)) continue;
      const verdict = classifyImport(importer, target, fractals);
      if (!verdict) continue;
      const importerPath = relative(sourceRoot, importer).split(sep).join('/');
      const targetPath = relative(sourceRoot, target).split(sep).join('/');
      if (
        verdict === 'D' &&
        (((importerPath === '__tests__/helpers/readFieldNodeRuntime.ts' ||
          importerPath ===
            '__tests__/helpers/releaseFieldNodeRevealHistory.ts') &&
          targetPath === 'core/surface/runtime/requireRuntimeFieldNode.ts') ||
          (importerPath ===
            '__tests__/helpers/releaseFieldNodeRevealHistory.ts' &&
            targetPath === 'core/engine/validation/index.ts'))
      ) {
        revealRuntimeBridges.push(importerPath + ' -> ' + targetPath);
        continue;
      }
      if (verdict === 'U') {
        totalUpward++;
        if (/^__tests__\/(e2e|scenarios|migration|agents-examples)\//.test(importerPath)) {
          exemptUpward++;
          continue;
        }
      }
      violations.push({
        importer: importerPath,
        line,
        target: relative(sourceRoot, target).split(sep).join('/'),
        verdict,
      });
    }
  }
  const counts = {
    U: violations.filter((edge) => edge.verdict === 'U').length,
    D: violations.filter((edge) => edge.verdict === 'D').length,
    S1: violations.filter((edge) => edge.verdict === 'S1').length,
  };
  const edges = violations.map(
    (edge) =>
      `${edge.importer}:${edge.line} -> ${edge.target} [${edge.verdict}]`,
  );
  const message = [
    `Import model: U=${totalUpward} (D7=${exemptUpward}, asserted=${counts.U}), D=${counts.D}, S1=${counts.S1}`,
    ...edges.sort(),
  ].join('\n');
  expect(
    revealRuntimeBridges.sort(),
    'exact named reveal verification bridges',
  ).toEqual([
    '__tests__/helpers/readFieldNodeRuntime.ts -> core/surface/runtime/requireRuntimeFieldNode.ts',
    '__tests__/helpers/releaseFieldNodeRevealHistory.ts -> core/engine/validation/index.ts',
    '__tests__/helpers/releaseFieldNodeRevealHistory.ts -> core/surface/runtime/requireRuntimeFieldNode.ts',
  ]);
  console.info(
    'IMPORT_MODEL_REVEAL_BRIDGE count=' + revealRuntimeBridges.length,
  );
  expect(counts, message).toEqual({ U: 0, D: 0, S1: 0 });
}, 60000);

/**
 * B1: organ files cannot import their owner's direct child fractals, including internals.
 * B7: verification organs and child fractals within the importer's top organ are exempt.
 */
it('B1: organ files do not import a direct child fractal of their owner', () => {
  const files = walkFiles(sourceRoot);
  const fractals = new Set([
    sourceRoot,
    ...files
      .filter((file) => /^(INTENT|DETAIL)\.md$/.test(basename(file)))
      .map((file) => dirname(file)),
  ]);
  const violations: Pick<ImportViolation, 'importer' | 'line' | 'target'>[] =
    [];
  for (const importer of files.filter((file) => /\.tsx?$/.test(file))) {
    const importerPath = relative(sourceRoot, importer).split(sep).join('/');
    if (
      importerPath
        .split('/')
        .some((segment) =>
          ['__tests__', '__benchmarks__', 'fixtures'].includes(segment),
        )
    )
      continue;
    const owner = findOwner(importer, fractals);
    if (dirname(importer) === owner) continue;
    const importerOrgan = relative(owner, importer).split(sep)[0];
    const children = [...fractals].filter(
      (fractal) =>
        fractal !== sourceRoot && findOwner(fractal, fractals) === owner,
    );
    for (const { specifier, line } of readImports(importer)) {
      const target = resolveImport(specifier, importer);
      if (!target || !isWithin(target, sourceRoot)) continue;
      const child = children.find((fractal) => isWithin(target, fractal));
      if (!child || relative(owner, child).split(sep)[0] === importerOrgan)
        continue;
      violations.push({
        importer: importerPath,
        line,
        target: relative(sourceRoot, target).split(sep).join('/'),
      });
    }
  }
  const edges = violations.map(
    (edge) => `${edge.importer}:${edge.line} -> ${edge.target}`,
  );
  const message = [
    `Import model: B1=${violations.length}`,
    ...edges.sort(),
  ].join('\n');
  expect(violations, message).toEqual([]);
}, 60000);

/**
 * Reads the value imports of a file and its member calls named `evaluate`.
 * @param file - Existing TS file, parsed without type checking.
 * @returns Specifiers of imports that bring a runtime value, and lines calling `.evaluate(`.
 */
function readEvaluationEdges(file: string): {
  values: { specifier: string; line: number }[];
  evaluateCalls: number[];
} {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const lineOf = (node: ts.Node) => source.getLineAndCharacterOfPosition(node.getStart()).line + 1;
  const values: { specifier: string; line: number }[] = [];
  const evaluateCalls: number[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const clause = node.importClause;
      const named = clause?.namedBindings;
      const typeOnly =
        clause?.isTypeOnly === true ||
        (!clause?.name && !!named && ts.isNamedImports(named) && named.elements.every((element) => element.isTypeOnly));
      if (!typeOnly) values.push({ specifier: node.moduleSpecifier.text, line: lineOf(node) });
    }
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'evaluate'
    )
      evaluateCalls.push(lineOf(node));
    ts.forEachChild(node, visit);
  };
  visit(source);
  return { values, evaluateCalls };
}

it('keeps publication and entries free of declaration evaluation and entries free of liveness judgment', () => {
  const engine = join(sourceRoot, 'core/engine');
  const settle = join(engine, 'settle');
  const evaluators = [
    join(settle, 'solve', 'utils'),
    join(engine, 'blueprint', 'compileBlueprintExpressions'),
    join(engine, 'utils', 'controls', 'getControlExpression.ts'),
  ];
  const violations: string[] = [];
  for (const owner of ['publish', 'entries'].map((name) => join(settle, name)))
    for (const file of walkFiles(owner)) {
      if (!/\.tsx?$/.test(file) || file.split(sep).includes('__tests__')) continue;
      const { values, evaluateCalls } = readEvaluationEdges(file);
      for (const { specifier, line } of values) {
        const target = resolveImport(specifier, file);
        if (target && evaluators.some((evaluator) => isWithin(target, evaluator)))
          violations.push(`${relative(sourceRoot, file)}:${line} -> ${relative(sourceRoot, target)}`);
      }
      for (const line of evaluateCalls) violations.push(`${relative(sourceRoot, file)}:${line} calls evaluate`);
      if (owner === join(settle, 'entries') && /\.isDetached\b/.test(readFileSync(file, 'utf8')))
        violations.push(`${relative(sourceRoot, file)} judges liveness instead of the operation`);
    }
  expect(violations).toEqual([]);
});

/** Path segments that mark verification code; files under them are never product code. */
const VERIFICATION_SEGMENTS = ['__tests__', '__benchmarks__', 'fixtures'];

/**
 * Tells product source from verification code and declaration files.
 * @param file - Absolute path inside the source root.
 * @returns True for a TS or TSX file that ships behind the package entry point.
 */
function isProductSource(file: string): boolean {
  return (
    /\.tsx?$/.test(file) &&
    !file.endsWith('.d.ts') &&
    !/\.(test|spec|bench|stories|story)\.tsx?$/.test(file) &&
    !relative(sourceRoot, file)
      .split(sep)
      .some((segment) => VERIFICATION_SEGMENTS.includes(segment))
  );
}

/**
 * Reads the names each top-level import or re-export takes from its module.
 * @param file - Existing TS or TSX file, parsed without type checking.
 * @returns Specifiers with the exported names they read; a namespace import reads the members the file accesses on it, a wildcard re-export reads `*`.
 */
function readImportedNames(
  file: string,
): { specifier: string; names: string[] }[] {
  const text = readFileSync(file, 'utf8');
  const source = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const result: { specifier: string; names: string[] }[] = [];
  for (const statement of source.statements) {
    if (
      ts.isImportDeclaration(statement) &&
      ts.isStringLiteral(statement.moduleSpecifier)
    ) {
      const clause = statement.importClause;
      const bindings = clause?.namedBindings;
      const names = clause?.name ? ['default'] : [];
      if (bindings && ts.isNamedImports(bindings))
        for (const element of bindings.elements)
          names.push((element.propertyName ?? element.name).text);
      if (bindings && ts.isNamespaceImport(bindings))
        for (const member of text.matchAll(
          new RegExp(`\\b${bindings.name.text}\\.(\\w+)`, 'g'),
        ))
          names.push(member[1]);
      result.push({ specifier: statement.moduleSpecifier.text, names });
    }
    if (
      ts.isExportDeclaration(statement) &&
      statement.moduleSpecifier &&
      ts.isStringLiteral(statement.moduleSpecifier)
    )
      result.push({
        specifier: statement.moduleSpecifier.text,
        names:
          statement.exportClause && ts.isNamedExports(statement.exportClause)
            ? statement.exportClause.elements.map(
                (element) => (element.propertyName ?? element.name).text,
              )
            : ['*'],
      });
  }
  return result;
}

/**
 * Lists the names an entry point exports, by their exported spelling.
 * @param file - An `index.ts` that declares its exports by name.
 * @returns Exported names; a wildcard re-export is listed as `*` so the census reports it.
 */
function readExportedNames(file: string): string[] {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  const names: string[] = [];
  for (const statement of source.statements) {
    if (ts.isExportDeclaration(statement)) {
      if (statement.exportClause && ts.isNamedExports(statement.exportClause))
        for (const element of statement.exportClause.elements)
          names.push(element.name.text);
      else names.push('*');
      continue;
    }
    const exported =
      ts.canHaveModifiers(statement) &&
      ts
        .getModifiers(statement)
        ?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);
    if (!exported) continue;
    if (ts.isVariableStatement(statement))
      for (const declaration of statement.declarationList.declarations)
        names.push(declaration.name.getText(source));
    else if (
      (ts.isFunctionDeclaration(statement) ||
        ts.isClassDeclaration(statement) ||
        ts.isInterfaceDeclaration(statement) ||
        ts.isTypeAliasDeclaration(statement) ||
        ts.isEnumDeclaration(statement)) &&
      statement.name
    )
      names.push(statement.name.text);
  }
  return names;
}

/** Product source files that may stay unreachable from the package entry point, each with its reason. */
const UNREACHABLE_SOURCE_EXCEPTIONS: Record<string, string> = {};

it('reaches every product source file from the package entry point', () => {
  const sources = walkFiles(sourceRoot).filter(isProductSource);
  const reachable = new Set([join(sourceRoot, 'index.ts')]);
  for (const file of reachable)
    for (const { specifier } of readImports(file)) {
      const target = resolveImport(specifier, file);
      if (target && isProductSource(target)) reachable.add(target);
    }
  const unreachable = sources
    .filter((file) => !reachable.has(file))
    .map((file) => relative(sourceRoot, file).split(sep).join('/'))
    .filter((file) => !(file in UNREACHABLE_SOURCE_EXCEPTIONS));
  expect(unreachable.sort(), unreachable.join('\n')).toEqual([]);
}, 60000);

/** Engine entry-point names kept without an outside product consumer, keyed `<index path>#<name>`, each with its reason. */
const UNCONSUMED_ENGINE_EXPORT_EXCEPTIONS: Record<string, string> = {};

it('lists in every engine entry point only names that product code outside its directory imports', () => {
  const sources = walkFiles(sourceRoot).filter(isProductSource);
  const consumed = new Map<string, Set<string>>();
  for (const file of sources)
    for (const { specifier, names } of readImportedNames(file)) {
      const target = resolveImport(specifier, file);
      if (!target || basename(target) !== 'index.ts') continue;
      if (isWithin(file, dirname(target))) continue;
      const read = consumed.get(target) ?? new Set<string>();
      for (const name of names) read.add(name);
      consumed.set(target, read);
    }
  const unconsumed: string[] = [];
  for (const index of walkFiles(join(sourceRoot, 'core/engine')).filter(
    (file) => basename(file) === 'index.ts' && isProductSource(file),
  )) {
    const read = consumed.get(index) ?? new Set<string>();
    const path = relative(sourceRoot, index).split(sep).join('/');
    for (const name of readExportedNames(index))
      if (
        (name === '*' || (!read.has(name) && !read.has('*'))) &&
        !(`${path}#${name}` in UNCONSUMED_ENGINE_EXPORT_EXCEPTIONS)
      )
        unconsumed.push(`${path}#${name}`);
  }
  expect(unconsumed.sort(), unconsumed.join('\n')).toEqual([]);
}, 60000);
