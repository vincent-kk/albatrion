import { isArray } from '@winglet/common-utils/filter';

/** @param node - A schema container. @returns Copies with a group of property declarations removed. */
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
      for (let width = entries.length; width > 0; width = Math.floor(width / 2))
        for (let from = 0; from + width <= entries.length; from += width)
          yield { ...node, properties: Object.fromEntries([...entries.slice(0, from), ...entries.slice(from + width)]) };
    }
    for (const child of fewerDeclarations(value)) yield { ...node, [key]: child };
  }
}
