import {
  ARRAY,
  OBJECT,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { InputField } from '../readInjectionInput/readInjectionInputKeys';

/**
 * Resolve one typed layout coordinate, independent of membership.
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
