import type { InactiveStorageRow } from './inactiveStorageTypes';

/**
 * Index every inactive storage route, assigning authored owners only where needed.
 * @param rows - Installed raw rows from one interpreter.
 * @returns Each address with all its distinguishable storage owners.
 */
export function indexInactiveStorage(rows: readonly InactiveStorageRow[]) {
  const groups = new Map<string, InactiveStorageRow[]>();
  for (const row of rows) {
    const route = JSON.stringify(row.address);
    const peers = groups.get(route) ?? [];
    if (peers.some(({ owner }) => owner === row.owner))
      throw new Error(
        'Ambiguous inactive storage owner at ' + route + ' ' + row.owner,
      );
    peers.push(row);
    groups.set(route, peers);
  }
  return new Map(
    [...groups].map(([route, peers]) => [
      route,
      peers
        .sort((left, right) => left.owner.localeCompare(right.owner))
        .map(({ owner, value, extent }) => ({
          value,
          ...(extent !== undefined && { extent }),
          ...(peers.length > 1 && { owner }),
        })),
    ]),
  );
}
