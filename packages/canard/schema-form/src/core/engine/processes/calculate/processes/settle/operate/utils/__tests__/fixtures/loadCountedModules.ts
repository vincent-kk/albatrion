import { resolve } from 'node:path';
import ts from 'typescript';
import { createViteServer } from 'vitest/node';

import type * as operations from '../../operate';
import type * as engineStates from './createEngineState';
import type * as closed from './stopClosedInputs';
import type * as recorded from './stopRecordedInputs';

const SOURCE = resolve(__dirname, '../../../../../../../../../..');
const CALCULATE = resolve(__dirname, '../../../../../..');
const IMPORT =
  'import { countCall as __count } from ' +
  JSON.stringify(resolve(__dirname, 'stopInputs.ts')) +
  ';';

/** The modules a check needs, loaded together so that they share the counted engine. */
export type CountedModules = Pick<
  typeof engineStates,
  'compileForm' | 'createEngineState'
> &
  Pick<typeof operations, 'operate'> &
  Pick<typeof recorded, 'stopRecordedInputs'> &
  Pick<typeof closed, 'stopClosedInputs'>;

/**
 * Load the engine once more, with a count at the entry of every function of the calculation: those a module keeps to
 * itself, the callbacks and the closures a compiled form holds included. `countCalculationCalls` replaces exports and
 * sees none of these. The modules a test imports itself stay as they are, so nothing may pass between the two but plain
 * data.
 * @returns The modules of the counted engine.
 */
export async function loadCountedModules(): Promise<CountedModules> {
  const server = await createViteServer({
    configFile: false,
    root: SOURCE,
    logLevel: 'error',
    resolve: { alias: { '@/schema-form': SOURCE } },
    server: { middlewareMode: true, hmr: false, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true },
    plugins: [{ name: 'count-calls', enforce: 'pre', transform: countEntries }],
  });
  try {
    const load = (name: string) =>
      server.ssrLoadModule(resolve(__dirname, name));
    const { compileForm, createEngineState } =
      await load('createEngineState.ts');
    const { operate } = await load('../../operate.ts');
    const { stopRecordedInputs } = await load('stopRecordedInputs.ts');
    const { stopClosedInputs } = await load('stopClosedInputs.ts');
    return {
      compileForm,
      createEngineState,
      operate,
      stopRecordedInputs,
      stopClosedInputs,
    } as CountedModules;
  } finally {
    await server.close();
  }
}

/** Add the count to each function of a module of the calculation, on its own line, so that a stack still names the place. */
function countEntries(code: string, id: string): string | undefined {
  if (!id.startsWith(CALCULATE) || /__(tests|benchmarks)__/.test(id))
    return undefined;
  const file = ts.createSourceFile(id, code, ts.ScriptTarget.ESNext, true);
  const inserts: [at: number, text: string][] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isFunctionLike(node) && 'body' in node && node.body) {
      const body = node.body as ts.Node;
      const count = '__count(' + JSON.stringify(readName(node)) + ')';
      if (ts.isBlock(body)) inserts.push([body.getStart() + 1, count + ';']);
      else
        inserts.push(
          [body.getStart(), '(' + count + ', '],
          [body.getEnd(), ')'],
        );
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  let counted = code;
  // An arrow in the body of an arrow ends where the outer one does; the inner text was added later and goes in first.
  for (const [at, text] of inserts.reverse().sort(([left], [right]) => right - left))
    counted = counted.slice(0, at) + text + counted.slice(at);
  return IMPORT + counted;
}

/** Name a function as its module does; one without a name takes that of the function around it. */
function readName(node: ts.Node): string {
  const { name } = node as ts.NamedDeclaration;
  if (name) return name.getText();
  const { parent } = node;
  if (!parent || ts.isSourceFile(parent)) return 'module';
  if (ts.isVariableDeclaration(parent) || ts.isPropertyAssignment(parent))
    return parent.name.getText();
  let outer = parent;
  while (outer.parent && !ts.isFunctionLike(outer)) outer = outer.parent;
  return (ts.isSourceFile(outer) ? 'module' : readName(outer)) + ' > callback';
}
