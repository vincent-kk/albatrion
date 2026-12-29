/**
 * Print the forms of `unstated-tags` of the boundary table, one JSON object a line, without the answers of the model:
 * `node tools/model-scenes/boundary-generators/unstated-tags.mjs`. Nothing is drawn.
 *
 * A host names `kind` as its tag. Where the host does not state `kind` itself, it has an empty field of that name, which is
 * a shape: an open alternative that declares `kind` with a setting is then not the only one, and its setting does not count.
 * The forms put a default, a formula or a handler on the alternative, and vary where the host stands, who else declares
 * `kind` and how the alternative is written. The names list these choices in that order. The setting counts in two groups:
 * under `no tag`, the same alternatives below a host without a tag, and under `itself`, where the host states the setting.
 */
const NUMBER = { type: 'number' };
const D = '#/$defs/';

const TAG = {
  controls: { discriminator: 'kind' },
  oneOf: [{ properties: { kind: { ...NUMBER, const: 1 } } }],
};
/** Who declares `kind` beside the tagged branch and the open alternative. */
const STATED = {
  'no tag': () => ({ controls: {}, oneOf: [{ properties: { x: NUMBER } }] }),
  nobody: () => ({}),
  host: () => ({ properties: { kind: NUMBER } }),
  target: () => ({ $ref: `${D}Stated` }),
  piece: (above) => ({ allOf: [{ properties: { kind: NUMBER } }, ...above] }),
  condition: (above) => ({
    allOf: [{ controls: { active: '/on === 1' }, properties: { kind: NUMBER } }, ...above],
  }),
};
/** How the open alternative declares the field. */
const ALTERNATIVES = {
  inline: (kind) => [{ properties: { kind } }],
  reference: () => [{ properties: { kind: { $ref: `${D}Kind` } } }],
  definition: () => [{ $ref: `${D}Open` }],
  nested: (kind) => [{ allOf: [{ properties: { kind } }] }],
  'beside another': (kind) => [{ properties: { kind } }, { properties: { x: NUMBER } }],
};
const SETTINGS = {
  default: { ...NUMBER, default: 3 },
  formula: { ...NUMBER, controls: { derived: '/v + 5' } },
  handler: NUMBER,
};
/** Where the host stands. Each gives the form, the value around a host's own, and the pointer to the host. */
const HOSTS = {
  root: (host) => [host, (own) => own, '#'],
  field: (host) => [{ properties: { o: host } }, (own) => ({ o: own }), '#/properties/o'],
  row: (host) => [
    { properties: { r: { type: 'array', items: host } } },
    (own) => ({ r: [own] }),
    '#/properties/r/items',
  ],
  'field of an open alternative': (host) => [
    { oneOf: [{ properties: { o: host } }] },
    (own) => ({ o: own }),
    '#/oneOf/0/properties/o',
  ],
  'field of a condition': (host) => [
    { allOf: [{ controls: { active: '/on !== 2' }, properties: { o: host } }] },
    (own) => ({ o: own }),
    '#/allOf/0/properties/o',
  ],
};
/** Where the setting stands, from the host. */
const PLACES = {
  inline: '/oneOf/0/properties/kind',
  nested: '/oneOf/0/allOf/0/properties/kind',
  'beside another': '/oneOf/0/properties/kind',
};

/** Print a form around a host, played with no value of the tag, the one of the branch, none again and another one. */
function print(name, [form, around], kind, handled) {
  const schema = {
    type: 'object',
    ...form,
    properties: { on: NUMBER, v: NUMBER, out: NUMBER, ...form.properties },
    $defs: {
      Kind: kind,
      Open: { properties: { kind } },
      Stated: { properties: { kind: NUMBER } },
    },
  };
  const [initial, ...inputs] = [{}, { kind: 1 }, {}, { kind: 2 }].map((own, index) => ({
    on: index % 3,
    v: index + 1,
    ...around(own),
  }));
  const isHandled = kind === SETTINGS.handler;
  console.log(
    JSON.stringify({
      name: `unstated-tags/${name}`,
      schema,
      initial,
      steps: inputs.map((overwrite) => ({ overwrite })),
      ...(isHandled && { inject: { [handled]: [{ write: { '/out': { add: 5 } } }] } }),
    }),
  );
}

for (const [at, place] of Object.entries(HOSTS))
  for (const [what, kind] of Object.entries(SETTINGS)) {
    for (const [who, state] of Object.entries(STATED))
      for (const [how, write] of Object.entries(ALTERNATIVES)) {
        const open = { oneOf: write(kind) };
        const host = { type: 'object', ...TAG, allOf: [open], ...state([open]) };
        const placed = place(host);
        const handled =
          { reference: `${D}Kind`, definition: `${D}Open/properties/kind` }[how] ??
          `${placed[2]}/allOf/${host.allOf.indexOf(open)}${PLACES[how]}`;
        print(`${at}/${who}/${how}/${what}`, placed, kind, handled);
      }
    const inline = place({ type: 'object', ...TAG, properties: { kind } });
    print(`${at}/itself/inline/${what}`, inline, kind, `${inline[2]}/properties/kind`);
    const reference = place({ type: 'object', ...TAG, properties: { kind: { $ref: `${D}Kind` } } });
    print(`${at}/itself/reference/${what}`, reference, kind, `${D}Kind`);
  }
