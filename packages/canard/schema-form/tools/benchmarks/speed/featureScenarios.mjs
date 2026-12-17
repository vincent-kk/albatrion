import {
  array,
  boolean,
  fields,
  flat,
  number,
  object,
  requireNode,
  string,
  write,
} from './fixtures.mjs';

function guarded(input, control, properties) {
  input.jsonSchema.allOf = [{ controls: { active: control }, properties }];
  return input;
}

/** Model witnesses for gate changes, authored dependencies, and output projection. */
export const featureScenarios = {
  'gate-toggle'(width) {
    const item = { enabled: true, x1: 'A', x2: 'A', x3: 'A' };
    const member = { ...string, controls: { active: '../enabled' } };
    const input = flat(
      width,
      {
        open: boolean,
        v: array(
          object({ enabled: boolean, x1: member, x2: member, x3: member }),
          { controls: { active: '/open', inactiveValue: [item] } },
        ),
      },
      { open: true, v: [item] },
    );
    return {
      input,
      reach: 8,
      expected: input.defaultValue,
      prepare({ root }) {
        const open = requireNode(root, '/open');
        const original = requireNode(root, '/v/0');
        let closed;
        return {
          run: [() => open.setValue(false), () => open.setValue(true)],
          between: () => {
            closed = [
              root.find('/v') === null,
              original.isDetached,
              root.inactiveValues,
            ];
          },
          witness: [[true, true, [{ path: '/v', value: [item] }]], true, 4],
          observe: () => [
            closed,
            original !== root.find('/v/0'),
            requireNode(root, '/v/0').children.length,
          ],
        };
      },
    };
  },
  'selection-switch'(width) {
    const names = ['x0', 'x1', 'x2', 'x3'];
    const input = flat(
      width,
      { mode: string },
      { mode: 's', ...Object.fromEntries(names.map((name) => [name, 'A'])) },
    );
    input.jsonSchema.allOf = [
      {
        controls: { active: './mode === "s"' },
        properties: Object.fromEntries(names.map((name) => [name, string])),
      },
      {
        controls: { active: './mode === "n"' },
        properties: Object.fromEntries(names.map((name) => [name, number])),
      },
    ];
    const expected = { ...input.defaultValue, mode: 'n' };
    for (const name of names) delete expected[name];
    return {
      input,
      reach: 10,
      expected,
      prepare({ root }) {
        const former = names.map((name) => requireNode(root, '/' + name));
        const { run } = write('/mode', 'n')({ root });
        return {
          run,
          witness: true,
          observe: () =>
            names.every((name, index) => {
              const node = requireNode(root, '/' + name);
              return (
                former[index].isDetached &&
                node !== former[index] &&
                node.type === 'number' &&
                node.value === undefined
              );
            }),
        };
      },
    };
  },
  'derived-chain'(width) {
    const names = Array.from({ length: 8 }, (_, index) => 'd' + (index + 1));
    const input = flat(
      width,
      {
        start: number,
        ...Object.fromEntries(
          names.map((name, index) => [
            name,
            {
              ...number,
              controls: {
                derived: '../' + (names[index - 1] ?? 'start') + ' + 1',
              },
            },
          ]),
        ),
      },
      {
        start: 0,
        ...Object.fromEntries(names.map((name, index) => [name, index + 1])),
      },
    );
    return {
      input,
      reach: 10,
      expected: {
        ...input.defaultValue,
        start: 2,
        ...Object.fromEntries(names.map((name, index) => [name, index + 3])),
      },
      prepare: write('/start', 2),
    };
  },
  'inject-fixed'(width, injectKey = 'inject') {
    const input = flat(
      width,
      {
        send: {
          ...boolean,
          controls: {
            [injectKey]: (value) => (value ? { '../target': 'B' } : undefined),
          },
        },
        target: string,
      },
      { send: false, target: 'A' },
    );
    return {
      input,
      reach: 3,
      expected: { ...input.defaultValue, send: true, target: 'B' },
      prepare: write('/send', true),
    };
  },
  'inject-gated'(width, injectKey = 'inject') {
    const input = guarded(
      flat(
        width,
        { approved: boolean, productCode: string, receipt: string },
        { approved: false, productCode: 'SKU', receipt: '' },
      ),
      './approved',
      {
        productCode: {
          ...string,
          controls: { [injectKey]: (value) => ({ '../receipt': value }) },
        },
      },
    );
    const { receipt, ...before } = input.defaultValue;
    return {
      input,
      reach: 4,
      before,
      expected: { ...input.defaultValue, approved: true, receipt: 'SKU' },
      prepare: write('/approved', true),
    };
  },
  'ref-gated'(width) {
    const input = guarded(
      flat(
        width,
        { open: boolean },
        { open: false, branch: { next: { end: 7 } } },
      ),
      './open',
      { branch: { $ref: '#/$defs/branch' } },
    );
    input.jsonSchema.$defs = {
      branch: object({ next: object({ end: number }) }),
    };
    const { branch, ...before } = input.defaultValue;
    return {
      input,
      reach: 5,
      before,
      expected: { ...input.defaultValue, open: true },
      prepare({ root }) {
        const { run } = write('/open', true)({ root });
        const absent = root.find('/branch') === null;
        return {
          run,
          witness: [true, 7],
          observe: () => [absent, requireNode(root, '/branch/next/end').value],
        };
      },
    };
  },
  'position-read'(width) {
    const input = flat(
      width,
      {
        rows: array(object({ price: number })),
        first: { ...number, controls: { derived: '../rows/0/price' } },
      },
      { rows: [{ price: 4 }], first: 4 },
    );
    return {
      input,
      reach: 6,
      expected: {
        ...input.defaultValue,
        rows: [{ price: 9 }, { price: 4 }],
        first: 9,
      },
      prepare({ root, verify }) {
        const rows = requireNode(root, '/rows');
        const reader = requireNode(root, '/first');
        return {
          run: () => rows.insert(0, { price: 9 }),
          witness: 4,
          after: verify
            ? () => {
                rows.remove(0);
                return reader.value;
              }
            : undefined,
        };
      },
    };
  },
  'strategy-switch'(width) {
    const input = guarded(
      flat(
        width,
        { oneInput: boolean, details: object({ quantity: number }) },
        { oneInput: false, details: { quantity: 2 } },
      ),
      './oneInput',
      { details: { options: { terminal: true } } },
    );
    return {
      input,
      reach: 4,
      expected: { ...input.defaultValue, oneInput: true },
      prepare({ root }) {
        const details = requireNode(root, '/details');
        const former = requireNode(root, '/details/quantity');
        const { run } = write('/oneInput', true)({ root });
        return {
          run,
          witness: [true, 'terminal', null, true],
          observe: () => [
            details === root.find('/details'),
            details.strategy,
            root.find('/details/quantity'),
            former.isDetached,
          ],
        };
      },
    };
  },
  'terminal-fixed'(width) {
    const input = flat(
      width,
      { rows: array(string, { options: { terminal: true } }) },
      { rows: ['A'] },
    );
    return {
      input,
      reach: 2,
      expected: { ...input.defaultValue, rows: ['B'] },
      prepare({ root }) {
        const { run } = write('/rows', ['B'])({ root });
        return {
          run,
          witness: ['terminal', null],
          observe: () => [
            requireNode(root, '/rows').strategy,
            root.find('/rows/0'),
          ],
        };
      },
    };
  },
  'prefix-tuple'(width) {
    const input = flat(
      width,
      { tuple: { type: 'array', prefixItems: [string, number] } },
      { tuple: ['A'] },
    );
    return {
      input,
      reach: 3,
      expected: { ...input.defaultValue, tuple: ['A', 7] },
      prepare({ root }) {
        const { run } = write('/tuple', ['A', 7])({ root });
        return {
          run,
          witness: ['string', 'number'],
          observe: () =>
            ['/tuple/0', '/tuple/1'].map(
              (path) => requireNode(root, path).type,
            ),
        };
      },
    };
  },
  'validate-request'(width) {
    const input = {
      jsonSchema: object({ ...fields(width), v0: { ...number, minimum: 0 } }),
      defaultValue: flat(width).defaultValue,
    };
    const expected = { ...input.defaultValue, v0: -1 };
    return {
      input,
      validation: true,
      before: expected,
      expected,
      reach: width + 1,
      async prepare({ root, validator }) {
        await root.validate();
        requireNode(root, '/v0').setValue(-1);
        validator.reset();
        return {
          run: () => root.validate(),
          witness: [1, [['/v0', 'minimum']], [['/v0', 'minimum']]],
          observe: (result) => {
            const readIssues = (issues) =>
              issues.map(({ dataPath, keyword }) => [dataPath, keyword]);
            return [
              validator.count(),
              readIssues(result),
              readIssues(requireNode(root, '/v0').errors),
            ];
          },
        };
      },
    };
  },
  'mixed-order'(width) {
    const order = object({
      price: number,
      quantity: number,
      total: { ...number, controls: { derived: '../price * ../quantity' } },
      discount: { ...number, controls: { visible: '../total > 8' } },
    });
    const rows = Array.from({ length: 16 }, () => ({
      price: 3,
      quantity: 2,
      total: 6,
      discount: 0,
    }));
    const input = flat(width, { rows: array(order) }, { rows });
    const replacement = { ...rows[0], quantity: 3, total: 9 };
    return {
      input,
      reach: 6,
      expected: {
        ...input.defaultValue,
        rows: [replacement, ...rows.slice(1)],
      },
      prepare({ root }) {
        const discount = requireNode(root, '/rows/0/discount');
        const before = discount.isVisible;
        const { run } = write('/rows/0/quantity', 3)({ root });
        return {
          run,
          witness: [false, true, false],
          observe: () => [
            before,
            discount.isVisible,
            requireNode(root, '/rows/1/discount').isVisible,
          ],
        };
      },
    };
  },
  'trim-tail'(width) {
    const input = flat(
      width,
      { rows: array(string, { options: { omitTrailingEmpty: true } }) },
      { rows: ['A', 'B'] },
    );
    return {
      input,
      reach: 3,
      expected: { ...input.defaultValue, rows: ['A'] },
      prepare({ root }) {
        const last = requireNode(root, '/rows/1');
        return {
          run: () => last.setValue(''),
          witness: [true, ''],
          observe: () => [last === root.find('/rows/1'), last.value],
        };
      },
    };
  },
  'loop-discovery'(width) {
    const input = flat(
      width,
      {
        limit: number,
        a: {
          ...number,
          controls: { derived: 'Math.min((../b ?? 0) + 1, ../limit)' },
        },
        b: { ...number, controls: { derived: '../a ?? 0' } },
        list: array(number, {
          controls: { derived: '../limit > 1 ? [7] : []' },
        }),
      },
      { limit: 1, a: 1, b: 1, list: [] },
    );
    const { list, ...before } = input.defaultValue;
    return {
      input,
      reach: 6,
      before,
      expected: { ...input.defaultValue, limit: 2, a: 2, b: 2, list: [7] },
      prepare: write('/limit', 2),
    };
  },
};
