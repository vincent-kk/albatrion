/**
 * The package entry point defines the consumer surface; this test reads it without importing it.
 * Alias resolution and unqualified type text keep the snapshot independent of internal file locations.
 */
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { expect, it } from 'vitest';

/** Package root located relative to this test rather than a particular checkout. */
const packageRoot = fileURLToPath(new URL('../../', import.meta.url));

/**
 * Loads the package's own compiler options without emitting files.
 * @returns Parsed compiler options, preserving package aliases and inherited settings.
 * @throws When the package configuration cannot be read or parsed.
 */
function readCompilerOptions(): ts.CompilerOptions {
  const configPath = join(packageRoot, 'tsconfig.json');
  const config = ts.readConfigFile(configPath, ts.sys.readFile);
  if (config.error)
    throw new Error(
      ts.flattenDiagnosticMessageText(config.error.messageText, '\n'),
    );
  const parsed = ts.parseJsonConfigFileContent(
    config.config,
    ts.sys,
    packageRoot,
  );
  if (parsed.errors.length)
    throw new Error(
      parsed.errors
        .map((error) =>
          ts.flattenDiagnosticMessageText(error.messageText, '\n'),
        )
        .join('\n'),
    );
  return { ...parsed.options, noEmit: true };
}

/** Closing bracket for each opening bracket the type printer emits. */
const CLOSING: Readonly<Record<string, string>> = {
  '(': ')',
  '[': ']',
  '{': '}',
  '<': '>',
};

/**
 * Rewrites printed type text so that the members of every union appear in sorted order.
 * TypeScript prints union members in type creation order, which changes when unrelated code creates a member type first.
 * String literal types are kept whole, so a ` | ` inside one never splits a member.
 * @param text - Type text from `typeToString`, with balanced brackets.
 * @returns The same type text whose union members, at every nesting level, are sorted.
 */
function sortUnionMembers(text: string): string {
  let index = 0;
  const readLevel = (close: string | undefined): string => {
    let output = '';
    let members: string[] = [];
    let member = '';
    const flush = () => {
      members.push(member);
      const leading = members[0].match(/^\s*/)?.[0] ?? '';
      const trailing = member.match(/\s*$/)?.[0] ?? '';
      output +=
        members.length === 1
          ? member
          : leading +
            members
              .map((value) => value.trim())
              .sort()
              .join(' | ') +
            trailing;
      members = [];
      member = '';
    };
    while (index < text.length) {
      if (text.startsWith('=>', index)) {
        flush();
        output += '=>';
        index += 2;
        continue;
      }
      const character = text[index];
      if (character === '"' || character === "'" || character === '`') {
        member += character;
        index += 1;
        while (index < text.length && text[index] !== character) {
          if (text[index] === '\\' && index + 1 < text.length) {
            member += text[index];
            index += 1;
          }
          member += text[index];
          index += 1;
        }
        if (index < text.length) {
          member += character;
          index += 1;
        }
        continue;
      }
      if (character === close) break;
      const closing = CLOSING[character];
      if (closing) {
        index += 1;
        member += character + readLevel(closing) + closing;
        index += 1;
      } else if (text.startsWith(' | ', index)) {
        members.push(member);
        member = '';
        index += 3;
      } else if (character === ';' || character === ',' || character === ':') {
        flush();
        output += character;
        index += 1;
      } else {
        member += character;
        index += 1;
      }
    }
    flush();
    return output;
  };
  return readLevel(undefined);
}

/**
 * Describes a root export using its resolved symbol and path-independent type text.
 * @param exported - Symbol enumerated from the package entry module.
 * @param checker - Checker for the package entry's compiler program.
 * @param entry - Entry source used as the fallback symbol location.
 * @returns One tab-separated name, value/type kind and complete type string.
 */
function describeExport(
  exported: ts.Symbol,
  checker: ts.TypeChecker,
  entry: ts.SourceFile,
): string {
  let symbol = exported;
  while (symbol.flags & ts.SymbolFlags.Alias)
    symbol = checker.getAliasedSymbol(symbol);
  const hasValue = (symbol.flags & ts.SymbolFlags.Value) !== 0;
  const hasType = (symbol.flags & ts.SymbolFlags.Type) !== 0;
  const kind = hasValue ? (hasType ? 'value+type' : 'value') : 'type';
  const type = hasValue
    ? checker.getTypeOfSymbolAtLocation(
        symbol,
        symbol.valueDeclaration ?? entry,
      )
    : checker.getDeclaredTypeOfSymbol(symbol);
  const typeText = checker.typeToString(
    type,
    undefined,
    ts.TypeFormatFlags.NoTruncation,
  );
  return `${exported.getName()}\t${kind}\t${sortUnionMembers(typeText)}`;
}

it('preserves the 101-name package public surface', () => {
  const entryPath = join(packageRoot, 'src/index.ts');
  const program = ts.createProgram([entryPath], readCompilerOptions());
  const checker = program.getTypeChecker();
  const entry = program.getSourceFile(entryPath);
  if (!entry) throw new Error('Package entry source is missing');
  const module = checker.getSymbolAtLocation(entry);
  if (!module) throw new Error('Package entry module symbol is missing');
  const lines = checker
    .getExportsOfModule(module)
    .map((symbol) => describeExport(symbol, checker, entry))
    .sort();
  expect(lines).toHaveLength(101);
  expect(lines.join('\n')).toMatchSnapshot();
}, 60000);

it('keeps a string literal type whole when ordering union members', () => {
  expect(sortUnionMembers('number | "alpha | omega"')).not.toBe(
    sortUnionMembers('"alpha | number | omega"'),
  );
  expect(sortUnionMembers('"alpha | number | omega"')).toBe(
    '"alpha | number | omega"',
  );
  expect(sortUnionMembers('b | a')).toBe(sortUnionMembers('a | b'));
  expect(sortUnionMembers("'it\\'s | x' | a")).toBe(
    sortUnionMembers("a | 'it\\'s | x'"),
  );
  expect(sortUnionMembers("'it\\'s | x' | a")).toContain("'it\\'s | x'");
  expect(sortUnionMembers('{ k: "x | y" | number; }')).toBe(
    sortUnionMembers('{ k: number | "x | y"; }'),
  );
}, 60000);

it('SURFACE-063 adds rebuild with the reset option contract to FormHandle', () => {
  const entryPath = join(packageRoot, 'src/index.ts');
  const program = ts.createProgram([entryPath], readCompilerOptions());
  const checker = program.getTypeChecker();
  const entry = program.getSourceFile(entryPath)!;
  const module = checker.getSymbolAtLocation(entry)!;
  let symbol = checker
    .getExportsOfModule(module)
    .find((value) => value.name === 'FormHandle')!;
  while (symbol.flags & ts.SymbolFlags.Alias)
    symbol = checker.getAliasedSymbol(symbol);
  const handle = checker.getDeclaredTypeOfSymbol(symbol);
  const properties = checker.getPropertiesOfType(handle);
  const reset = properties.find((value) => value.name === 'reset')!;
  const rebuild = properties.find((value) => value.name === 'rebuild');
  expect(rebuild).toBeDefined();
  const describe = (value: ts.Symbol) =>
    checker.typeToString(
      checker.getTypeOfSymbolAtLocation(value, value.valueDeclaration!),
      undefined,
      ts.TypeFormatFlags.NoTruncation,
    );
  expect(describe(rebuild!)).toBe(describe(reset));
  expect(properties.map((value) => value.name).sort()).toMatchSnapshot();
}, 60000);

it('round-3 identifier additions have the approved public string types', () => {
  const entryPath = join(packageRoot, 'src/index.ts');
  const program = ts.createProgram([entryPath], readCompilerOptions());
  const checker = program.getTypeChecker();
  const entry = program.getSourceFile(entryPath)!;
  const module = checker.getSymbolAtLocation(entry)!;
  const additions = [
    ['FieldInputProps', 'inputId'],
    ['FieldRendererProps', 'labelId'],
  ].map(([name, member]) => {
    let symbol = checker
      .getExportsOfModule(module)
      .find((value) => value.name === name)!;
    while (symbol.flags & ts.SymbolFlags.Alias)
      symbol = checker.getAliasedSymbol(symbol);
    const property = checker.getPropertyOfType(
      checker.getDeclaredTypeOfSymbol(symbol),
      member,
    )!;
    expect(property, name + '.' + member).toBeDefined();
    return (
      name +
      '.' +
      member +
      ': ' +
      checker.typeToString(checker.getTypeOfSymbolAtLocation(property, entry))
    );
  });
  expect(additions).toMatchSnapshot();
}, 60000);
