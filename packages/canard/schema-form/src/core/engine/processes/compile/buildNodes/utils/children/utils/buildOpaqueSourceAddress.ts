import { isArray } from '@winglet/common-utils/filter';

import type {
  StoredSourceAddress,
} from '../../../../../../structures/blueprint';
import { hasStoredDerivation } from '../../../../utils/features/hasStoredDerivation';
import { expandOpaqueAddresses } from './expandOpaqueAddresses';
import type {
  OpaqueLocation,
  OpaqueSourceAnalysis,
  OpaqueSourceChildren,
} from './opaqueSourceAddress';
import { readOpaqueAddressChild } from './readOpaqueAddressChild';
import { readOpaqueVirtualGroups } from './readOpaqueVirtualGroups';

/**
 * Build one reusable address template for an opaque payload.
 * @param locations - Authored schemas contributing at the same address.
 * @param analysis - Memo and lexical resolver for the opaque host.
 * @returns Template that resolves children only as their typed edges are read.
 */
export function buildOpaqueSourceAddress(
  locations: readonly OpaqueLocation[],
  analysis: OpaqueSourceAnalysis,
): StoredSourceAddress {
  const key = JSON.stringify(
    locations.map(({ path, isFragment }) => [path, isFragment]),
  );
  const cached = analysis.templates.get(key);
  if (cached) return cached;
  const declarations: OpaqueLocation[] = [];
  const visited = new Set<string>();
  for (const location of locations)
    expandOpaqueAddresses(location, analysis.resolve, visited, declarations);
  const owner: OpaqueSourceChildren = {
    declarations,
    fixed: declarations.reduce((length, { schema }) => {
      const prefix =
        schema.prefixItems ?? (isArray(schema.items) ? schema.items : []);
      return Math.max(length, isArray(prefix) ? prefix.length : 0);
    }, 0),
    groups: readOpaqueVirtualGroups(declarations),
    children: new Map(),
  };
  const address: StoredSourceAddress = {
    isDerived: declarations.some(
      ({ schema, isFragment }) =>
        !isFragment && hasStoredDerivation(schema.controls),
    ),
    child: (token) =>
      readOpaqueAddressChild(owner, token, (inputs) =>
        buildOpaqueSourceAddress(inputs, analysis),
      ),
  };
  analysis.templates.set(key, address);
  return address;
}
