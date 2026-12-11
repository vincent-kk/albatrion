function isEmptyObject(v: unknown): boolean {
  for (const _ in v as object) return false;
  return true;
}

/** Same keys with `same` values: the earlier output object is kept. */
function shallowSame(a: unknown, b: unknown): boolean {
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a as object);
  if (ka.length !== Object.keys(b as object).length) return false;
  for (const k of ka) if (!(k in (b as object)) || !same((a as any)[k], (b as any)[k])) return false;
  return true;
}

/** A plain object value: the only source an object field reads keys from. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

const EMPTY: Record<string, unknown> = Object.freeze({}) as Record<string, unknown>;

/** Harness surface (`ScenarioEngine`). */
export const probeEngine = {
  create(schema: unknown, initialValue: unknown, context?: Readonly<Record<string, unknown>>): ProbeNode {
    const form = new Form(compile(schema as Record<string, unknown>), initialValue, context);
    return form.node(0);
  },
  setContext(root: ProbeNode, context: Readonly<Record<string, unknown>>) {
    (root as unknown as { form: Form }).form.setContext(context);
  },
};

/** The same surface with the graph cache disabled: every `create` compiles the schema. */
export const probeEngineUncached = {
  ...probeEngine,
  create(schema: unknown, initialValue: unknown, context?: Readonly<Record<string, unknown>>): ProbeNode {
    const form = new Form(compileGraph(schema as Record<string, unknown>), initialValue, context);
    return form.node(0);
  },
};
