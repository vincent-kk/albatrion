/** Count occupied storage without opening the version's deferred readings. */
export function readOccupiedPageCounts(root: unknown, key = 'children') {
  const pending = [{ page: root, depth: 1 }];
  let pages = 0;
  let cells = 0;
  let height = 0;
  while (pending.length) {
    const position = pending.pop();
    if (!position || !position.page || typeof position.page !== 'object') continue;
    pages++;
    height = Math.max(height, position.depth);
    const children: readonly unknown[] | undefined = Reflect.get(position.page, key);
    if (children) for (const child of children) pending.push({ page: child, depth: position.depth + 1 });
    const values: readonly unknown[] | undefined = Reflect.get(position.page, 'values');
    if (values) cells += values.filter((value) => value !== undefined).length;
  }
  return { pages, cells, height };
}
