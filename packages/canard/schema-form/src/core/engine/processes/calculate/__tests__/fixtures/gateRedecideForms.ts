import type { BlueprintSchema } from '../../../../structures/blueprint';

/** A form whose gates read a path that another part of the same load creates or changes. */
export interface GateRedecideForm {
  /** Stable name of the form in test titles. */
  name: string;
  /** Authored schema in its first declaration order. */
  schema: BlueprintSchema;
  /** First-load snapshot. */
  load: unknown;
  /** The root value every declaration order must read after the load. */
  value: unknown;
  /** An independent snapshot that must settle to its own value on a fresh load. */
  freshSnapshot?: Record<string, unknown>;
  /** Required effective type lists, by path. */
  types?: Readonly<Record<string, unknown>>;
}

/** Root gate reading two grandchildren; one enters only after a later sibling is derived (C1 load). */
const derivedEntry: GateRedecideForm = {
  name: 'a root gate reads a grandchild a derived sibling admits',
  schema: {
    type: 'object',
    properties: {
      f: { type: 'string' },
      sub: {
        type: 'object',
        properties: {
          g1: { type: 'string', default: 'on' },
          g2: {
            type: 'string',
            default: 'go',
            controls: { active: '../../d === "on"' },
          },
        },
      },
      d: { type: 'string', controls: { derived: '../sub/g1' } },
    },
    allOf: [
      {
        controls: { active: './sub/g1 === undefined' },
        properties: { f: { default: 'A' } },
      },
      {
        controls: { active: "./sub/g2 === 'go'" },
        properties: { f: { default: 'B' } },
      },
    ],
  },
  load: { sub: { g1: 'on', g2: 'go' } },
  value: { f: 'B', sub: { g1: 'on', g2: 'go' }, d: 'on' },
};

/** Root gate reading a grandchild whose presence reads a later sibling (E1). */
const laterSiblingPresence: GateRedecideForm = {
  name: 'a root default reads a grandchild a later sibling admits',
  schema: {
    type: 'object',
    properties: {
      f: { type: 'string' },
      sub: {
        type: 'object',
        properties: {
          x: { type: 'string', controls: { active: '../../b === 1' } },
        },
      },
      b: { type: 'number' },
    },
    allOf: [
      {
        controls: { active: "./sub/x === 'y'" },
        properties: { f: { default: 'B' } },
      },
    ],
  },
  load: { sub: { x: 'y' }, b: 1 },
  value: { f: 'B', sub: { x: 'y' }, b: 1 },
};

/** The same reading selecting a narrower type instead of a default (E2c). */
const laterSiblingType: GateRedecideForm = {
  name: 'a root type narrowing reads a grandchild a later sibling admits',
  schema: {
    type: 'object',
    properties: {
      f: { type: ['string', 'number'] },
      sub: {
        type: 'object',
        properties: {
          x: { type: 'string', controls: { active: '../../b === 1' } },
        },
      },
      b: { type: 'number' },
    },
    allOf: [
      {
        controls: { active: "./sub/x === 'y'" },
        properties: { f: { type: 'number' } },
      },
    ],
  },
  load: { f: 3, sub: { x: 'y' }, b: 1 },
  value: { f: 3, sub: { x: 'y' }, b: 1 },
  types: { '/f': ['number'] },
};

/** E1 with the read inside a call, so the decision keeps no remembered input values. */
const laterSiblingPresenceThroughCall: GateRedecideForm = {
  name: 'a root default reads through a call a grandchild a later sibling admits',
  schema: {
    type: 'object',
    properties: {
      f: { type: 'string' },
      sub: {
        type: 'object',
        properties: {
          x: { type: 'string', controls: { active: '../../b === 1' } },
        },
      },
      b: { type: 'number' },
    },
    allOf: [
      {
        controls: { active: 'String(./sub/x) === "y"' },
        properties: { f: { default: 'B' } },
      },
    ],
  },
  load: { sub: { x: 'y' }, b: 1 },
  value: { f: 'B', sub: { x: 'y' }, b: 1 },
};

/** E2c with the read inside a call, so the decision keeps no remembered input values. */
const laterSiblingTypeThroughCall: GateRedecideForm = {
  name: 'a root type narrowing reads through a call a grandchild a later sibling admits',
  schema: {
    type: 'object',
    properties: {
      f: { type: ['string', 'number'] },
      sub: {
        type: 'object',
        properties: {
          x: { type: 'string', controls: { active: '../../b === 1' } },
        },
      },
      b: { type: 'number' },
    },
    allOf: [
      {
        controls: { active: 'String(./sub/x) === "y"' },
        properties: { f: { type: 'number' } },
      },
    ],
  },
  load: { f: 3, sub: { x: 'y' }, b: 1 },
  value: { f: 3, sub: { x: 'y' }, b: 1 },
  types: { '/f': ['number'] },
};

/** A derived value written in the same settlement admits a grandchild a root type narrowing reads (second compute pass). */
const derivedSecondPassType: GateRedecideForm = {
  name: 'a root type narrowing reads a grandchild a derived rule admits in a later pass',
  schema: {
    type: 'object',
    properties: {
      f: { type: ['string', 'number'] },
      sub: {
        type: 'object',
        properties: {
          x: { type: 'string', controls: { active: '../../d === 1' } },
        },
      },
      d: { type: 'number', controls: { derived: '../src' } },
      src: { type: 'number' },
    },
    allOf: [
      {
        controls: { active: "./sub/x === 'y'" },
        properties: { f: { type: 'number' } },
      },
    ],
  },
  load: { f: 3, sub: { x: 'y' }, src: 1 },
  value: { f: 3, sub: { x: 'y' }, d: 1, src: 1 },
  types: { '/f': ['number'] },
};

/** A sibling's gate reads a path the other sibling creates after the first finished (attack scene 1). */
const finishedSibling: GateRedecideForm = {
  name: 'a finished sibling reads a path the next sibling creates',
  schema: {
    type: 'object',
    properties: {
      ship: {
        type: 'object',
        properties: {
          receipt: {
            type: 'string',
            default: 'r',
            controls: { active: '../../pay/approval !== undefined' },
          },
        },
      },
      pay: {
        type: 'object',
        properties: {
          ok: { type: 'boolean' },
          approval: {
            type: 'string',
            default: 'a',
            controls: { active: '../ok === true' },
          },
        },
      },
    },
  },
  load: { pay: { ok: true } },
  value: { ship: { receipt: 'r' }, pay: { ok: true, approval: 'a' } },
};

/** The read path enters only in the child's second round (attack scene 2). */
const descendantSecondRound: GateRedecideForm = {
  name: "a root gate reads a path made in a child's second round",
  schema: {
    type: 'object',
    properties: {
      banner: { type: ['string', 'number'] },
      c: {
        type: 'object',
        properties: {
          permit: {
            type: 'string',
            controls: { active: '../ready === "y"' },
          },
          ready: {
            type: 'string',
            controls: { active: '../seed === 1' },
          },
          seed: { type: 'number' },
        },
      },
    },
    allOf: [
      {
        controls: { active: "./c/permit === 'p'" },
        properties: { banner: { type: 'number' } },
      },
    ],
  },
  load: { banner: 3, c: { permit: 'p', ready: 'y', seed: 1 } },
  value: { banner: 3, c: { permit: 'p', ready: 'y', seed: 1 } },
  types: { '/banner': ['number'] },
};

/** The reader sits two levels above the created path (attack scene 3). */
const twoLevelsUp: GateRedecideForm = {
  name: 'a gate two levels above reads a created grandchild',
  schema: {
    type: 'object',
    properties: {
      label: { type: ['string', 'number'] },
      a: {
        type: 'object',
        properties: {
          b: {
            type: 'object',
            properties: {
              zip: {
                type: 'string',
                controls: { active: '../../../flag === 1' },
              },
            },
          },
        },
      },
      flag: { type: 'number' },
    },
    allOf: [
      {
        controls: { active: './a/b/zip !== undefined' },
        properties: { label: { type: 'number' } },
      },
    ],
  },
  load: { label: 2, a: { b: { zip: 'z' } }, flag: 1 },
  value: { label: 2, a: { b: { zip: 'z' } }, flag: 1 },
  types: { '/label': ['number'] },
};

/** A path exists while a derived value is pending and leaves when it arrives (attack scene 6). */
const transientValue: GateRedecideForm = {
  name: 'a reader that decided on a transient path decides again when it leaves',
  schema: {
    type: 'object',
    properties: {
      p: {
        type: 'object',
        properties: {
          permit: {
            type: 'string',
            default: 't',
            controls: { active: '../../d === undefined' },
          },
        },
      },
      s: {
        type: 'object',
        properties: {
          stamp: {
            type: 'string',
            default: 's',
            controls: { active: '../../p/permit !== undefined' },
          },
        },
      },
      d: { type: 'string', controls: { derived: '../src' } },
      src: { type: 'string', default: 'x' },
    },
  },
  load: {},
  value: { d: 'x', src: 'x' },
};

/** A positional read over an empty array, then its first item (attack scene 7). */
const firstItem: GateRedecideForm = {
  name: 'a positional read over an array that receives its first item',
  schema: {
    type: 'object',
    properties: {
      order: {
        type: 'object',
        properties: {
          box: {
            type: 'string',
            default: 'cold',
            controls: { active: '../../items/0/cold === true' },
          },
        },
      },
      items: {
        type: 'array',
        items: { type: 'object', properties: { cold: { type: 'boolean' } } },
        default: [{ cold: true }],
      },
    },
  },
  load: {},
  value: { order: { box: 'cold' }, items: [{ cold: true }] },
};

/** A child that exists only by a gate reads a path a later sibling's gate creates (attack scene 11). */
const readerCreatedInRound: GateRedecideForm = {
  name: 'a child created in the round reads a path a later sibling creates',
  schema: {
    type: 'object',
    properties: {
      k: { type: 'number' },
      chk: {
        type: 'object',
        controls: { active: '../k === 1' },
        properties: {
          box: {
            type: 'string',
            default: 'b',
            controls: { active: '../../num !== undefined' },
          },
        },
      },
      num: { type: 'string', default: 'n', controls: { active: '../k === 1' } },
    },
  },
  load: { k: 1 },
  value: { k: 1, chk: { box: 'b' }, num: 'n' },
};

/** A load protects the value another host reads even when its formula is live. */
const suppliedValue: GateRedecideForm = {
  name: 'a gate reads a supplied load value protected from its formula',
  schema: {
    type: 'object',
    properties: {
      t: {
        type: 'object',
        properties: {
          total: {
            type: 'string',
            default: 'six',
            controls: { active: '../../o/qty === 6' },
          },
        },
      },
      o: {
        type: 'object',
        properties: {
          qty: { type: 'integer', controls: { derived: '../n * 6' } },
          n: { type: 'integer', default: 1 },
        },
      },
    },
  },
  load: { o: { qty: 1 } },
  value: { o: { qty: 1, n: 1 } },
  freshSnapshot: { t: { total: 'six' }, o: { qty: 6, n: 1 } },
};

/** Forms whose settled readings must not depend on the order of sibling properties. */
export const gateRedecideForms: readonly GateRedecideForm[] = [
  derivedEntry,
  laterSiblingPresence,
  laterSiblingType,
  laterSiblingPresenceThroughCall,
  laterSiblingTypeThroughCall,
  derivedSecondPassType,
  finishedSibling,
  descendantSecondRound,
  twoLevelsUp,
  transientValue,
  firstItem,
  readerCreatedInRound,
  suppliedValue,
];

/**
 * A chain of gates on the root: each field is admitted by the value of the one before it.
 * @param length - Number of gated fields after the seed
 * @returns The schema, declared last link first, and the value every link must reach
 */
export const createGateChain = (
  length: number,
): { schema: BlueprintSchema; value: Record<string, unknown> } => {
  const properties: Record<string, BlueprintSchema> = {};
  const value: Record<string, unknown> = {};
  for (let index = length; index >= 1; index--) {
    const previous = index === 1 ? '../s0 === 1' : `../c${index - 1} === "v"`;
    properties['c' + index] = {
      type: 'string',
      default: 'v',
      controls: { active: previous },
    };
    value['c' + index] = 'v';
  }
  properties.s0 = { type: 'number' };
  value.s0 = 1;
  return { schema: { type: 'object', properties }, value };
};
