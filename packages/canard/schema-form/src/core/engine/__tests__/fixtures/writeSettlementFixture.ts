import type { FieldNodeRecord } from '../../structures/record';
import { settleFieldNodeMount, settleFieldNodeValue } from '../../processes/calculate';
import type { WriteOption } from '../../foundations/types/value';
import { FieldNodeWriteKind } from '../../foundations/types/value';

/**
 * Drive a direct settlement in tests that inspect the installed record.
 * @param node - Target whose direct record boundary is under test.
 * @param value - Test input to write without opening the listener chain.
 * @param kind - Load or write kind.
 * @param option - Caller flags for the operation.
 * @param source - Explicit input provenance supplied by the fixture.
 */
export function writeSettlementFixture<Self extends FieldNodeRecord<Self>>(
  node: Self,
  value: unknown,
  kind: FieldNodeWriteKind,
  option: WriteOption,
  source?: FieldNodeWriteKind,
): void {
  if (kind === FieldNodeWriteKind.Load && node === node.rootNode)
    settleFieldNodeMount(node, value, option);
  else settleFieldNodeValue(node, value, option, source ?? kind);
}
