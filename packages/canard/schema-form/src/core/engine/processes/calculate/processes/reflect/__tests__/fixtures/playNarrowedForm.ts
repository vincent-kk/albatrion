import { type FieldNode, buildFieldNodeTree, isFieldNodeDetached, mountFieldNode, setContext } from '../../../../../../../surface';
import { judgeNarrowedTypes, meetTypes } from './judgeNarrowedTypes';
import { type NarrowedForm, type Position, type TypeName, placeField } from './narrowedForms';

/** A mounted form with the field. */
interface OpenedForm {
  readonly root: FieldNode;
  /** Whether opening it reports a conflict of types. */
  readonly isReported: boolean;
  readonly read: () => FieldNode | undefined;
  /** Turn the pieces on and off; tells whether the form reports a conflict of types. */
  readonly turn: (switches: readonly boolean[]) => boolean;
}

/** The types without children, and null. */
const SCALARS: readonly unknown[] = ['number', 'string', 'boolean', 'null'];

const describe = (node: FieldNode | undefined): string =>
  node ? [node.type, node.strategy, [node.schemaType].flat().join()].join('/') : 'no node';

const readShownType = (schema: unknown): string => JSON.stringify((schema as { type?: unknown } | undefined)?.type);

/** Tell whether an error reports conflicts of types and nothing else; a form with the field at several places reports them together. */
const isConflictReport = (error: unknown): boolean => {
  const { errors, details, message } = error as { errors?: unknown[]; details?: { errors?: unknown[] }; message: string };
  const reports = errors ?? details?.errors;
  return reports ? reports.every(isConflictReport) : message.includes('Active declarations conflict');
};

/** Run an input; tell whether it reports a conflict of types. Every other failure is thrown on. */
const reportsConflict = (run: () => void): boolean => {
  try {
    run();
    return false;
  } catch (error) {
    if (isConflictReport(error)) return true;
    throw error;
  }
};

const openForm = (form: NarrowedForm, position: Position, switches: readonly boolean[]): OpenedForm => {
  const { schema, data, path } = placeField(form, position);
  const write = (on: readonly boolean[]) => Object.fromEntries(on.map((isOn, index) => [`on${index}`, isOn]));
  const root = buildFieldNodeTree({ jsonSchema: schema, context: write(switches) } as never) as unknown as FieldNode;
  const isReported = reportsConflict(() => mountFieldNode(root as never, structuredClone(data) as never));
  return {
    root,
    isReported,
    read: () => (root.find(path) as FieldNode | null) ?? undefined,
    turn: (on) => reportsConflict(() => setContext(root as never, write(on) as never)),
  };
};

/** Tell whether a value is one of the types. */
const isOneOf = (value: unknown, types: readonly TypeName[]): boolean => {
  const name = value === null ? 'null' : Array.isArray(value) ? 'array' : (typeof value as TypeName);
  return meetTypes([name], types).length > 0;
};

/**
 * Turn the pieces of a form on and off and compare what it shows with the contracts.
 * @param form - The form.
 * @param position - Where it has the field.
 * @param walk - The switches of each step; the first one opens the form.
 * @returns What the field shows after each step, and every promise that the form broke.
 */
export const playNarrowedForm = (form: NarrowedForm, position: Position, walk: readonly (readonly boolean[])[]) => {
  const broken: string[] = [];
  const shown: string[] = [];
  const opened = openForm(form, position, walk[0]);
  let former: FieldNode | undefined;
  let formerType: string | undefined;
  let wasConflict = false;
  walk.forEach((switches, step) => {
    const isReported = step === 0 ? opened.isReported : opened.turn(switches);
    const { taken, isConflict, staying, left, isWithoutAlternatives, hasPlace, givers, isOpen } = judgeNarrowedTypes(form, switches);
    const node = opened.read();
    const look = describe(node);
    const complain = (what: string) => broken.push(`${what}: ${look} at step ${step} of ${JSON.stringify(walk)}`);
    shown.push([look, readShownType(node?.jsonSchema)].join(' '));
    if (isReported !== (isConflict && !wasConflict)) complain(isReported ? 'reports an unexpected conflict' : 'keeps a conflict to itself');
    wasConflict = isConflict;
    if (!node) {
      complain('shows no field');
      return;
    }
    const inputs = left.filter((name) => name !== 'null');
    if (inputs.length > 0 && hasPlace && !isOpen && meetTypes(inputs, [node.schemaType].flat() as TypeName[]).length === 0) complain(`takes ${inputs.join()} and shows another node`);
    const scalars = ([node.schemaType].flat() as TypeName[]).filter((name) => name !== 'object' && name !== 'array' && name !== 'null');
    const isGiven = givers.some((given) => given.length === scalars.length && meetTypes(given, scalars).length === scalars.length);
    if (scalars.length > 0 && left.some((name) => name !== 'null') && hasPlace && !isOpen && Object.keys(form.literals).length === 0 && !isGiven) complain('shows a place that no declaration gives');
    if (isConflict && node.value !== undefined) complain('has a value in a conflict');
    // What an object or a list keeps, when its type comes back, follows from the wave that read it. The model judges that.
    if (!isConflict && (form.value === null || typeof form.value !== 'object') && isOneOf(form.value, taken) && JSON.stringify(node.value) !== JSON.stringify(form.value)) complain(`lost its value ${JSON.stringify(form.value)}`);
    const fresh = describe(openForm(form, position, switches).read());
    if (fresh !== look) complain(`differs from the form opened anew, ${fresh}`);
    if (isConflict && !isWithoutAlternatives && !isOpen) {
      const alone = describe(openForm(form, position, switches.map((isOn, index) => isOn && (staying.includes(index) || index in form.literals))).read());
      if (alone !== look) complain(`differs from the form without the types that give way, ${alone}`);
    }
    if (former === node && formerType !== node.type && SCALARS.includes(formerType) && SCALARS.includes(node.type)) complain(`was a ${formerType} and is the same node`);
    if (former && former !== node) {
      // A screen mounts the input of another node anew, and the focus is lost.
      if (formerType === node.type) complain('has the same type and is another node');
      if (!isFieldNodeDetached(former as never)) complain('left a node that is not detached');
      const before = JSON.stringify(opened.root.value);
      former.setValue('stale' as never);
      if (JSON.stringify(opened.root.value) !== before) complain('took a value from a node that is gone');
    }
    // The list shows a row that is not there yet, which has no value to choose a place by.
    if (position === 'row' && form.value === undefined) {
      const { items } = opened.root.find('/list')!.jsonSchema as { items?: unknown };
      if (readShownType(items) !== readShownType(node.jsonSchema)) complain(`differs from the row that its list shows, ${readShownType(items)}`);
    }
    former = node;
    formerType = node.type;
  });
  return { broken, shown };
};
