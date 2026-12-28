import {
  ARRAY,
  OBJECT,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { InputField } from '../readInjectionInput/readInjectionInputKeys';

/**
 * Resolve one typed layout coordinate, independent of membership. The first declaration of a name is enough: a name it does
 * not give stays in the value of its field, and the installation takes it on by the declaration that applies (`stepInto`).
 * @param field - The declaration of the parent, including an unbound recursive shell.
 * @param kind - The parent's effective container route.
 * @param name - The decoded property name or array position.
 * @returns The typed coordinate and child declaration, or absence when the route gives no field at the step.
 */
export function readInjectionStep(
  field: InputField,
  kind: number,
  name: string,
): readonly [string | number, InputField] | undefined {
  const [graph, local] = field;
  if (kind === OBJECT) {
    const region = graph.propertyRegions?.get(local);
    const layout = region ?? graph;
    const child = layout.childByKey[region ? 0 : local]?.get(name)?.[0];
    return child === undefined ? undefined : [name, [layout, child]];
  }
  if (kind !== ARRAY) return undefined;
  const index = Number(name);
  if (
    index < 0 ||
    index >= 2 ** 32 - 1 ||
    !Number.isInteger(index) ||
    String(index) !== name
  )
    return undefined;
  const item = graph.prefix[local]?.[index] ?? graph.template[local];
  return item && !item.isUndeclared ? [index, [item, 0]] : undefined;
}
