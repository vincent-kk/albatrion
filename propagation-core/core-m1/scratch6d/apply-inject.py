# Probe 6d item 3, controls.injectTo: patch for engine.ts, p5/compileBlueprint.mts and p5/entries.mts (applied once).
import sys
D = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/core-m1/'

def patch(path, pairs):
    s = open(D + path).read()
    for old, new in pairs:
        if s.count(old) != 1:
            sys.exit(f'{path}: {s.count(old)} matches for {old[:60]!r}')
        s = s.replace(old, new)
    open(D + path, 'w').write(s)

patch('engine.ts', [
("""        out = this.tmpl[id].inject[this.local[id]]!(this.outAt(id), { dataPath: this.pathOf(id) });""",
"""        // Probe 6d: the occurrence and the form ride along so that the edge builds the handler context from this view.
        out = this.tmpl[id].inject[this.local[id]]!(this.outAt(id), { dataPath: this.pathOf(id), occurrence: id, form: this });"""),
("""      if (refused) unsupported(`injectTo target missing from ${this.pathOf(id)}`);
      for (const e of entries) writes.push(e);""",
"""      // Probe 6d (MODEL injectTo: "An address that resolves to no declared field ... refuses the whole return: all its
      // entries are discarded and one INJECT_TARGET_MISSING report names the returned address and the firing field;
      // other handlers' writes proceed"): the refusal is recorded for the edge and the layer goes on.
      if (refused) {
        this.injectRefusals.push(id, refusedAddress);
        continue;
      }
      for (const e of entries) writes.push(e);"""),
("""        const target = this.resolveTarget(id, address);
        if (target < 0) {
          refused = true;
          break;
        }""",
"""        const target = this.resolveTarget(id, address);
        if (target < 0) {
          refused = true;
          refusedAddress = address;
          break;
        }"""),
("""      const entries: unknown[] = [];
      let refused = false;""",
"""      const entries: unknown[] = [];
      let refused = false;
      let refusedAddress = '';"""),
("""  private injectLayer(): boolean {""",
"""  /** Probe 6d: refused handler returns of the operation, as (firing occurrence, returned address) pairs; the edge clears it. */
  injectRefusals: unknown[] = [];

  private injectLayer(): boolean {"""),
])

patch('p5/compileBlueprint.mts', [
("""const SLICE_CONTROLS = ['derived', 'visible', 'readOnly', 'disabled', 'active', 'discriminator', 'resetInteraction'];""",
"""const SLICE_CONTROLS = ['derived', 'visible', 'readOnly', 'disabled', 'active', 'discriminator', 'resetInteraction', 'injectTo'];"""),
("""    for (const decl of own) {
      const value = decl.schema?.controls?.resetInteraction;""",
"""    // Probe 6d (MODEL injectTo; collectAttachments.ts:32-50): an own declaration's `injectTo` attaches its handler, a
    // function as authored or a string the Blueprint compiled (readInjectHandler.ts). A fragment's handler applies to the
    // children it declares (not built: named), and the core holds one handler per occurrence (a second is named).
    for (const decl of own) {
      const authored = decl.schema?.controls?.injectTo;
      if (authored === undefined) continue;
      if (decl.scope === 'fragment') unsupported(`fragment control injectTo at ${pointer || '/'}`);
      if (bundle.inject) unsupported(`several injectTo at ${pointer || '/'}`);
      bundle.inject = { authored, schemaPath: `${decl.schemaPath}/controls/injectTo`, reporting: { id: decl.id, order: decl.order }, expression: undefined, id };
      injectBundles.push(bundle);
    }
    for (const decl of own) {
      const value = decl.schema?.controls?.resetInteraction;"""),
("""    } else if (e.key === 'resetInteraction') {""",
"""    } else if (e.key === 'injectTo') {
      const inject = bundles[host].inject;
      if (!inject || inject.schemaPath !== e.schemaPath) unsupported(`expression key ${e.key}`);
      inject.expression = e;
    } else if (e.key === 'resetInteraction') {"""),
("""  // Probe 6b, gate.active: one gate occurrence per authored condition and host (BlueprintGate.schemaPath; the host is""",
"""  // Probe 6d: bind each attached handler at its occurrence; the call goes through the entries' binding (`injects.call`,
  // which builds the handler context of MODEL injectTo from the firing view) and a throw is recorded as the
  // occurrence's failure (invokeInject.ts:64-78: ExpressionThrew, "Derive expression failed at <control path>").
  for (const b of injectBundles) {
    const { authored, expression, schemaPath, reporting, id: at } = b.inject;
    const handler = readInjectHandler(authored, expression);
    if (!handler) continue;
    g.inject[at] = (value: unknown, ctx: any) => watched(
      { key: `inject\\u0000${schemaPath}\\u0000${ctx.dataPath}`, code: 'expression', message: `Derive expression failed at ${schemaPath}`, pointer: ctx.dataPath, declaration: schemaPath, reporting },
      () => injects.call!(handler, value, ctx, schemaPath),
    );
  }
  // Probe 6b, gate.active: one gate occurrence per authored condition and host (BlueprintGate.schemaPath; the host is"""),
("""  const declById = new Map<number, any>();""",
"""  const declById = new Map<number, any>();
  const injectBundles: any[] = [];"""),
("""/** Probe 6d: set while compiling a blueprint when some field attaches a resetInteraction predicate. */""",
"""/** Probe 6d: the entries' handler invocation, bound per operation like the guard (compiled graphs are shared). */
export const injects: { call?: (handler: any, value: unknown, ctx: any, schemaPath: string) => unknown } = {};
const { readInjectHandler } = await import(`${E}/settle/solve/utils/view/readInjectHandler.ts`);

/** Probe 6d: set while compiling a blueprint when some field attaches a resetInteraction predicate. */"""),
])

patch('p5/entries.mts', [
("""  const sink = state.failures;
  if (!sink?.size) return [];""",
"""  const sink = state.failures;
  if (!sink?.size) return handlerReports(state);"""),
("""  setGuardRuntime(runtime);
  const sink = (failures.sink = new Map());""",
"""  setGuardRuntime(runtime);
  const sink = (failures.sink = new Map());
  // Probe 6d: handlers that fire during this load see the form context and refuse public writes (bindHandlers).
  const scope: any = { context };
  bindHandlers(scope);
  runtime.refuseSettlementCallbackWrite = (path: string) => {
    if (scope.handlerActive === undefined) return false;
    (scope.callbackRefusals ??= []).push({ kind: 'handlerWriteRefused', path, rule: { schemaPath: scope.handlerActive } });
    return true;
  };"""),
("""  state.readField = (id: number) => readingOf(state, id);""",
"""  state.readField = (id: number) => readingOf(state, id);
  state.callbackRefusals = scope.callbackRefusals;
  bindHandlers(state);"""),
("""import { compileBlueprint, counters, selectionBundle, selectionKey, requiredUnder, setGuardRuntime, failures, type Compiled } from './compileBlueprint.mts';""",
"""import { compileBlueprint, counters, selectionBundle, selectionKey, requiredUnder, setGuardRuntime, failures, injects, type Compiled } from './compileBlueprint.mts';"""),
("""const { compareDeclarationFailures } = await import(""",
"""const { isolateHandlerContext } = await import(`${E}/settle/react/utils/injects/isolateHandlerContext.ts`);

/**
 * Probe 6d (MODEL injectTo: "A firing handler receives that input and a context with dataPath, schemaPath, jsonSchema,
 * parentValue, parentJSONSchema, rootValue, rootJSONSchema and context, all from the same x"; readHandlerContext.ts and
 * invokeInject.ts:43-50 for the shape and the copies): the core calls the handler while the layer's view is its solved
 * state, so the values are read from it. While the handler runs, a public write is refused with the handler warning
 * (MODEL: "A public write issued from inside a handler ... is refused with the same warning").
 */
function bindHandlers(state: { context: unknown; handlerActive?: string }): void {
  injects.call = (handler, value, ctx, schemaPath) => {
    const form = ctx.form;
    const id: number = ctx.occurrence;
    const up = form.parent[id];
    const schemaOf = (x: number) => cbOf(form, x).bundles[form.local[x]].effectiveSchema.schema;
    const context = {
      dataPath: ctx.dataPath,
      schemaPath: cbOf(form, id).bundles[form.local[id]].template.schemaPath,
      jsonSchema: schemaOf(id),
      parentValue: up >= 0 ? form.outAt(up) : null,
      parentJSONSchema: up >= 0 ? schemaOf(up) : null,
      rootValue: form.outAt(0),
      rootJSONSchema: schemaOf(0),
      context: state.context,
    };
    const previous = state.handlerActive;
    state.handlerActive = schemaPath;
    try {
      return handler(copyCallerInput(value), isolateHandlerContext(context));
    } finally {
      state.handlerActive = previous;
    }
  };
}

/**
 * Probe 6d: the handler refusals of the operation: writes refused inside a handler (recordOperationReports.ts:51-71,
 * `handlerWriteRefused`) and returns refused for a missing target (invokeInjectLayer.ts:78-94, INJECT_TARGET_MISSING
 * with the returned address, the firing field and the control's schema path), one per firing occurrence, the latest.
 */
function handlerReports(state: CoreState): any[] {
  const out: any[] = state.callbackRefusals?.splice(0) ?? [];
  const pairs: unknown[] = state.form.injectRefusals;
  state.form.injectRefusals = [];
  if (!pairs?.length) return out;
  const latest = new Map<number, string>();
  for (let i = 0; i < pairs.length; i += 2) latest.set(pairs[i] as number, pairs[i + 1] as string);
  for (const [id, address] of latest) {
    const b = cbOf(state.form, id).bundles[state.form.local[id]];
    const schemaPath = b.inject?.schemaPath ?? '';
    const dataPath = state.form.pathOf(id);
    out.push({ kind: 'declaration', evaluation: { instance: id, declaration: schemaPath, reportingDeclaration: b.inject?.reporting ?? { id: 0, order: [] }, occurrence: instancePath(state.form, id),
      error: new SchemaFormError(FormErrorCode.InjectTargetMissing, `Injection target missing at ${schemaPath}`, { path: address, sourcePath: dataPath, schemaPath, cause: address }) } });
  }
  return out;
}

const { compareDeclarationFailures } = await import("""),
("""  /** Probe 6d: the declaration failures of the operation being run""",
"""  /** Probe 6d: the control path of the handler running now, and the writes refused inside handlers. */
  handlerActive?: string;
  callbackRefusals?: any[];
  /** Probe 6d: the declaration failures of the operation being run"""),
("""  failures.sink = state.failures = new Map();
  form.sourceTouched.length = 0;""",
"""  failures.sink = state.failures = new Map();
  form.injectRefusals.length = 0;
  bindHandlers(state);
  form.sourceTouched.length = 0;"""),
("""  return out.sort(compareDeclarationFailures).map((evaluation) => ({ kind: 'declaration', evaluation }));
}""",
"""  return [...handlerReports(state), ...out.sort(compareDeclarationFailures).map((evaluation) => ({ kind: 'declaration', evaluation }))];
}"""),
("""  runtime.refuseSettlementCallbackWrite = () => false;""",
"""  runtime.refuseSettlementCallbackWrite = (path: string) => {
    if (state.handlerActive === undefined) return false;
    (state.callbackRefusals ??= []).push({ kind: 'handlerWriteRefused', path, rule: { schemaPath: state.handlerActive } });
    return true;
  };"""),
])
print('ok')
