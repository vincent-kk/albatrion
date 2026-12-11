// Payment 1: the router of probe 6 with the plain-form scope decided from FormInput. P1_ARM=new sends plain roots to
// the contract path (pay-1/settle/entries: engine.operate and publishOperationOutcome); P1_ARM=old sends the same
// roots to probe 6's edge (p5/entries.mts). A root is plain when its form options are off, the contract engine accepts
// its FormInput and probe 6's compileBlueprint accepts its Blueprint (so both arms serve the same roots).
// Probe 6 replacement of `settle/entries/index.ts` for the Vitest route (p6/plugin.mts maps the specifier './entries'
// of settle/index.ts to this file). Each root is routed once, at its first mount (attach), by `unsupportedFeature`:
// null sends the root to the core (p5/entries.mts) for its whole life; a feature name sends it, whole and for its
// whole life, to the product's own entries (imported under their absolute path, which the plugin leaves alone).
// A core root never falls back to the product: an operation the core entries do not implement throws a named
// CoreOperationNotImplemented error. Instrumentation: globalThis.__p6 (read by p6/setup.mts).
import * as product from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/settle/entries/index.ts';
import * as oldEdge from '../core-m1/p5/entries.mts';
import * as newPath from '../settle/entries/index.ts';
import { describeBlueprint } from '../settle/blueprintInput/index.ts';
import { createPropagationEngine } from '../settle/propagation/index.ts';
const core: any = process.env.P1_ARM === 'old' ? oldEdge : newPath;
import { compileBlueprint } from '../core-m1/p5/compileBlueprint.mts';
import { appendFileSync } from 'node:fs';

type Engine = 'core' | 'product';
interface Route { readonly engine: Engine; readonly feature: string | null }

/** Counts of one scope (a test or a whole file). */
export interface Scope {
  attached: number;
  core: number;
  product: number;
  features: Record<string, number>;
  /** Roots that received an entry call in this scope, by engine (a test's roots). */
  touchedCore: number;
  touchedProduct: number;
  touched: WeakSet<object>;
  opNotImplemented: Record<string, number>;
  /** Entry calls for a root that was never mounted (no route): sent to the product, counted. */
  unrouted: number;
  /** Must stay 0: a routed root whose settlement state belongs to the other engine. */
  switched: number;
}

export const newScope = (): Scope => ({
  attached: 0, core: 0, product: 0, features: {}, touchedCore: 0, touchedProduct: 0, touched: new WeakSet(),
  opNotImplemented: {}, unrouted: 0, switched: 0,
});

const g: { file: Scope; test: Scope | null } = ((globalThis as any).__p6 ??= { file: newScope(), test: null });
const routes = new WeakMap<object, Route>();

export class CoreOperationNotImplemented extends Error {
  constructor(readonly operation: string, cause?: unknown) {
    super(`core: operation not implemented: ${operation}${cause instanceof Error ? ` (${cause.message})` : ''}`);
    this.name = 'CoreOperationNotImplemented';
  }
}

/** Stable short name of the first feature of a blueprint (or form option) the core cannot take, null when none. */
const decisions = new WeakMap<object, string | null>();
export function unsupportedFeature(root: any): string | null {
  const runtime = root.runtime;
  if (runtime.disableAutomaticWrites) return 'disableAutomaticWrites';
  if (runtime.unsetOnInactive) return 'unsetOnInactive';
  const blueprint = runtime.blueprint;
  if (decisions.has(blueprint)) return decisions.get(blueprint)!;
  let feature: string | null;
  try {
    const engine: any = createPropagationEngine(describeBlueprint(blueprint), { initialData: undefined, context: {} });
    feature = 'unsupported' in engine ? `contract:${engine.unsupported}` : null;
    if (feature === null) {
      const compiled: any = compileBlueprint(blueprint);
      if (compiled.hasArray) feature = 'old:array';
    }
  } catch (error) {
    feature = `old:${featureName(error instanceof Error ? error.message : String(error))}`;
  }
  decisions.set(blueprint, feature);
  return feature;
}

const KIND_NAMES: Record<string, string> = { array: 'array', union: 'union', virtual: 'virtualGroup' };

/** Maps compileBlueprint's and the core's "unsupported: ..." messages to short names; other errors are `compileError`. */
function featureName(message: string): string {
  const m = /^unsupported: (.*)$/.exec(message);
  if (!m) return `compileError:${message.slice(0, 40)}`;
  const text = m[1];
  const at = text.replace(/ at .*$/, '');
  if (KIND_NAMES[at]) return KIND_NAMES[at];
  const control = /^control (\S+)/.exec(text);
  if (control) return `controls.${control[1]}`;
  const option = /^(options\.\S+)/.exec(text);
  if (option) return option[1];
  const key = /^expression key (\S+)/.exec(text);
  if (key) return `expression.${key[1]}`;
  if (['if', 'oneOf', 'anyOf', 'allOf', '$ref', 'items', 'prefixItems'].includes(at)) return at === 'prefixItems' ? 'tuple' : at === '$ref' ? 'ref' : at;
  const table: [RegExp, string][] = [
    [/^gate loop/, 'gateLoop'], [/^gate facets/, 'gateFacets'], [/^gate edge/, 'gateEdge'], [/^gate expression/, 'gateExpression'], [/^active on the root/, 'rootActive'],
    [/^whole-host if/, 'wholeHostIf'], [/^discriminator property/, 'discriminatorProperty'], [/^if name/, 'ifName'],
    [/^recursive reference/, 'recursiveRef'],
    [/^literal kind evidence/, 'literalKind'], [/^several \S+ expressions/, 'severalFlagExpressions'], [/^fragment control/, 'fragmentControl'],
    [/^templates/, 'itemTemplates'], [/^gate (\S+)/, 'gate'], [/^childActive/, 'childActive'], [/^inherited/, 'inherited'], [/^declaration context/, 'declarationContext'], [/^untyped/, 'untyped'],
    [/^no type/, 'noType'], [/^type (\S+)/, 'type'], [/^scalar union/, 'scalarUnion'], [/^nullable object/, 'nullableObject'],
    [/^terminal object/, 'terminalObject'], [/^array-valued type/, 'typeList'], [/^container default/, 'containerDefault'],
    [/^several bindings/, 'severalBindings'], [/^expression host/, 'expressionHost'], [/^context pointer/, 'contextPointer'],
    [/^nullable array/, 'nullableArray'], [/^terminal array/, 'terminalArray'], [/^array /, 'arrayForm'],
    [/^dependency/, 'dependency'], [/^derived on a container/, 'derivedContainer'], [/^derived with default/, 'derivedWithDefault'],
  ];
  for (const [re, name] of table) {
    const hit = re.exec(text);
    if (hit) return name === 'gate' ? `gate.${hit[1]}` : name;
  }
  return `core:${text.slice(0, 40)}`;
}

function scopes(): Scope[] {
  return g.test ? [g.file, g.test] : [g.file];
}

function attach(root: any): Route {
  // Item 0: a root that already holds a settlement state at its first routed call was mounted by a test importing the
  // product's entries module directly (settle/entries), which the route cannot intercept: it stays on the product.
  const feature = root.runtime.settlementState !== undefined ? 'mountedOutsideRouter' : unsupportedFeature(root);
  const route: Route = { engine: feature === null ? 'core' : 'product', feature };
  routes.set(root, route);
  // One line per attached root, written at attach (independent of test hooks): the file totals of item 4.
  const log = process.env.P6_LOG;
  if (log) appendFileSync(log, JSON.stringify({ kind: 'root', file: (globalThis as any).expect?.getState?.().testPath, engine: route.engine, feature }) + '\n');
  for (const s of scopes()) {
    s.attached++;
    if (feature === null) s.core++;
    else { s.product++; s.features[feature] = (s.features[feature] ?? 0) + 1; }
  }
  return route;
}

/**
 * The route of a root for an entry call; asserts the root's settlement state belongs to its engine. Part 2, item 0:
 * the route is decided at the root's first entry call of any kind (the product attaches its settlement state lazily
 * at any entry, attachRecordSettlement.ts:13-32), so no entry call reaches an engine without a route. `unrouted`
 * stays as an assertion and must be 0.
 */
function routeOf(root: any): Route {
  const known = routes.get(root);
  const route = known ?? attach(root);
  for (const s of scopes()) {
    if (known === undefined && route === undefined) { s.unrouted++; continue; }
    if (!s.touched.has(root)) {
      s.touched.add(root);
      if (route.engine === 'core') s.touchedCore++;
      else s.touchedProduct++;
    }
    const state = root.runtime?.settlementState;
    if (state !== undefined && (route.engine === 'core') !== ((state as any).form !== undefined || (state as any).engine !== undefined)) s.switched++;
  }
  return route;
}

/** Runs a core entry; its "unsupported: ..." errors become CoreOperationNotImplemented (never a fallback). */
function onCore<T>(operation: string, run: () => T): T {
  try {
    return run();
  } catch (error) {
    if (error instanceof Error && /^unsupported: /.test(error.message)) {
      const name = `${operation}:${error.message.slice(13, 60)}`;
      for (const s of scopes()) s.opNotImplemented[name] = (s.opNotImplemented[name] ?? 0) + 1;
      throw new CoreOperationNotImplemented(operation, error);
    }
    throw error;
  }
}

export const { assertFieldNodeWritable, isMergeWrite } = product;

export function settleFieldNodeMount(root: any, value: unknown, option: any): void {
  const route = routeOf(root);
  if (route.engine === 'product') return product.settleFieldNodeMount(root, value, option);
  return onCore(root.runtime.settlementState ? 'remount' : 'mount', () => core.settleFieldNodeMount(root, value, option));
}

export function settleFieldNodeValue(node: any, input: unknown, option: any, kind: any, lifetime?: any): void {
  const route = routeOf(node.rootNode);
  if (route.engine !== 'core') return product.settleFieldNodeValue(node, input, option, kind, lifetime);
  return onCore('value', () => core.settleFieldNodeValue(node, input, option, kind, lifetime));
}

export function settleFieldNodeContext(root: any, context: any): void {
  const route = routeOf(root);
  if (route.engine !== 'core') return product.settleFieldNodeContext(root, context);
  return onCore('context', () => core.settleFieldNodeContext(root, context));
}

export function settleFieldNodeSubtreeReset(node: any, option: any): void {
  const route = routeOf(node.rootNode);
  if (route.engine !== 'core') return product.settleFieldNodeSubtreeReset(node, option);
  return onCore('subtreeReset', () => core.settleFieldNodeSubtreeReset(node, option));
}

export function settleFieldNodeInteraction(node: any, patch?: any): void {
  const route = routeOf(node.rootNode);
  if (route.engine !== 'core') return product.settleFieldNodeInteraction(node, patch);
  return onCore('interaction', () => core.settleFieldNodeInteraction(node, patch));
}

export function settleFieldNodeFormReset(root: any, value: unknown, option: any): void {
  const route = routeOf(root);
  if (route.engine !== 'core') return product.settleFieldNodeFormReset(root, value, option);
  return onCore('formReset', () => core.settleFieldNodeFormReset(root, value, option));
}

export function settleFieldNodeItems(node: any, edit: any): unknown {
  const route = routeOf(node.rootNode);
  if (route.engine !== 'core') return product.settleFieldNodeItems(node, edit);
  return onCore(`items.${edit?.kind}`, () => core.settleFieldNodeItems(node, edit));
}

// Payment 1: under the trace script (not Vitest), report the routing totals on exit.
if (process.argv[1]?.endsWith('trace-b.mts'))
  process.on('exit', () => {
    const f = g.file;
    console.error(`router arm=${process.env.P1_ARM ?? 'new'} attached=${f.attached} core=${f.core} product=${f.product} features=${JSON.stringify(f.features)} unrouted=${f.unrouted} switched=${f.switched} notImplemented=${JSON.stringify(f.opNotImplemented)}`);
  });
