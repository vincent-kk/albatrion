import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

/** Loaded by the unit suite; every non-test source edge is checked on each run. */
const CORE = fileURLToPath(new URL('..', import.meta.url));
const FRACTALS = [
  'engine/processes/validate/utils/validationScheduling',
  'engine/structures/blueprint',
  'engine/structures/record',
  'engine/processes/compile',
  'engine/processes/validate',
  'engine/processes/calculate',
  'engine/processes/dispatch',
  'surface',
];
/** An owner imports only lower numbers, so owners sharing a number never import each other. */
const ORDER: Readonly<Record<string, number>> = {
  'engine/processes/validate/utils/validationScheduling': 1,
  'engine/structures/blueprint': 0,
  'engine/structures/record': 1,
  'engine/processes/compile': 1,
  'engine/processes/validate': 3,
  'engine/processes/calculate': 5,
  'engine/processes/dispatch': 6,
  surface: 7,
};

interface Edge {
  readonly source: string;
  readonly target: string;
  readonly specifier: string;
  /** Source export names before local aliasing; '*' denotes an unbounded import. */
  readonly names: readonly string[];
}

/** Walk the declared source roots, excluding verification files. */
const sourceFiles = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === '__tests__') return [];
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return entry.name.endsWith('.ts') &&
      !/\.(?:test|spec)\.ts$/.test(entry.name)
      ? [path]
      : [];
  });

/** Resolve local imports, including directory entry points and type-only edges. */
const resolveImport = (source: string, specifier: string): string | null => {
  const base = specifier.startsWith('@/schema-form/')
    ? resolve(CORE, '..', specifier.slice('@/schema-form/'.length))
    : specifier.startsWith('.')
      ? resolve(dirname(source), specifier)
      : null;
  if (!base) return null;
  if (existsSync(`${base}.ts`)) return `${base}.ts`;
  if (existsSync(join(base, 'index.ts'))) return join(base, 'index.ts');
  return existsSync(base) ? base : null;
};

/** Index engine re-exports by their public name and resolved source module. */
const ENGINE_NAME_ORIGIN = (() => {
  const entry = join(CORE, 'engine', 'index.ts');
  const syntax = ts.createSourceFile(
    entry,
    readFileSync(entry, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  const origins = new Map<string, string>();
  for (const statement of syntax.statements) {
    if (
      !ts.isExportDeclaration(statement) ||
      !statement.exportClause ||
      !ts.isNamedExports(statement.exportClause) ||
      !statement.moduleSpecifier ||
      !ts.isStringLiteral(statement.moduleSpecifier)
    )
      continue;
    const origin = resolveImport(entry, statement.moduleSpecifier.text);
    if (!origin) continue;
    for (const exportSpecifier of statement.exportClause.elements)
      origins.set(exportSpecifier.name.text, origin);
  }
  return origins;
})();

/** Permit bindings to use only lower engine entries and engine-owned types. */
const bindingMayUse = (name: string): boolean => {
  const origin = ENGINE_NAME_ORIGIN.get(name);
  if (!origin) return false;
  return (
    origin.startsWith(join(CORE, 'engine', 'foundations', 'types') + sep) ||
    origin === join(CORE, 'engine', 'foundations', 'utils', 'parse', 'readAcceptedValue.ts') ||
    [
      'structures/blueprint',
      'structures/record',
      'processes/compile',
      'processes/dispatch',
      'processes/validate',
    ].some(
      (entry) => origin === join(CORE, 'engine', entry, 'index.ts'),
    )
  );
};

/** Parse static imports and re-exports rather than matching comments or strings. */
const importsIn = (source: string): Edge[] => {
  const text = readFileSync(source, 'utf8');
  const syntax = ts.createSourceFile(
    source,
    text,
    ts.ScriptTarget.Latest,
    true,
  );
  return syntax.statements.flatMap((statement) => {
    if (
      (!ts.isImportDeclaration(statement) &&
        !ts.isExportDeclaration(statement)) ||
      !statement.moduleSpecifier ||
      !ts.isStringLiteral(statement.moduleSpecifier)
    )
      return [];
    const specifier = statement.moduleSpecifier.text;
    const target = resolveImport(source, specifier) ?? specifier;
    const bindings = ts.isImportDeclaration(statement)
      ? statement.importClause?.namedBindings
      : statement.exportClause;
    const names =
      bindings && (ts.isNamedImports(bindings) || ts.isNamedExports(bindings))
        ? bindings.elements.map(
            ({ propertyName, name }) => (propertyName ?? name).text,
          )
        : ['*'];
    if (
      ts.isImportDeclaration(statement) &&
      statement.importClause?.name &&
      names[0] !== '*'
    )
      names.unshift('*');
    return [{ source, target, specifier, names }];
  });
};

/** Classify by the first new-fractal path segment. */
const owner = (file: string): string | null => {
  const path = relative(CORE, file);
  return FRACTALS.find((name) => path.startsWith(name + sep)) ?? null;
};

const files = FRACTALS.flatMap((name) => sourceFiles(join(CORE, name)));
const edges = files.flatMap(importsIn);

describe('NODE-016 and NODE-045 dependency direction', () => {
  it('REACT-009 binding organ depends only on its owner and lower core entry points', () => {
    const binding = join(CORE, 'surface', 'utils', 'binding') + sep;
    const bindings = files.filter((file) => file.startsWith(binding));
    expect(bindings.length).toBeGreaterThanOrEqual(7);
    const engineEntry = join(CORE, 'engine', 'index.ts');
    const forbidden = edges.filter(
      ({ source, target, specifier, names }) =>
        source.startsWith(binding) &&
        !specifier.startsWith('@/schema-form/') &&
        owner(target) !== 'surface' &&
        (target === engineEntry
          ? names.some((name) => !bindingMayUse(name))
          : !target.startsWith(join(CORE, 'engine', 'foundations', 'types') + sep) &&
            !target.startsWith(join(CORE, '..', 'types') + sep) &&
            target !== join(CORE, '..', 'errors', 'index.ts') &&
            target !== '@winglet/common-utils/filter' &&
            !target.startsWith('@aileron/')),
    );
    expect(forbidden.map(({ specifier }) => specifier)).toEqual([]);
  });

  it('reads every non-test TypeScript file in the declared fractals', () => {
    for (const name of FRACTALS)
      expect(files.some((file) => owner(file) === name)).toBe(true);
    for (const nested of [
      'engine/structures/record/types/runtime.ts',
      'surface/utils/guards.ts',
      'engine/processes/calculate/processes/settle/commit/utils/applyCommitRules.ts',
      'engine/structures/record/behaviors/utils/options/getStaticChoices.ts',
    ])
      expect(files).toContain(join(CORE, ...nested.split('/')));
    expect(files).not.toContainEqual(expect.stringContaining('__tests__'));
  });

  it('includes type-only imports and export-from edges in the parsed graph', () => {
    expect(
      edges.some(
        ({ source, specifier }) =>
          source.endsWith(`${sep}record${sep}types${sep}runtime.ts`) &&
          specifier === '../../blueprint',
      ),
    ).toBe(true);
    expect(
      edges.some(
        ({ source, specifier }) =>
          source.endsWith(`${sep}surface${sep}index.ts`) &&
          specifier === './type',
      ),
    ).toBe(true);
  });

  it('orders imports and type imports from blueprint through surface', () => {
    const reversed = edges.filter(({ source, target }) => {
      const from = owner(source);
      const to = owner(target);
      return from && to && from !== to && ORDER[from] <= ORDER[to];
    });
    expect(
      reversed.map(
        ({ source, specifier }) => `${relative(CORE, source)} -> ${specifier}`,
      ),
    ).toEqual([]);
  });

  it('keeps engine dependencies flowing from processes through structures to foundations', () => {
    const areas = ['foundations', 'structures', 'processes'];
    const area = (file: string) =>
      areas.indexOf(relative(join(CORE, 'engine'), file).split(sep)[0]);
    const placed = sourceFiles(join(CORE, 'engine'))
      .flatMap(importsIn)
      .filter(({ source, target }) => area(source) >= 0 && area(target) >= 0);
    for (const index of areas.keys())
      expect(placed.some(({ source }) => area(source) === index)).toBe(true);
    expect(
      placed
        .filter(({ source, target }) => area(source) < area(target))
        .map(({ source, specifier }) => `${relative(CORE, source)} -> ${specifier}`),
    ).toEqual([]);
  });

  it('keeps the timing policy independent of validation-domain modules', () => {
    const timing = 'engine/processes/validate/utils/validationScheduling';
    expect(files.some((file) => owner(file) === timing)).toBe(true);
    expect(
      edges.filter(
        ({ source, target }) =>
          owner(source) === timing &&
          owner(target) !== null &&
          owner(target) !== timing,
      ),
    ).toEqual([]);
  });

  it('blocks record imports of settle, surface, write, validation, and app/plugin', () => {
    const forbidden = edges.filter(
      ({ source, target, specifier }) =>
        owner(source) === 'engine/structures/record' &&
        /(?:^|\/)(?:processes|settle|FieldNode|dispatch|write|surface|validation|validate|calculate)(?:\/|$)|(?:^|\/)app\/plugin(?:\/|$)/.test(
          `${target} ${specifier}`,
        ),
    );
    expect(
      forbidden.map(
        ({ source, specifier }) => `${relative(CORE, source)} -> ${specifier}`,
      ),
    ).toEqual([]);
  });

  it('keeps the record independent of the rows and the navigation it publishes', () => {
    const record = join(CORE, 'engine', 'structures', 'record');
    const part = (file: string) =>
      ['behaviors', 'navigation'].find((name) =>
        file.startsWith(join(record, name) + sep),
      ) ?? null;
    const published = edges.filter(
      ({ source, target }) =>
        owner(source) === 'engine/structures/record' &&
        part(target) !== null &&
        part(source) !== part(target),
    );
    expect(published.length).toBeGreaterThan(0);
    expect(
      published
        .filter(({ source }) => source !== join(record, 'index.ts'))
        .map(({ source, specifier }) => `${relative(CORE, source)} -> ${specifier}`),
    ).toEqual([]);
  });

  it('keeps the calculation from reading the authored blueprint behind its input', () => {
    const calculate = join(CORE, 'engine', 'processes', 'calculate');
    // attachEngineBinding hands the builder's result to the calculator, so it alone in prepare imports the builder.
    const builders = ['buildGraphInput', 'attachEngineBinding'].map((name) => join(calculate, 'processes', 'prepare', 'utils', name));
    const groups = ['structures/graph', 'structures/state', 'processes/settle', 'processes/translate', 'processes/prepare']
      .map((name) => sourceFiles(join(calculate, name)).filter((file) => !builders.some((builder) => file.startsWith(builder))));
    for (const group of groups) expect(group.length).toBeGreaterThan(0);
    const reads = groups.flat().flatMap((file) => {
      const syntax = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
      const found: string[] = [];
      const visit = (node: ts.Node): void => {
        const name =
          ts.isPropertyAccessExpression(node) ? node.name
          : ts.isElementAccessExpression(node) ? node.argumentExpression
          : ts.isBindingElement(node) && ts.isObjectBindingPattern(node.parent) ? (node.propertyName ?? node.name)
          : undefined;
        const key = name && ts.isComputedPropertyName(name) ? name.expression : name;
        if (key && (ts.isIdentifier(key) || ts.isStringLiteralLike(key)) && key.text === 'authored')
          found.push(`${relative(CORE, file)}:${syntax.getLineAndCharacterOfPosition(node.getStart()).line + 1}`);
        ts.forEachChild(node, visit);
      };
      visit(syntax);
      const readers = importsIn(file)
        .filter(({ target, names }) => {
          const path = target.split(sep).join('/');
          return /\/(?:readOwnDeclarations|authoredFacts)\.ts$|\/reflect\/utils\/schema\/|\/prepare\/utils\/buildGraphInput(?:\/|\.ts$)/.test(path)
            || (path.endsWith('/reflect/index.ts') && names.some((name) => name === 'readEffectiveSchema' || name === '*'));
        })
        .map(({ specifier }) => `${relative(CORE, file)} -> ${specifier}`);
      return [...found, ...readers];
    });
    expect(reads).toEqual([]);
  });

  it('crosses sibling fractals only through their index.ts entry points', () => {
    const direct = edges.filter(({ source, target }) => {
      const from = owner(source);
      const to = owner(target);
      if (!from || !to) return false;
      return from !== to && target !== join(CORE, to, 'index.ts');
    });
    expect(
      direct.map(
        ({ source, specifier }) => `${relative(CORE, source)} -> ${specifier}`,
      ),
    ).toEqual([]);
  });

  it('surface reaches engine only through engine/index.ts', () => {
    const surfaceRoot = join(CORE, 'surface') + sep;
    const engineRoot = join(CORE, 'engine') + sep;
    const direct = edges.filter(
      ({ source, target }) =>
        source.startsWith(surfaceRoot) &&
        target.startsWith(engineRoot) &&
        target !== join(CORE, 'engine', 'index.ts'),
    );
    expect(
      direct.map(
        ({ source, specifier }) => `${relative(CORE, source)} -> ${specifier}`,
      ),
    ).toEqual([]);
  });

  it('engine source files never import the engine barrel, core barrel or surface', () => {
    const engineFiles = sourceFiles(join(CORE, 'engine'));
    expect(engineFiles).toContain(join(CORE, 'engine', 'index.ts'));
    const forbidden = engineFiles
      .flatMap(importsIn)
      .filter(
        ({ target }) =>
          target === join(CORE, 'engine', 'index.ts') ||
          target === join(CORE, 'index.ts') ||
          target.startsWith(join(CORE, 'surface') + sep),
      );
    expect(
      forbidden.map(
        ({ source, specifier }) => `${relative(CORE, source)} -> ${specifier}`,
      ),
    ).toEqual([]);
  });

  it('keeps shared controls interpretation independent of settle orchestration types', () => {
    const controlsRoot =
      join(CORE, 'engine', 'processes', 'calculate', 'utils', 'controls') + sep;
    const direct = edges.filter(
      ({ source, target }) =>
        source.startsWith(controlsRoot) &&
        target === join(CORE, 'engine', 'processes', 'calculate', 'type.ts'),
    );
    expect(
      direct.map(
        ({ source, specifier }) => `${relative(CORE, source)} -> ${specifier}`,
      ),
    ).toEqual([]);
  });
});
