import { isArray } from '@winglet/common-utils/filter';

/** @param node - A schema container. @returns Copies with one property declaration removed. */
export function* fewerDeclarations(node: object): Iterable<object> {
  if (isArray(node)) {
    for (const [index, item] of node.entries())
      if (item && typeof item === 'object')
        for (const child of fewerDeclarations(item)) yield node.map((old, at) => at === index ? child : old);
    return;
  }
  for (const [key, value] of Object.entries(node)) {
    if (!value || typeof value !== 'object') continue;
    if (key === 'properties') {
      const entries = Object.entries(value);
      for (const [name] of entries)
        yield { ...node, properties: Object.fromEntries(entries.filter(([item]) => item !== name)) };
    }
    for (const child of fewerDeclarations(value)) yield { ...node, [key]: child };
  }
}
