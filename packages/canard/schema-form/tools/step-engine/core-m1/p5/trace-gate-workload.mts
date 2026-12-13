// One GA schema per seed. All predicates read independent inputs or an unconditioned sibling.
type Reading = { nodeType: string; isLive: boolean };
type Random = (limit: number) => number;

export function workload(seed: number) {
  let state = (seed * 104729 + 31) | 0;
  const random: Random = limit => {
    state = (state + 0x6d2b79f5) | 0;
    let bits = Math.imul(state ^ (state >>> 15), 1 | state);
    bits = (bits + Math.imul(bits ^ (bits >>> 7), 61 | bits)) ^ bits;
    return Math.floor((((bits ^ (bits >>> 14)) >>> 0) / 4294967296) * limit);
  };
  const pick = <T,>(items: readonly T[]): T => items[random(items.length)];
  const hasCondition = random(4) !== 0;
  const text = () => pick(['red', 'blue', 'green', '']);
  const flag = () => random(2) === 0;
  const number = () => pick([-3, 0, 1, 2, 7]);
  const tag = () => pick(['left', 'right', 'other']);
  const stringField = { type: 'string' };
  const numberField = { type: 'number' };
  const flagField = { type: 'boolean' };
  const object = (properties: object) => ({ type: 'object', properties });
  const array = (items: object) => ({ type: 'array', items });
  const gate = <T extends object>(field: T, active: string, departure: object = {}) =>
    hasCondition ? { ...field, controls: { active, ...departure } } : field;
  const derived = (read: string) => ({ ...numberField, controls: { derived: `(${read} ?? 1) * 2` } });
  const strings = () => Array.from({ length: random(5) }, text);
  const row = () => ({ on: flag(), n: number(), note: text(), tags: strings(), ...(flag() && { extra: text() }) });
  const rows = () => Array.from({ length: random(5) }, row);
  const box = () => ({ on: flag(), note: text(), extra: text() });
  const choice = () => ({ tag: tag(), left: text(), right: text() });
  const replacement = pick([[], [{ note: text() }], [{}, { note: text() }, {}, {}], [{}, {}]]);
  const scalarExit = pick([{}, { unsetOnInactive: true }, { unsetOnInactive: false }, { inactiveValue: text() }]);
  const rowExit = pick([{}, { unsetOnInactive: true }, { unsetOnInactive: false }, { inactiveValue: { note: text() } }]);
  const listExit = pick([{}, { unsetOnInactive: true }, { unsetOnInactive: false }, { inactiveValue: replacement }]);
  const rowField = object({
    on: flagField,
    n: numberField,
    note: gate({ ...stringField, default: text() }, '../on === true', scalarExit),
    doubled: derived('../n'),
    tags: gate(array(stringField), '../on === true', { inactiveValue: pick([[], [text()], [undefined, text(), undefined]]) }),
  });
  const choiceBase = object({ tag: stringField });
  const schema = {
    ...object({
      open: flagField,
      count: { ...numberField, default: number() },
      caption: { ...stringField, default: text() },
      countTwice: derived('../count'),
      plain: array({ ...stringField, default: text() }),
      labels: gate(array(gate(stringField, '@.enabled === true', scalarExit)), '/open === true', {
        inactiveValue: pick([[], [text()], [undefined, text(), undefined]]),
      }),
      rows: gate(array(gate(rowField, '@.enabled === true', rowExit)), '/open === true', listExit),
      box: gate(object({
        on: flagField,
        note: gate(stringField, '../on === true', scalarExit),
      }), '@.enabled === true', rowExit),
      choice: hasCondition ? {
        ...choiceBase,
        controls: { discriminator: 'tag' },
        oneOf: [
          { properties: { tag: { const: 'left' }, left: { ...stringField, default: text() } } },
          { properties: { tag: { const: 'right' }, right: { ...stringField, default: text() } } },
        ],
      } : choiceBase,
    }),
    ...(hasCondition && {
      // The condition compiler proves names=['open'] from properties and required.
      if: { properties: { open: { const: true } }, required: ['open'] },
      then: { properties: { shown: { ...stringField, default: text() }, shownCount: derived('../count') } },
      else: { properties: { hidden: { ...stringField, default: text() }, hiddenCount: derived('../count') } },
    }),
  };
  const data = () => ({
    open: flag(), count: number(), caption: text(), plain: strings(), labels: strings(),
    rows: rows(), box: box(), choice: choice(), shown: text(), hidden: text(),
  });
  const context = () => ({ enabled: flag() });
  const load = () => ({ kind: 'load' as const, value: data() });
  const initial = {
    kind: 'load' as const,
    value: { ...data(), open: true, rows: [row(), row()], labels: [text(), text()] },
    context: { enabled: true },
  };
  const leaves = {
    boolean: flag, number, string: text,
  };
  const scalar = (path: string, type: string) =>
    path === '/choice/tag' ? tag() : leaves[type as keyof typeof leaves]?.();
  const item = (path: string) => random(8) === 0 ? undefined : path === '/rows' ? row() : text();
  const list = (path: string) => path === '/rows' ? rows() : strings();
  const index = () => pick([-1, 0, 0, 1, 2, 3, 5]);
  const edit = (path: string) => {
    const kind = pick(['push', 'pop', 'insert', 'remove', 'updateItem', 'clear'] as const);
    switch (kind) {
      case 'push': return { kind, path, value: item(path) };
      case 'insert':
      case 'updateItem': return { kind, path, index: index(), value: item(path) };
      case 'remove': return { kind, path, index: index() };
      case 'pop':
      case 'clear': return { kind, path };
    }
  };
  const leaf = (path: string, type: string) => ({
    path, value: random(7) === 0 ? undefined : scalar(path, type),
  });
  const whole = (path: string, type: string) => ({
    path, value: type === 'array' ? list(path) : path === '/box' ? box()
      : path === '/choice' ? choice() : path === '' ? data() : row(),
  });

  function operation(ordinal: number, readings: ReadonlyMap<string, Reading>) {
    if (ordinal === 1) return { path: '/caption', value: initial.value.caption + '!' };
    if (ordinal % 50 === 0) return load();
    const live = [...readings].filter(([, reading]) => reading.isLive);
    const [path, reading] = pick(live);
    const arrayPaths = live.filter(([, entry]) => entry.nodeType === 'array').map(([address]) => address);
    switch (random(12)) {
      case 0:
      case 1:
      case 2: return edit(pick(arrayPaths));
      case 3: return { path: '/open', value: flag() };
      case 4: return whole('', 'object');
      case 5: return pick([
        { path: '', merge: true as const, value: { open: flag(), rows: rows() } },
        { path: '/choice', merge: true as const, value: { tag: tag() } },
        { path: '', merge: true as const, value: { box: box() } },
      ]);
      case 6: return { kind: 'reset' as const, path };
      case 7: return { kind: 'context' as const, value: context() };
      case 8: return { kind: 'batch' as const, writes: [
        edit('/plain'), leaf('/count', 'number'), { path: '/open', value: flag() },
        flag() ? edit('/plain') : whole('/plain', 'array'),
      ] };
      default: return reading.nodeType === 'object' || reading.nodeType === 'array'
        ? whole(path, reading.nodeType) : leaf(path, reading.nodeType);
    }
  }
  return { schema, hasCondition, initial, operation };
}
