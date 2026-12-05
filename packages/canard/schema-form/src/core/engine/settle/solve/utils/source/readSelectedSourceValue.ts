import type { BlueprintNode, SchemaTypeName } from '../../../../blueprint';
import type { ModelValue } from '../../../types/modelData';
import type { SolveInput } from '../../../types/solve';
import type { FieldSource } from '../../../types/sourceState';
import { readSourceContainer } from '../../../utils/sources/readSourceContainer';
import { rememberCompoundValue } from '../projection/compoundValue/rememberCompoundValue';
import { bindSourceReading } from './readSelectedSourceValue/bindSourceReading';
import { materializeSourceReading } from './readSelectedSourceValue/materializeSourceReading';
import type { SourceReadingIndex } from './readSelectedSourceValue/sourceReading';

/** Binding plans scoped to the register table and the selected source store of one layout. */
const sourceReadings = new WeakMap<
  object,
  WeakMap<SolveInput['sources'], SourceReadingIndex>
>();

/**
 * Read retained content through its only storage home, before interpretation.
 * @param input - Installed sources and stable slot lookup
 * @param source - Bound field with unsplit input or separately held contents
 * @param types - Accepted types of the current field's reading
 * @param includeProperties - Include raw named children for a container read
 * @param layouts - All layouts that may store children at this address
 * @param scope - Register table identifying the current equation layout
 * @returns Raw source with fresh reconstructed arrays and requested objects
 */
export function readSelectedSourceValue(
  input: SolveInput,
  source: FieldSource,
  types: readonly SchemaTypeName[],
  includeProperties: boolean,
  layouts: readonly BlueprintNode[],
  scope: object,
): ModelValue {
  if (source.storage !== 'split' || source.value !== undefined)
    return source.value;
  const container = readSourceContainer(source, types);
  if (container === 'object' && !includeProperties) return source.object;
  if (!container) return undefined;
  let stores = sourceReadings.get(scope);
  if (!stores) sourceReadings.set(scope, (stores = new WeakMap()));
  let index = stores.get(input.sources);
  if (!index) stores.set(input.sources, (index = new WeakMap()));
  const { reading } = bindSourceReading(input, source, container, layouts, index);
  return rememberCompoundValue(materializeSourceReading(reading), reading);
}
