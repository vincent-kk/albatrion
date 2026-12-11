// Check harness, outside the computing part: the probe surface the differential scripts import by this path
// (`probeEngine`, `ProbeNode`, `createInstrument`, the raw-schema `compile`). The computing part is ./propagation.
import {
  VIRTUAL,
  clearItems,
  createForm,
  findOccurrence,
  insertItem,
  readGroupValue,
  readPath,
  readVerbExtent,
  removeItem,
  resetSubtree,
  runBatch,
  setContext,
  write,
} from './propagation/index';
import type { Form, Instrument } from './propagation/index';
import { finalize } from './propagation/index';
import {
  compile,
  compileGraph,
  setConditionPredicate,
} from './schema/compileSchemaGraph';

export { compile, setConditionPredicate };
export type { Instrument };

const views = new WeakMap<Form, Form>();

/**
 * The form as the scripts read it (`root.form`): its state, whose own keys they enumerate (defects.mts a), with the
 * two queries they call by name, `pathOf` and `node`, answered by the proxy and absent from the state.
 */
function viewOf(form: Form): Form {
  let view = views.get(form);
  if (view === undefined) {
    const queries = new Map<PropertyKey, unknown>([
      ['pathOf', (id: number) => readPath(form, id)],
      ['node', (id: number) => node(form, id)],
    ]);
    view = new Proxy(form, {
      get: (target, key, receiver) =>
        queries.has(key)
          ? queries.get(key)
          : Reflect.get(target, key, receiver),
    });
    views.set(form, view);
  }
  return view;
}

/** The public node of an occurrence, made on first access and kept in the form's `nodes` column. */
function node(form: Form, id: number): ProbeNode {
  const cached = form.nodes[id];
  if (cached instanceof ProbeNode) return cached;
  const made = new ProbeNode(form, id);
  form.nodes[id] = made;
  return made;
}

/** Public node: a view of one occurrence of one form; created on first access. */
export class ProbeNode {
  /** The generation of the occurrence this node was made for; a reused range makes it read as absent. */
  private readonly generation: number;
  constructor(
    readonly state: Form,
    readonly id: number,
  ) {
    this.generation = state.gen[id];
  }
  /** The form state with the scripts' queries (read by the differential scripts as `root.form`). */
  get form(): Form {
    return viewOf(this.state);
  }
  get value(): unknown {
    if (this.state.gen[this.id] !== this.generation) return undefined;
    if (this.state.kind[this.id] === VIRTUAL)
      return readGroupValue(this.state, this.id);
    return this.state.published[this.id];
  }
  get isVisible(): boolean {
    const f = this.state;
    const flag = f.tmpl[this.id].flagOf[f.local[this.id]];
    return flag < 0 ? true : !!f.solved[f.inst[this.id][flag]];
  }
  get isActive(): boolean {
    return (
      this.state.gen[this.id] === this.generation && this.state.live[this.id]
    );
  }
  /** The budget error of the form's last operation: the exhausted loop's member paths, else null. */
  get error(): string[] | null {
    return this.state.error;
  }
  find(path: string): ProbeNode | null {
    const id = findOccurrence(this.state, path);
    return id === null ? null : node(this.state, id);
  }
  setValue(value: unknown): void {
    if (this.state.gen[this.id] !== this.generation) return;
    write(this.state, this.id, value);
  }
  /** A write with automatic writes off for this input. */
  setValueManual(value: unknown): void {
    write(this.state, this.id, value, true);
  }
  resetSubtree(): void {
    resetSubtree(this.state, this.id);
  }
  batch(run: () => void): void {
    runBatch(this.state, run);
  }
  /** The new item's node; null when the operation failed (the instance does not exist). */
  insert(index: number, value: unknown): ProbeNode | null {
    const id = insertItem(this.state, this.id, index, value);
    return id === null ? null : node(this.state, id);
  }
  push(value: unknown): ProbeNode | null {
    const id = insertItem(
      this.state,
      this.id,
      readVerbExtent(this.state, this.id),
      value,
    );
    return id === null ? null : node(this.state, id);
  }
  remove(index: number): void {
    removeItem(this.state, this.id, index);
  }
  pop(): void {
    removeItem(this.state, this.id, readVerbExtent(this.state, this.id) - 1);
  }
  /** Every item leaves; at zero extent the value is kept (MODEL 86). */
  clear(): void {
    clearItems(this.state, this.id);
  }
  /** The refusal code of the last array verb, else null (MODEL 86). */
  get verbRefusal(): string | null {
    return this.state.verbRefusal;
  }
  subscribe(listener: () => void): () => void {
    const list = (this.state.listeners[this.id] ??= []);
    list.push(listener);
    return () => {
      const at = list.indexOf(listener);
      if (at >= 0) list.splice(at, 1);
    };
  }
}

/**
 * Check counters, outside the model: passed to a form at construction by a differential script that prints them.
 * restores and departures count commit-rule applications; producedChanges container outputs changed during Solve;
 * injected effective injection writes; throws expressions that threw; repeats loop sweeps after a changed sweep;
 * extrasSeen stored objects read with undeclared keys; quietChanges local changes that left the output at the path
 * unchanged; groupDefaults default fills that took a group element; waited defaults that waited behind another
 * pending field.
 */
export function createInstrument(): Instrument {
  return {
    restores: 0,
    departures: 0,
    producedChanges: 0,
    injected: 0,
    throws: 0,
    repeats: 0,
    extrasSeen: 0,
    quietChanges: 0,
    groupDefaults: 0,
    waited: 0,
  };
}

/** Harness surface (`ScenarioEngine`). */
export const probeEngine = {
  create(
    schema: unknown,
    initialValue: unknown,
    context?: Readonly<Record<string, unknown>>,
    instrument?: Instrument,
  ): ProbeNode {
    const form = createForm(
      compile(schema as Record<string, unknown>),
      initialValue,
      context,
      instrument,
    );
    return node(form, 0);
  },
  setContext(root: ProbeNode, context: Readonly<Record<string, unknown>>) {
    setContext(root.state, context);
  },
  /** The harness's group write: every member written with 1 inside one batch (as adaptCurrentBundle does). */
  writeBatch(root: ProbeNode, members: readonly ProbeNode[]) {
    root.batch(() => {
      for (const member of members) member.setValue(1);
    });
  },
  /** Delivery is synchronous: nothing is pending after an operation. */
  async settle() {},
};

/** The same surface with the graph cache disabled: every `create` compiles the schema. */
export const probeEngineUncached = {
  ...probeEngine,
  create(
    schema: unknown,
    initialValue: unknown,
    context?: Readonly<Record<string, unknown>>,
    instrument?: Instrument,
  ): ProbeNode {
    const g = compileGraph(
      schema as Record<string, unknown>,
      '',
      0,
      null,
      schema as Record<string, unknown>,
      new Map(),
    );
    finalize(g, false, new Set());
    const form = createForm(g, initialValue, context, instrument);
    return node(form, 0);
  },
};
