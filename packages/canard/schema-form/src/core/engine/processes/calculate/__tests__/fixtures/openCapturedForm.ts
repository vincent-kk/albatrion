import {
  compileForm,
  createEngineState,
} from '../../processes/settle/operate/utils/__tests__/fixtures/createEngineState';
import { operate } from '../../processes/settle/operate/utils/operate';
import type { CompiledGraph } from '../../structures/graph/types/compiledGraph';
import type { EngineState } from '../../structures/state/types/engineState';
import type { State } from '../../structures/state/types/state';

const NUMBER = { type: 'number' };
/**
 * A form that keeps something of every kind: a condition with its selection, a formula, undeclared keys, own records and
 * a row without a field.
 */
const SCHEMA = {
  type: 'object',
  properties: {
    on: NUMBER,
    o: { type: 'object', properties: { a: NUMBER } },
    rows: { type: 'array' },
    next: { type: 'number', controls: { derived: '../on + 1' } },
  },
  allOf: [
    { controls: { active: '/on === 1' }, properties: { b: NUMBER } },
  ],
};
const VALUE = { on: 1, o: { a: 1, z: { count: 1 } }, rows: [{ heap: [1] }] };

/** A form that settled, and its state. */
export type OpenedForm = EngineState & { readonly state: State };

/**
 * Compile a schema the engine serves.
 * @param schema - The schema.
 * @returns The compiled form.
 */
export const compile = (schema: object): CompiledGraph =>
  compileForm(schema as Parameters<typeof compileForm>[0]);

/**
 * Open a form with something of every kind that an undone input could leave.
 * @param compiled - The compiled form; the one with everything by default.
 * @param value - What it loads.
 * @returns The form after its first input.
 */
export function openCapturedForm(
  compiled: CompiledGraph = compile(SCHEMA),
  value: object = VALUE,
): OpenedForm {
  const engineState = createEngineState(compiled);
  operate(
    engineState,
    { context: undefined, initialData: undefined },
    { kind: 'load', scope: 'mount', value },
  );
  if (!engineState.state) throw new Error('no form');
  return engineState as OpenedForm;
}

/**
 * Find where a stored object has a key.
 * @param form - The form.
 * @param key - The key.
 * @returns The address slot of the first record with it.
 */
export const findSlot = ({ state }: OpenedForm, key: string): number =>
  state.stored.findIndex((value) => Object.keys(value ?? {}).includes(key));

/**
 * Find a field, a condition or a formula by its place in the schema.
 * @param form - The form.
 * @param matches - Tells the occurrence by its number.
 * @returns The first that matches.
 * @throws Error when there is none, so that no check runs without its subject.
 */
export function findOccurrence(
  { state }: OpenedForm,
  matches: (id: number) => boolean,
): number {
  const id = state.kind.findIndex((_, at) => matches(at));
  if (id < 0) throw new Error('no such occurrence');
  return id;
}
