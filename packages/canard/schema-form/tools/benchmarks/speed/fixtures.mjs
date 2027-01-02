/** A numeric authored schema shared only within generated inputs. */
export const number = { type: 'number' };
/** A string authored schema. */
export const string = { type: 'string' };
/** A Boolean authored schema. */
export const boolean = { type: 'boolean' };

/** Generate fields in the same order as the scale-table scenarios. */
export function fields(count, schema = number) {
  return Object.fromEntries(
    Array.from({ length: count }, (_, index) => ['v' + index, { ...schema }]),
  );
}

/** Generate a flat value with the same insertion order as the scale-table inputs. */
export function values(count, value) {
  return Object.fromEntries(
    Array.from({ length: count }, (_, index) => ['v' + index, value]),
  );
}

/** Construct an object schema from its ordered properties and additional clauses. */
export function object(properties, clauses) {
  return { type: 'object', properties, ...clauses };
}

/** Construct a homogeneous array schema. */
export function array(items, clauses) {
  return { type: 'array', items, ...clauses };
}

/** Build a flat scenario with its extra fields first, as in the scale-table fixtures. */
export function flat(
  width,
  properties = {},
  initial = {},
  schema = number,
  value = 0,
) {
  return {
    jsonSchema: object({ ...properties, ...fields(width, schema) }),
    defaultValue: { ...initial, ...values(width, value) },
  };
}

/** Read a required live node. Missing methods and paths invalidate a scenario. */
export function requireNode(root, path) {
  const node = root.find(path);
  if (!node) throw new Error('Expected live node at ' + path);
  return node;
}

/** Describe one targeted write, with the path resolved during setup. */
export function write(path, value) {
  return ({ root }) => {
    const node = requireNode(root, path);
    return { run: () => node.setValue(value) };
  };
}

/** Count live node handles using the published tree. */
export function countNodes(root) {
  const nodes = new Set();
  const pending = [root];
  while (pending.length) {
    const node = pending.pop();
    if (nodes.has(node)) continue;
    nodes.add(node);
    for (const child of node.children ?? []) pending.push(child.node ?? child);
  }
  return nodes.size;
}
