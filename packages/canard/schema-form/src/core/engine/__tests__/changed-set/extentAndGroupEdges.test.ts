// Design 3 section 4 scene 4: extent and group edges. For the tuple, trailing-empty and virtual
// group scenes (the facts scenes 4a to 4c beside them), every reading that changes against its
// predecessor must be reached by scene 1's record, by its parent's entry (sentence 9) or by a
// member-to-group edge; a change reached by none is marked UNREACHED.
import { expect, it } from 'vitest';

import './fixtures/probe/installEngineProbe';
import { createCorpus } from './fixtures/corpus/createCorpus';
import { type EdgeObservation, observeEdges } from './fixtures/journal/observeEdges';

/** Virtual groups of the scenes and the pointers whose values each scene records. */
const SCENES: Readonly<Record<string, { readonly groups: Record<string, string[]>; readonly watched: string[] }>> = {
  'facts s4a virtual group pair': { groups: { '/pair': ['/a', '/b'] }, watched: ['', '/pair'] },
  'facts s4b fixed-prefix tuple loaded empty': { groups: {}, watched: [''] },
  'facts s4c undeclared keys removed and merged back': { groups: {}, watched: [''] },
  'facts s4c undeclared keys reordered by overwrite': { groups: {}, watched: [''] },
  'scene 4 tuple loaded empty, /1 written': { groups: {}, watched: [''] },
  'scene 4 eight nullable items with omitTrailingEmpty': { groups: {}, watched: ['', '/list'] },
  'scene 4 virtual pair over a and b': { groups: { '/pair': ['/a', '/b'] }, watched: ['', '/pair'] },
};

/** Records, changed readings with what reaches them, and public values, as the trunk shows them. */
const EXPECTED: Readonly<Record<string, EdgeObservation>> = {
  "facts s4a virtual group pair": {
    records: [
      "1 /a <- \"z\" solve 1:  /a /pair",
      "2 /b <- \"w\" solve 1:  /b /pair",
      "3 /pair <- [\"p\",\"q\"] solve 1:  /a /b /pair",
    ],
    changes: [
      "1 /a <- \"z\" solve 1 /: value, localOutput, output [recorded]",
      "1 /a <- \"z\" solve 1 /a: value, localOutput, output [recorded]",
      "1 /a <- \"z\" solve 1 /pair: value [recorded]",
      "2 /b <- \"w\" solve 1 /: value, localOutput, output [recorded]",
      "2 /b <- \"w\" solve 1 /b: value, localOutput, output [recorded]",
      "2 /b <- \"w\" solve 1 /pair: value [recorded]",
      "3 /pair <- [\"p\",\"q\"] solve 1 /: value, localOutput, output [recorded]",
      "3 /pair <- [\"p\",\"q\"] solve 1 /a: value, localOutput, output [recorded]",
      "3 /pair <- [\"p\",\"q\"] solve 1 /b: value, localOutput, output [recorded]",
      "3 /pair <- [\"p\",\"q\"] solve 1 /pair: value [recorded]",
    ],
    values: [
      "load / = {\"a\":\"x\",\"b\":\"y\"}",
      "load /pair = [\"x\",\"y\"]",
      "1 /a <- \"z\" / = {\"a\":\"z\",\"b\":\"y\"}",
      "1 /a <- \"z\" /pair = [\"z\",\"y\"]",
      "2 /b <- \"w\" / = {\"a\":\"z\",\"b\":\"w\"}",
      "2 /b <- \"w\" /pair = [\"z\",\"w\"]",
      "3 /pair <- [\"p\",\"q\"] / = {\"a\":\"p\",\"b\":\"q\"}",
      "3 /pair <- [\"p\",\"q\"] /pair = [\"p\",\"q\"]",
    ],
  },
  "facts s4b fixed-prefix tuple loaded empty": {
    records: [
      "1 /1 <- \"b\" solve 1:  /0 /1",
      "2 /0 <- \"a\" solve 1:  /0",
      "3 /1 <- undefined solve 1:  /1",
    ],
    changes: [
      "1 /1 <- \"b\" solve 1 /: value, localOutput, output [recorded]",
      "1 /1 <- \"b\" solve 1 /0: localOutput, output [recorded]",
      "1 /1 <- \"b\" solve 1 /1: value, localOutput, output [recorded]",
      "2 /0 <- \"a\" solve 1 /: value, localOutput, output [recorded]",
      "2 /0 <- \"a\" solve 1 /0: value, localOutput, output [recorded]",
      "3 /1 <- undefined solve 1 /: value, localOutput, output [recorded]",
      "3 /1 <- undefined solve 1 /1: value, localOutput, output [recorded]",
    ],
    values: [
      "load / = []",
      "1 /1 <- \"b\" / = [null,\"b\"]",
      "2 /0 <- \"a\" / = [\"a\",\"b\"]",
      "3 /1 <- undefined / = [\"a\",null]",
    ],
  },
  "facts s4c undeclared keys removed and merged back": {
    records: [
      "1 / <- {\"y\":2} solve 1:  /a",
      "2 / <- {\"z\":1} option 2 solve 1: ",
      "3 /a <- \"s\" solve 1:  /a",
      "4 / <- {\"w\":3} option 2 solve 1: ",
    ],
    changes: [
      "1 / <- {\"y\":2} solve 1 /: value, localOutput, output [recorded]",
      "2 / <- {\"z\":1} option 2 solve 1 /: value, localOutput, output [recorded]",
      "3 /a <- \"s\" solve 1 /: value, localOutput, output [recorded]",
      "3 /a <- \"s\" solve 1 /a: value, localOutput, output [recorded]",
      "4 / <- {\"w\":3} option 2 solve 1 /: value, localOutput, output [recorded]",
    ],
    values: [
      "load / = {\"z\":1,\"y\":2}",
      "1 / <- {\"y\":2} / = {\"y\":2}",
      "2 / <- {\"z\":1} option 2 / = {\"y\":2,\"z\":1}",
      "3 /a <- \"s\" / = {\"a\":\"s\",\"y\":2,\"z\":1}",
      "4 / <- {\"w\":3} option 2 / = {\"a\":\"s\",\"y\":2,\"z\":1,\"w\":3}",
    ],
  },
  "facts s4c undeclared keys reordered by overwrite": {
    records: [
      "2 /a <- \"s\" solve 1:  /a",
    ],
    changes: [
      "2 /a <- \"s\" solve 1 /: value, localOutput, output [recorded]",
      "2 /a <- \"s\" solve 1 /a: value, localOutput, output [recorded]",
    ],
    values: [
      "load / = {\"z\":1,\"y\":2}",
      "1 / <- {\"y\":2,\"z\":1} / = {\"z\":1,\"y\":2}",
      "2 /a <- \"s\" / = {\"a\":\"s\",\"z\":1,\"y\":2}",
    ],
  },
  "scene 4 tuple loaded empty, /1 written": {
    records: [
      "1 /1 <- \"b\" solve 1:  /0 /1",
    ],
    changes: [
      "1 /1 <- \"b\" solve 1 /: value, localOutput, output [recorded]",
      "1 /1 <- \"b\" solve 1 /0: localOutput, output [recorded]",
      "1 /1 <- \"b\" solve 1 /1: value, localOutput, output [recorded]",
    ],
    values: [
      "load / = []",
      "1 /1 <- \"b\" / = [null,\"b\"]",
    ],
  },
  "scene 4 eight nullable items with omitTrailingEmpty": {
    records: [
      "1 /list/7 <- null solve 1:  /list /list/7",
      "2 /list/3 <- null solve 1:  /list /list/3",
    ],
    changes: [
      "1 /list/7 <- null solve 1 /: value, localOutput, output [recorded]",
      "1 /list/7 <- null solve 1 /list: value, localOutput, output [recorded]",
      "1 /list/7 <- null solve 1 /list/7: value, localOutput, output [recorded]",
      "2 /list/3 <- null solve 1 /: value, localOutput, output [recorded]",
      "2 /list/3 <- null solve 1 /list: value, localOutput, output [recorded]",
      "2 /list/3 <- null solve 1 /list/3: value, localOutput, output [recorded]",
    ],
    values: [
      "load / = {\"list\":[\"a\",\"b\",\"c\",\"d\",\"e\",\"f\",\"g\",\"h\"]}",
      "load /list = [\"a\",\"b\",\"c\",\"d\",\"e\",\"f\",\"g\",\"h\"]",
      "1 /list/7 <- null / = {\"list\":[\"a\",\"b\",\"c\",\"d\",\"e\",\"f\",\"g\"]}",
      "1 /list/7 <- null /list = [\"a\",\"b\",\"c\",\"d\",\"e\",\"f\",\"g\",null]",
      "2 /list/3 <- null / = {\"list\":[\"a\",\"b\",\"c\",null,\"e\",\"f\",\"g\"]}",
      "2 /list/3 <- null /list = [\"a\",\"b\",\"c\",null,\"e\",\"f\",\"g\",null]",
    ],
  },
  "scene 4 virtual pair over a and b": {
    records: [
      "1 /a <- \"\" solve 1:  /a /pair",
    ],
    changes: [
      "1 /a <- \"\" solve 1 /: value, localOutput, output [recorded]",
      "1 /a <- \"\" solve 1 /a: value, localOutput, output [recorded]",
      "1 /a <- \"\" solve 1 /pair: value [recorded]",
    ],
    values: [
      "load / = {\"a\":\"x\",\"b\":\"y\"}",
      "load /pair = [\"x\",\"y\"]",
      "1 /a <- \"\" / = {\"b\":\"y\"}",
      "1 /a <- \"\" /pair = [\"\",\"y\"]",
      "2 /a <- undefined / = {\"b\":\"y\"}",
      "2 /a <- undefined /pair = [\"\",\"y\"]",
    ],
  },
};

const corpus = createCorpus();

for (const [name, { groups, watched }] of Object.entries(SCENES))
  it(`every changed reading is reached by the record or an edge in ${name}`, async () => {
    const scene = corpus.find((candidate) => candidate.name === name)!;
    const observed = await observeEdges(scene, groups, watched);
    expect(observed).toEqual(EXPECTED[name]);
    expect(observed.changes.filter((line) => line.endsWith('[UNREACHED]'))).toEqual([]);
  });
