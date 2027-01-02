/**
 * Create what gives one object for all that hold the same, so that they can be told by identity.
 * @returns Reads the object for one with its content, which is that one at the first use. It must be plain data.
 */
export function createEqualKeeper<Value extends object>(): (
  value: Value,
) => Value {
  const kept = new Map<string, Value>();
  return (value) => {
    const name = JSON.stringify(value);
    const same = kept.get(name) ?? value;
    kept.set(name, same);
    return same;
  };
}
