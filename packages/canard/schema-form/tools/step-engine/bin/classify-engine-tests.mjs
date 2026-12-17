// Invoked by test-engine with the files discovered by the unit Vitest project.
import { readFileSync, realpathSync } from 'node:fs';
import { createRequire, isBuiltin } from 'node:module';
import { resolve, sep } from 'node:path';
import ts from 'typescript';

/** Methods that install mocks or alter the module cache. */
const mockMethods = new Set([
  'mock',
  'doMock',
  'unmock',
  'hoisted',
  'resetModules',
  'spyOn',
]);

/** Engine observer registration API, independent of which helper invokes it. */
const registration = 'observeEngineOperations';

const packageRoot = process.cwd();
const sourceRoot = resolve(packageRoot, 'src');
const options = {
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  baseUrl: packageRoot,
  paths: { '@/schema-form': ['src'], '@/schema-form/*': ['src/*'] },
  allowJs: true,
};
const resolutionCache = ts.createModuleResolutionCache(
  packageRoot,
  (path) => path,
  options,
);

/**
 * Resolve runtime imports using the unit alias and the workspace's node package resolution.
 * @returns A local source path, null for an external runtime dependency, or undefined for an unresolved import.
 */
function resolveImport(address, importer) {
  if (isBuiltin(address)) return null;
  if (
    address.includes('?') ||
    (address.includes('#') && !address.startsWith('#'))
  )
    return undefined;
  const local =
    address.startsWith('.') ||
    address.startsWith('/') ||
    address.startsWith('@/');
  if (!local) {
    try {
      const path = createRequire(importer).resolve(address);
      return path.startsWith(sourceRoot + sep) ? realpathSync(path) : null;
    } catch {
      // A package may export an entry only under the import condition.
    }
  }
  const resolved = ts.resolveModuleName(
    address,
    importer,
    options,
    ts.sys,
    resolutionCache,
  ).resolvedModule;
  if (resolved && !/\.d\.[cm]?ts$/.test(resolved.resolvedFileName)) {
    return local ? realpathSync(resolved.resolvedFileName) : null;
  }
}

/**
 * Read runtime edges and isolation signals from one source module.
 * Unreadable or dynamic dependencies make the owning test run isolated.
 */
function inspectModule(file) {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  const edges = [];
  const vitestBindings = new Set(['vi', 'vitest']);
  const vitestNamespaces = new Set();
  let isIsolated = source.parseDiagnostics.length > 0;

  for (const statement of source.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier)
    )
      continue;
    const clause = statement.importClause;
    if (clause?.isTypeOnly || !clause?.namedBindings) continue;
    if (ts.isNamespaceImport(clause.namedBindings)) {
      if (statement.moduleSpecifier.text === 'vitest')
        vitestNamespaces.add(clause.namedBindings.name.text);
      continue;
    }
    for (const element of clause.namedBindings.elements) {
      if (element.isTypeOnly) continue;
      const imported = (element.propertyName ?? element.name).text;
      if (imported === registration) isIsolated = true;
      if (
        statement.moduleSpecifier.text === 'vitest' &&
        (imported === 'vi' || imported === 'vitest')
      ) {
        vitestBindings.add(element.name.text);
      }
    }
  }

  function addImport(specifier) {
    if (!specifier || !ts.isStringLiteralLike(specifier)) {
      isIsolated = true;
      return;
    }
    const dependency = resolveImport(specifier.text, file);
    if (dependency === undefined) isIsolated = true;
    if (dependency) edges.push(dependency);
  }

  function visit(node) {
    if (ts.isTypeNode(node)) return;
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      const declaration = ts.isImportDeclaration(node)
        ? node.importClause
        : node;
      const bindings = ts.isImportDeclaration(node)
        ? node.importClause?.namedBindings
        : node.exportClause;
      const allTypes =
        bindings &&
        (ts.isNamedImports(bindings) || ts.isNamedExports(bindings)) &&
        (!ts.isImportDeclaration(node) || !node.importClause?.name) &&
        bindings.elements.length &&
        bindings.elements.every((element) => element.isTypeOnly);
      if (!declaration?.isTypeOnly && !allTypes && node.moduleSpecifier)
        addImport(node.moduleSpecifier);
      return;
    }
    if (
      ts.isImportEqualsDeclaration(node) &&
      !node.isTypeOnly &&
      ts.isExternalModuleReference(node.moduleReference)
    ) {
      addImport(node.moduleReference.expression);
      return;
    }
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      if (
        callee.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(callee) && callee.text === 'require')
      ) {
        addImport(node.arguments[0]);
      }
      if (
        ts.isPropertyAccessExpression(callee) ||
        ts.isElementAccessExpression(callee)
      ) {
        const receiver = callee.expression;
        const name = ts.isPropertyAccessExpression(callee)
          ? callee.name.text
          : ts.isStringLiteralLike(callee.argumentExpression)
            ? callee.argumentExpression.text
            : undefined;
        const usesVitest = ts.isIdentifier(receiver)
          ? vitestBindings.has(receiver.text)
          : ts.isPropertyAccessExpression(receiver) &&
            ts.isIdentifier(receiver.expression) &&
            vitestNamespaces.has(receiver.expression.text);
        if (
          name === registration ||
          (usesVitest && (name === undefined || mockMethods.has(name)))
        ) {
          isIsolated = true;
        }
      }
      if (
        ts.isIdentifier(callee) &&
        (callee.text === registration || callee.text === 'createRequire')
      ) {
        isIsolated = true;
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return { edges, isIsolated };
}

/** Propagate isolation through importers, including cycles in the module graph. */
function classify(files) {
  const importers = new Map();
  const seen = new Set(files);
  const pending = [...files];
  const isolated = new Set();
  for (const file of pending) {
    try {
      const { edges, isIsolated } = inspectModule(file);
      if (isIsolated) isolated.add(file);
      for (const dependency of edges) {
        if (!importers.has(dependency)) importers.set(dependency, new Set());
        importers.get(dependency).add(file);
        if (!seen.has(dependency)) {
          seen.add(dependency);
          pending.push(dependency);
        }
      }
    } catch {
      isolated.add(file);
    }
  }
  for (const file of isolated) {
    for (const importer of importers.get(file) ?? []) isolated.add(importer);
  }
  return files.filter((file) => isolated.has(file));
}

const files = JSON.parse(readFileSync(process.argv[2], 'utf8'));
console.log(JSON.stringify(classify(files)));
