import {
  array,
  fields,
  flat,
  number,
  object,
  requireNode,
  values,
  write,
} from './fixtures.mjs';

/** Independently specified fixed-reach and load operations, following the scale-table inputs. */
export const coreScenarios = {
  commit(width) {
    const input = flat(width);
    return {
      input,
      reach: 2,
      expected: { ...input.defaultValue, v0: 1 },
      prepare({ root }) {
        const handles = Object.keys(input.defaultValue).map((name) =>
          requireNode(root, '/' + name),
        );
        return {
          run: () => handles[0].setValue(1),
          observe: () =>
            handles.every((node, index) => node === root.find('/v' + index)),
          witness: true,
        };
      },
    };
  },
  'leaf-write'(width) {
    let branch = object({
      changed: number,
      dependent: { ...number, controls: { derived: '../changed + 1' } },
    });
    let initial = { changed: 0, dependent: 1 };
    let updated = { changed: 2, dependent: 3 };
    for (let depth = 1; depth < 11; depth++) {
      branch = object({ next: branch });
      initial = { next: initial };
      updated = { next: updated };
    }
    const input = flat(
      width,
      { branch, source: number },
      { branch: initial, source: 0 },
      { ...number, controls: { derived: '../source + 1' } },
      1,
    );
    return {
      input,
      reach: 14,
      prepare: write('/branch' + '/next'.repeat(10) + '/changed', 2),
      expected: { ...input.defaultValue, branch: updated },
    };
  },
  'object-write'(width) {
    const input = flat(
      width,
      { source: number, changed: number },
      { source: 1, changed: 1 },
      { ...number, controls: { derived: '../source + 1' } },
      1,
    );
    const replacement = { ...input.defaultValue, changed: 2 };
    return {
      input,
      reach: 2,
      before: { ...input.defaultValue, ...values(width, 2) },
      expected: { ...replacement, ...values(width, 2) },
      prepare({ root }) {
        root.setValue({ ...input.defaultValue, changed: 0 });
        root.setValue(input.defaultValue);
        return { run: () => root.setValue(replacement) };
      },
    };
  },
  'context-change'(width) {
    const input = {
      ...flat(
        width,
        { reader: { ...number, controls: { visible: '@.shown' } } },
        { reader: 0 },
      ),
      context: { shown: false },
    };
    return {
      input,
      reach: 1,
      expected: input.defaultValue,
      prepare({ root, engine }) {
        const reader = requireNode(root, '/reader');
        const context = { shown: true };
        const before = reader.isVisible;
        return {
          run: () => engine.setContext(root, context),
          witness: [false, true, true],
          observe: () => [
            before,
            reader.isVisible,
            reader === root.find('/reader'),
          ],
        };
      },
    };
  },
  'subtree-reset'(width) {
    const input = flat(
      width,
      { scope: object(fields(16)) },
      { scope: values(16, 0) },
    );
    const dirty = values(16, 1);
    return {
      input,
      reach: 18,
      before: { ...input.defaultValue, scope: dirty },
      expected: input.defaultValue,
      prepare({ root }) {
        const scope = requireNode(root, '/scope');
        const sibling = requireNode(root, '/v0');
        scope.setValue(dirty);
        return {
          run: () => scope.resetSubtree(),
          witness: true,
          observe: () => root.find('/v0') === sibling,
        };
      },
    };
  },
  'load-defaults'(width) {
    return {
      input: {
        jsonSchema: object(fields(width, { ...number, default: 1 })),
        defaultValue: {},
      },
      reach: width + 1,
      expected: values(width, 1),
    };
  },
  'load-flat'(width) {
    const input = flat(width);
    return { input, reach: width + 1, expected: input.defaultValue };
  },
  'load-reused'(width) {
    const input = flat(width);
    return {
      input,
      reuseSchema: true,
      reach: width + 1,
      expected: input.defaultValue,
    };
  },
  load(width) {
    function branchValue(count, withTotal) {
      const left = Math.floor(count / 2);
      const right = count - 1 - left;
      const children = [left, right]
        .filter(Boolean)
        .map((size) => branchValue(size, withTotal));
      if (!withTotal) return { amount: 1, children };
      return children.length
        ? { amount: 1, total: 2, children }
        : { amount: 1, total: 2 };
    }
    const branch = object({
      amount: number,
      total: { ...number, controls: { derived: '../amount + 1' } },
      children: array({ $ref: '#/$defs/branch' }),
    });
    const input = {
      jsonSchema: { ...branch, $defs: { branch } },
      defaultValue: branchValue(width, false),
    };
    return {
      input,
      reach: 4 * width,
      fields: 4 * width,
      expected: branchValue(width, true),
    };
  },
  'batch-write'(width) {
    return {
      input: flat(width),
      reach: width + 1,
      expected: values(width, 1),
      prepare({ root, subscribe, verify }) {
        const members = Array.from({ length: width }, (_, index) =>
          requireNode(root, '/v' + index),
        );
        let deliveries = 0;
        if (verify)
          subscribe(root, () => {
            deliveries++;
          });
        return {
          run: () =>
            root.batch(() => {
              for (const node of members) node.setValue(1);
            }),
          witness: 1,
          observe: verify ? () => deliveries : undefined,
        };
      },
    };
  },
  delivery(width) {
    const watchers = Object.fromEntries(
      Array.from({ length: 16 }, (_, index) => [
        'w' + index,
        { ...number, controls: { watch: ['../anchor'] } },
      ]),
    );
    const initial = {
      anchor: 0,
      ...Object.fromEntries(Object.keys(watchers).map((name) => [name, 0])),
    };
    const input = flat(width, { anchor: number, ...watchers }, initial);
    return {
      input,
      reach: 18,
      expected: { ...input.defaultValue, anchor: 1 },
      prepare({ root, subscribe }) {
        const deliveries = [];
        for (const path of [
          ...Object.keys(watchers),
          ...Object.keys(values(width, 0)),
        ])
          subscribe(requireNode(root, '/' + path), () => deliveries.push(path));
        const anchor = requireNode(root, '/anchor');
        return {
          run: () => anchor.setValue(1),
          witness: Object.keys(watchers),
          observe: () => deliveries,
        };
      },
    };
  },
};
