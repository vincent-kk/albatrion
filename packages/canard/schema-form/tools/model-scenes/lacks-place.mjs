/** Thrown on the way of an entry for a name that leads nowhere. */
const NOWHERE = Symbol('nowhere');

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * Tell whether an entry of the handlers has no place, folding all entries over plain data. The model answers values only, so
 * the generators tell this for the `missing` of a form. A name leads nowhere where the field takes neither an object nor a
 * list, and in a list unless it is a canonical position; such an entry leaves the data as it was. A position the list does not
 * have leaves the containers on its way. Nothing is protected here.
 * @param schema The schema with only what applies: `type`, `properties`, `prefixItems` and `items`.
 * @param data The data before the first entry.
 * @param writes What each handler writes, in the order of the handlers. A target climbs to the root whatever it climbs.
 */
export const lacksPlace = (schema, data, writes) => {
  let isLacking = false;
  const put = (field, held, [name, ...rest], value) => {
    if (name === undefined) return value;
    const types = [field?.type ?? ['object', 'array']].flat();
    const takesObject = types.includes('object');
    if (types.includes('array') && (!takesObject || Array.isArray(held))) {
      if (!/^(0|[1-9]\d*)$/.test(name)) throw NOWHERE;
      const list = Array.isArray(held) ? [...held] : [];
      if (Number(name) >= list.length) {
        isLacking = true;
        return list;
      }
      list[name] = put(field?.prefixItems?.[name] ?? field?.items, list[name], rest, value);
      return list;
    }
    if (!takesObject) throw NOWHERE;
    const record = isObject(held) ? held : {};
    return { ...record, [name]: put(field?.properties?.[name], record[name], rest, value) };
  };
  for (const write of writes)
    for (const [to, value] of Object.entries(write)) {
      const names = to.split('/').filter((name) => name && !/^\.+$/.test(name));
      try {
        data = put(schema, data, names, typeof value === 'object' ? value.give : value);
      } catch (thrown) {
        if (thrown !== NOWHERE) throw thrown;
        isLacking = true;
      }
    }
  return isLacking;
};
