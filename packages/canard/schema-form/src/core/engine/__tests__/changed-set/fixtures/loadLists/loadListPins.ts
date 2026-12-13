// Measured by loadListsReader.scaling.test.ts on the present code; each value is what the engine did, not a target.

/** Per family: Solves with lists, pointers compared, array identity, pointers before the start, not live rows. */
export const FAMILY_FACTS: Readonly<Record<string, string>> = {
  'K':
    '110 Solves with lists of 250; loadTypes 5354 pointers (3337 the same array object, 2017 another), loadStrategies 5353; 4 before the start; not live rows {"field address absent":1}',
  'views':
    '9 Solves with lists of 22; loadTypes 58 pointers (58 the same array object, 0 another), loadStrategies 58; 0 before the start; not live rows {}',
  'otherFamily':
    '12 Solves with lists of 37; loadTypes 58 pointers (54 the same array object, 4 another), loadStrategies 54; 0 before the start; not live rows {"field address absent":4}',
  'findings':
    '4 Solves with lists of 13; loadTypes 22 pointers (21 the same array object, 1 another), loadStrategies 21; 0 before the start; not live rows {"field address absent":1}',
  'prover':
    '17 Solves with lists of 52; loadTypes 93 pointers (84 the same array object, 9 another), loadStrategies 84; 3 before the start; not live rows {"field address absent":9}',
  'failure':
    '4 Solves with lists of 18; loadTypes 19 pointers (19 the same array object, 0 another), loadStrategies 19; 0 before the start; not live rows {}',
  'notLive':
    '10 Solves with lists of 20; loadTypes 51 pointers (36 the same array object, 15 another), loadStrategies 38; 0 before the start; not live rows {"field address absent":13}',
  'presence':
    '9 Solves with lists of 30; loadTypes 136 pointers (131 the same array object, 5 another), loadStrategies 131; 5 before the start; not live rows {"field address absent":5}',
  'ruleReading':
    '15 Solves with lists of 38; loadTypes 85 pointers (74 the same array object, 11 another), loadStrategies 75; 7 before the start; not live rows {"field address absent":10}',
  'order':
    '4 Solves with lists of 14; loadTypes 82 pointers (74 the same array object, 8 another), loadStrategies 82; 0 before the start; not live rows {}',
  'terminal':
    '3 Solves with lists of 9; loadTypes 15 pointers (15 the same array object, 0 another), loadStrategies 15; 0 before the start; not live rows {}',
  'keptReading':
    '9 Solves with lists of 40; loadTypes 40 pointers (39 the same array object, 1 another), loadStrategies 39; 3 before the start; not live rows {"field address absent":1}',
  'pathRead':
    '10 Solves with lists of 30; loadTypes 63 pointers (51 the same array object, 12 another), loadStrategies 51; 0 before the start; not live rows {"field address absent":12}',
  'delivery':
    '6 Solves with lists of 13; loadTypes 35 pointers (35 the same array object, 0 another), loadStrategies 35; 0 before the start; not live rows {}',
  'context':
    '4 Solves with lists of 9; loadTypes 15 pointers (15 the same array object, 0 another), loadStrategies 15; 0 before the start; not live rows {}',
  'flagReading':
    '17 Solves with lists of 63; loadTypes 82 pointers (81 the same array object, 1 another), loadStrategies 81; 0 before the start; not live rows {"field address absent":1}',
  'flagReview':
    '10 Solves with lists of 13; loadTypes 41 pointers (37 the same array object, 4 another), loadStrategies 37; 0 before the start; not live rows {"field address absent":4}',
  'opening':
    '6 Solves with lists of 9; loadTypes 25 pointers (24 the same array object, 1 another), loadStrategies 25; 9 before the start; not live rows {}',
  'scale 256':
    '260 Solves with lists of 261; loadTypes 67621 pointers (34981 the same array object, 32640 another), loadStrategies 67621; 0 before the start; not live rows {}',
};

/** Product operations on the published lists, by `<list> | <operation> | <caller file> | <its caller file>`, over every family. */
export const PRODUCT_READS: Readonly<Record<string, number>> = {
  'loadStrategies | get | settle/utils/loadProtection/createProtectionTypeReader.ts | settle/utils/loadProtection/mergeLoadValues.ts':
    34988,
  'loadStrategies | handed to createProtectionTypeReader | settle/operation/operation.ts | settle/entries/utils/inputs/runRecordOperation.ts':
    518,
  'loadStrategies | handed to createProtectionTypeReader | settle/solve/utils/view/createDefaultPlacesReader.ts | settle/solve/utils/view/createSolvedView.ts':
    519,
  'loadStrategies | view member | settle/operation/operation.ts | settle/entries/utils/inputs/runRecordOperation.ts':
    518,
  'loadTypes | get | settle/utils/loadProtection/createProtectionTypeReader.ts | settle/utils/loadProtection/acceptsInitialValue.ts':
    4492,
  'loadTypes | get | settle/utils/loadProtection/createProtectionTypeReader.ts | settle/utils/loadProtection/readInitialPortions.ts':
    71464,
  'loadTypes | handed to createProtectionTypeReader | settle/operation/operation.ts | settle/entries/utils/inputs/runRecordOperation.ts':
    518,
  'loadTypes | handed to createProtectionTypeReader | settle/solve/utils/view/createDefaultPlacesReader.ts | settle/solve/utils/view/createSolvedView.ts':
    519,
  'loadTypes | view member | settle/operation/operation.ts | settle/entries/utils/inputs/runRecordOperation.ts':
    1036,
};

/** Pointers with more than one entry candidate at or after the start, over every family. */
export const CANDIDATE_HOLDERS: Readonly<Record<string, number>> = {
  '1 live 1 not live -> frozen holds live #1, product holds live #1': 2,
  '0 live 2 not live -> frozen holds not live #1, product holds not live #1': 1,
};

/** Map entries the merge wrote, per scale row and step, by size. */
export const ENTRIES_WRITTEN: Readonly<Record<number, Readonly<Record<string, string>>>> = {
  64: {
    'scale leaf-write load':
      '1 Solves with lists, loadTypes 79, loadStrategies 79',
    'scale loop-discovery load':
      '1 Solves with lists, loadTypes 69, loadStrategies 69',
    'scale object-write load':
      '1 Solves with lists, loadTypes 67, loadStrategies 67',
    'scale load load':
      '1 Solves with lists, loadTypes 256, loadStrategies 256',
    'scale load-defaults load':
      '65 Solves with lists, loadTypes 4225, loadStrategies 4225',
    'scale array-front-insert load':
      '1 Solves with lists, loadTypes 82, loadStrategies 82',
    'scale context-change load':
      '1 Solves with lists, loadTypes 66, loadStrategies 66',
    'scale subtree-reset load':
      '1 Solves with lists, loadTypes 82, loadStrategies 82',
    'scale subtree-reset 2 operation':
      '1 Solves with lists, loadTypes 82, loadStrategies 82',
    'scale batch-write load':
      '1 Solves with lists, loadTypes 65, loadStrategies 65',
    'scale commit load':
      '1 Solves with lists, loadTypes 65, loadStrategies 65',
    'scale delivery load':
      '1 Solves with lists, loadTypes 82, loadStrategies 82',
  },
  256: {
    'scale leaf-write load':
      '1 Solves with lists, loadTypes 271, loadStrategies 271',
    'scale loop-discovery load':
      '1 Solves with lists, loadTypes 261, loadStrategies 261',
    'scale object-write load':
      '1 Solves with lists, loadTypes 259, loadStrategies 259',
    'scale load load':
      '1 Solves with lists, loadTypes 1024, loadStrategies 1024',
    'scale load-defaults load':
      '257 Solves with lists, loadTypes 66049, loadStrategies 66049',
    'scale array-front-insert load':
      '1 Solves with lists, loadTypes 274, loadStrategies 274',
    'scale context-change load':
      '1 Solves with lists, loadTypes 258, loadStrategies 258',
    'scale subtree-reset load':
      '1 Solves with lists, loadTypes 274, loadStrategies 274',
    'scale subtree-reset 2 operation':
      '1 Solves with lists, loadTypes 274, loadStrategies 274',
    'scale batch-write load':
      '1 Solves with lists, loadTypes 257, loadStrategies 257',
    'scale commit load':
      '1 Solves with lists, loadTypes 257, loadStrategies 257',
    'scale delivery load':
      '1 Solves with lists, loadTypes 274, loadStrategies 274',
  },
  1024: {
    'scale leaf-write load':
      '1 Solves with lists, loadTypes 1039, loadStrategies 1039',
    'scale loop-discovery load':
      '1 Solves with lists, loadTypes 1029, loadStrategies 1029',
    'scale object-write load':
      '1 Solves with lists, loadTypes 1027, loadStrategies 1027',
    'scale load load':
      '1 Solves with lists, loadTypes 4096, loadStrategies 4096',
    'scale load-defaults load':
      '1025 Solves with lists, loadTypes 1050625, loadStrategies 1050625',
    'scale array-front-insert load':
      '1 Solves with lists, loadTypes 1042, loadStrategies 1042',
    'scale context-change load':
      '1 Solves with lists, loadTypes 1026, loadStrategies 1026',
    'scale subtree-reset load':
      '1 Solves with lists, loadTypes 1042, loadStrategies 1042',
    'scale subtree-reset 2 operation':
      '1 Solves with lists, loadTypes 1042, loadStrategies 1042',
    'scale batch-write load':
      '1 Solves with lists, loadTypes 1025, loadStrategies 1025',
    'scale commit load':
      '1 Solves with lists, loadTypes 1025, loadStrategies 1025',
    'scale delivery load':
      '1 Solves with lists, loadTypes 1042, loadStrategies 1042',
  },
};

/** Opening facts of the R6 scenes and openingScope after their load: openings, load protection and both walks' lists. */
export const OPENING_FACTS: readonly string[] = [
  'R6 open /host, then write /before 1 /on <- false solve 1 /host live true opening true openingLoad false',
  'R6 open /host, then write /before 1 /on <- false solve 1 /host/k live true opening false openingLoad true',
  'R6 open /host, then write /before 1 /on <- false solve 1 frozen loadProtection {"scopes":[["host","k"]],"defaults":[null],"anchors":[{"source":{"slot":"/\\"host\\"","path":["host","k"],"template":3,"value":"a"},"origin":{"kind":"input"}}],"enclosures":[{"slot":"/\\"host\\"","path":["host"],"template":3,"value":{"k":"a"}}]}',
  'R6 open /host, then write /before 1 /on <- false solve 1 frozen loadTypes /host=object /host/k=string /after=string',
  'R6 open /host, then write /before 1 /on <- false solve 1 frozen loadStrategies /host=branch /host/k=terminal /after=terminal',
  'R6 open /host, then write /before 1 /on <- false solve 1 product loadProtection {"scopes":[["host","k"]],"defaults":[null],"anchors":[{"source":{"slot":"/\\"host\\"","path":["host","k"],"template":3,"value":"a"},"origin":{"kind":"input"}}],"enclosures":[{"slot":"/\\"host\\"","path":["host"],"template":3,"value":{"k":"a"}}]}',
  'R6 open /host, then write /before 1 /on <- false solve 1 product loadTypes /host=object /host/k=string /after=string',
  'R6 open /host, then write /before 1 /on <- false solve 1 product loadStrategies /host=branch /host/k=terminal /after=terminal',
  'R6 open /host, then write /before 2 /before <- "x" solve 1 frozen loadProtection absent',
  'R6 open /host, then write /before 2 /before <- "x" solve 1 frozen loadTypes absent',
  'R6 open /host, then write /before 2 /before <- "x" solve 1 frozen loadStrategies absent',
  'R6 open /host, then write /before 2 /before <- "x" solve 1 product loadProtection absent',
  'R6 open /host, then write /before 2 /before <- "x" solve 1 product loadTypes absent',
  'R6 open /host, then write /before 2 /before <- "x" solve 1 product loadStrategies absent',
  'R6 open /host, then write /after 1 /on <- false solve 1 /host live true opening true openingLoad false',
  'R6 open /host, then write /after 1 /on <- false solve 1 /host/k live true opening false openingLoad true',
  'R6 open /host, then write /after 1 /on <- false solve 1 frozen loadProtection {"scopes":[["host","k"]],"defaults":[null],"anchors":[{"source":{"slot":"/\\"host\\"","path":["host","k"],"template":3,"value":"a"},"origin":{"kind":"input"}}],"enclosures":[{"slot":"/\\"host\\"","path":["host"],"template":3,"value":{"k":"a"}}]}',
  'R6 open /host, then write /after 1 /on <- false solve 1 frozen loadTypes /host=object /host/k=string /after=string',
  'R6 open /host, then write /after 1 /on <- false solve 1 frozen loadStrategies /host=branch /host/k=terminal /after=terminal',
  'R6 open /host, then write /after 1 /on <- false solve 1 product loadProtection {"scopes":[["host","k"]],"defaults":[null],"anchors":[{"source":{"slot":"/\\"host\\"","path":["host","k"],"template":3,"value":"a"},"origin":{"kind":"input"}}],"enclosures":[{"slot":"/\\"host\\"","path":["host"],"template":3,"value":{"k":"a"}}]}',
  'R6 open /host, then write /after 1 /on <- false solve 1 product loadTypes /host=object /host/k=string /after=string',
  'R6 open /host, then write /after 1 /on <- false solve 1 product loadStrategies /host=branch /host/k=terminal /after=terminal',
  'R6 open /host, then write /after 2 /after <- "y" solve 1 frozen loadProtection absent',
  'R6 open /host, then write /after 2 /after <- "y" solve 1 frozen loadTypes absent',
  'R6 open /host, then write /after 2 /after <- "y" solve 1 frozen loadStrategies absent',
  'R6 open /host, then write /after 2 /after <- "y" solve 1 product loadProtection absent',
  'R6 open /host, then write /after 2 /after <- "y" solve 1 product loadTypes absent',
  'R6 open /host, then write /after 2 /after <- "y" solve 1 product loadStrategies absent',
  'openingScope opening in the middle 1 /on <- false solve 1 /c live true opening true openingLoad false',
  'openingScope opening in the middle 1 /on <- false solve 1 /c/k live true opening false openingLoad true',
  'openingScope opening in the middle 1 /on <- false solve 1 /c/d live true opening false openingLoad true',
  'openingScope opening in the middle 1 /on <- false solve 1 frozen loadProtection {"scopes":[["c","k"],["c","d"]],"defaults":[null,null],"anchors":[{"source":{"slot":"/\\"c\\"","path":["c","k"],"template":3,"value":"x"},"origin":{"kind":"input"}},{"source":{"slot":"/\\"c\\"","path":["c","d"],"template":3},"origin":{"kind":"input"}}],"enclosures":[{"slot":"/\\"c\\"","path":["c"],"template":3,"value":{"k":"x"}}]}',
  'openingScope opening in the middle 1 /on <- false solve 1 frozen loadTypes /c=object /c/k=string /c/d=string /z=string',
  'openingScope opening in the middle 1 /on <- false solve 1 frozen loadStrategies /c=branch /c/k=terminal /c/d=terminal /z=terminal',
  'openingScope opening in the middle 1 /on <- false solve 1 product loadProtection {"scopes":[["c","k"],["c","d"]],"defaults":[null,null],"anchors":[{"source":{"slot":"/\\"c\\"","path":["c","k"],"template":3,"value":"x"},"origin":{"kind":"input"}},{"source":{"slot":"/\\"c\\"","path":["c","d"],"template":3},"origin":{"kind":"input"}}],"enclosures":[{"slot":"/\\"c\\"","path":["c"],"template":3,"value":{"k":"x"}}]}',
  'openingScope opening in the middle 1 /on <- false solve 1 product loadTypes /c=object /c/k=string /c/d=string /z=string',
  'openingScope opening in the middle 1 /on <- false solve 1 product loadStrategies /c=branch /c/k=terminal /c/d=terminal /z=terminal',
  'openingScope opening in the middle 2 /a <- "b" solve 1 frozen loadProtection absent',
  'openingScope opening in the middle 2 /a <- "b" solve 1 frozen loadTypes absent',
  'openingScope opening in the middle 2 /a <- "b" solve 1 frozen loadStrategies absent',
  'openingScope opening in the middle 2 /a <- "b" solve 1 product loadProtection absent',
  'openingScope opening in the middle 2 /a <- "b" solve 1 product loadTypes absent',
  'openingScope opening in the middle 2 /a <- "b" solve 1 product loadStrategies absent',
];
