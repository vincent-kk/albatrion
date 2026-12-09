/**
 * Pinned records of presenceByTree.test.ts, read from runs on the present engine at 43df3cc68.
 * Three X1 differences refute the design's `lists` for a front removal of a list (families K and
 * otherFamily); theorem U read by object identity is refuted in every family (every field object is
 * new in every Solve), and holds read by liveness and public children (unnamedChanged empty).
 */
export const PRESENCE_PINS: {
  readonly families: Record<string, unknown>;
  readonly scale: Record<string, unknown>;
  readonly builder: Record<string, unknown>;
  readonly scenes: Record<string, unknown>;
} = {
  families: {
    K: {
      solves: 209,
      asked: 9398,
      differences: [
        'facts s3b insert at the head of a list 3 remove(0) solve 1 #3 /list/0 present true frozen false by lists',
      ],
      departures: 5,
      w: [],
      theorem: {
        compared: 9338,
        replaced: 9331,
        added: 7,
        unnamed: 6578,
        noTree: 2,
      },
      unnamedAtEnd: 6578,
      unnamedChanged: [],
      parents: {
        checked: 9331,
        exceptions: [],
        noTree: 2,
      },
      departureRoots: {
        'rule 3 (no public child)': [
          'facts s2c branch closes to terminal and reopens 1 /on <- true solve 1 #3 /c/k rule 3 (no public child)',
          'facts s2c branch closes to terminal and reopens 4 /on <- true solve 1 #4 /c/k rule 3 (no public child)',
        ],
        'rule 3 (every public child routed to)': [
          'facts s3b insert at the head of a list 3 remove(0) solve 1 #3 /list/0 rule 3 (every public child routed to)',
        ],
        'rule 1': [
          'facts x7 the gate on the defaulted child 2 /p/x <- 0 solve 1 #4 /p/z rule 1',
          'scene 2 middle property gated off and on 1 /on <- false solve 1 #4 /o/b rule 1',
        ],
      },
      presenceLookups: {
        max: 80,
        total: 6645,
      },
    },
    view: {
      solves: 14,
      asked: 84,
      differences: [],
      departures: 5,
      w: [],
      theorem: {
        compared: 86,
        replaced: 85,
        added: 1,
        unnamed: 25,
        noTree: 0,
      },
      unnamedAtEnd: 25,
      unnamedChanged: [],
      parents: {
        checked: 84,
        exceptions: [],
        noTree: 0,
      },
      departureRoots: {
        'rule 1': [
          'N1 a gate changes the node type of box and back 1 /k <- 1 solve 1 #3 /box/a rule 1',
          'N1 a gate changes the node type of box and back 1 /k <- 1 solve 1 #4 /box/b rule 1',
          'N5 two gated fields with derived keys leave in one Solve 1 /on <- false solve 1 #3 /g1 rule 1',
          'N5 two gated fields with derived keys leave in one Solve 1 /on <- false solve 1 #4 /g2 rule 1',
        ],
        'rule 3 (no public child)': [
          'N7 a host closes to terminal and commits, then an unrelated write 1 /on <- true solve 1 #3 /host/k rule 3 (no public child)',
        ],
      },
      presenceLookups: {
        max: 7,
        total: 26,
      },
    },
    otherFamily: {
      solves: 26,
      asked: 118,
      differences: [
        'S6 two list objects swap places before a trailing sibling 2 /list remove(0) then push solve 1 #2 /list/0 present true frozen false by lists',
        'S6 two list objects swap places before a trailing sibling 2 /list remove(0) then push solve 1 #3 /list/0/v present true frozen false by inherited',
      ],
      departures: 13,
      w: [],
      theorem: {
        compared: 133,
        replaced: 126,
        added: 7,
        unnamed: 14,
        noTree: 0,
      },
      unnamedAtEnd: 14,
      unnamedChanged: [],
      parents: {
        checked: 118,
        exceptions: [],
        noTree: 0,
      },
      departureRoots: {
        'rule 1': [
          'S1 a union host turns string while its child holds a string flag 1 /box <- "s" solve 1 #2 /box/f rule 1',
          'S4 a derived list grows and shrinks through discovery layouts 2 /n <- 0 solve 1 #4 /list/1 rule 1',
          'S4 a derived list grows and shrinks through discovery layouts 2 /n <- 0 solve 1 #5 /list/2 rule 1',
          'S4b one derived list grows through discovery while another shrinks, in one Solve 1 /n <- 2 solve 1 #6 /shrinks/1 rule 1',
          'S4b one derived list grows through discovery while another shrinks, in one Solve 1 /n <- 2 solve 1 #7 /shrinks/2 rule 1',
          'S4b one derived list grows through discovery while another shrinks, in one Solve 2 /n <- 0 solve 1 #8 /grows/1 rule 1',
          'S4b one derived list grows through discovery while another shrinks, in one Solve 2 /n <- 0 solve 1 #9 /grows/2 rule 1',
          'S9 a flag throws, recovers, then its host departs while it throws 4 /on <- false solve 1 #2 /f rule 1',
          'S10 a mixed union with property \'0\' and items switches object, array, object 1 /x <- ["b"] solve 1 #2 /x/0 rule 1',
        ],
        'rule 3 (every public child routed to)': [
          'S2 an item with a string flag departs 1 /list remove(1) solve 1 #3 /list/1 rule 3 (every public child routed to)',
          'S6 two list objects swap places before a trailing sibling 2 /list remove(0) then push solve 1 #2 /list/0 rule 3 (every public child routed to)',
          'S10 a mixed union with property \'0\' and items switches object, array, object 2 /x <- {"0":"c"} solve 1 #3 /x/0 rule 3 (every public child routed to)',
        ],
      },
      presenceLookups: {
        max: 2,
        total: 15,
      },
    },
    finding: {
      solves: 9,
      asked: 35,
      differences: [],
      departures: 4,
      w: [],
      theorem: {
        compared: 41,
        replaced: 39,
        added: 2,
        unnamed: 2,
        noTree: 0,
      },
      unnamedAtEnd: 2,
      unnamedChanged: [],
      parents: {
        checked: 35,
        exceptions: [],
        noTree: 0,
      },
      departureRoots: {
        'rule 1': [
          'M6 an object and an array alternative at one slot 1 /x <- ["b"] solve 1 #2 /x/0 rule 1',
          'M6 a four-kind union switched through its kinds 1 /u <- ["b"] solve 1 #2 /u/a rule 1',
        ],
        'rule 3 (every public child routed to)': [
          'M6 an object and an array alternative at one slot 2 /x <- {"0":"c"} solve 1 #3 /x/0 rule 3 (every public child routed to)',
          'M6 a four-kind union switched through its kinds 2 /u <- "s" solve 1 #3 /u/0 rule 3 (every public child routed to)',
        ],
      },
      presenceLookups: {
        max: 1,
        total: 4,
      },
    },
    prover: {
      solves: 36,
      asked: 182,
      differences: [],
      departures: 15,
      w: [],
      theorem: {
        compared: 217,
        replaced: 209,
        added: 8,
        unnamed: 30,
        noTree: 0,
      },
      unnamedAtEnd: 30,
      unnamedChanged: [],
      parents: {
        checked: 182,
        exceptions: [],
        noTree: 0,
      },
      departureRoots: {
        'rule 1': [
          '4 a two-field derived loop beside a derived list that grows through discovery 2 /n <- 0 solve 1 #6 /list/1 rule 1',
          '4 a two-field derived loop beside a derived list that grows through discovery 2 /n <- 0 solve 1 #7 /list/2 rule 1',
          '6 a mixed union with property \'0\' and item 0, gated off and on through its value 1 /m <- ["b"] solve 1 #3 /m/0 rule 1',
          '8 a not live field whose node type a gate changes 3 /on <- true, then /k <- 1 in one batch solve 2 #10 /box/a rule 1',
          '4b a two-field derived loop the write does not reach, beside a derived list that grows 2 /n <- 0 solve 1 #6 /list/1 rule 1',
          '4b a two-field derived loop the write does not reach, beside a derived list that grows 2 /n <- 0 solve 1 #7 /list/2 rule 1',
          '5c a recursive tree (causalBudgetTree next, own, 3) whose gated places are demanded, then two unrelated writes 1 /other <- 1 solve 1 #8 /node/next/next/next rule 1',
          '8c a live field under a parent that turns not live, then a gate changes its node type 1 /on <- false solve 1 #3 /outer rule 1',
          '8d a live field that turns not live, then a gate changes its node type 1 /on <- false solve 1 #3 /box rule 1',
        ],
        'rule 3 (every public child routed to)': [
          '6 a mixed union with property \'0\' and item 0, gated off and on through its value 3 /m <- {"0":"c"} solve 1 #4 /m/0 rule 3 (every public child routed to)',
        ],
        'rule 3 (no public child)': [
          '7 a terminal host between two fields opens 2 /on <- true solve 1 #5 /host/k rule 3 (no public child)',
        ],
      },
      presenceLookups: {
        max: 3,
        total: 32,
      },
    },
    failure: {
      solves: 10,
      asked: 47,
      differences: [],
      departures: 2,
      w: [],
      theorem: {
        compared: 48,
        replaced: 48,
        added: 0,
        unnamed: 10,
        noTree: 0,
      },
      unnamedAtEnd: 10,
      unnamedChanged: [],
      parents: {
        checked: 47,
        exceptions: [],
        noTree: 0,
      },
      departureRoots: {
        'rule 1': [
          'M a mode change in the Solve that gates g off 2 /src <- 3 option 8 solve 1 #3 /g rule 1',
          'F2 a value that makes a loop diverge, then a batch that repairs it and gates g off 3 /n <- 0 and /k <- 1 in one batch solve 2 #4 /g rule 1',
        ],
      },
      presenceLookups: {
        max: 4,
        total: 10,
      },
    },
    notLive: {
      solves: 14,
      asked: 46,
      differences: [],
      departures: 1,
      w: [],
      theorem: {
        compared: 71,
        replaced: 70,
        added: 1,
        unnamed: 8,
        noTree: 0,
      },
      unnamedAtEnd: 8,
      unnamedChanged: [],
      parents: {
        checked: 46,
        exceptions: [],
        noTree: 0,
      },
      departureRoots: {
        'rule 1': [
          'C4 one property /u/p in two gated oneOf branches, not live in the first and live in the second 2 /sel <- 1 solve 1 #4 /u/p rule 1',
        ],
      },
      presenceLookups: {
        max: 2,
        total: 8,
      },
    },
    ruleReading: {
      solves: 29,
      asked: 167,
      differences: [],
      departures: 4,
      w: [],
      theorem: {
        compared: 184,
        replaced: 179,
        added: 5,
        unnamed: 54,
        noTree: 1,
      },
      unnamedAtEnd: 54,
      unnamedChanged: [],
      parents: {
        checked: 163,
        exceptions: [],
        noTree: 1,
      },
      departureRoots: {
        'rule 1': [
          'R1 a recursive tree whose depth a write sets: deeper, shallower, deeper again, then an unrelated write 2 /depth <- 1 solve 1 #7 /node/next/next rule 1',
          'R1 a recursive tree whose depth a write sets: deeper, shallower, deeper again, then an unrelated write 4 /other <- 1 solve 1 #13 /node/next/next/next rule 1',
        ],
      },
      presenceLookups: {
        max: 4,
        total: 53,
      },
    },
  },
  scale: {
    'leaf-write': {
      '64': {
        totals: {
          solves: 1,
          asked: 79,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 79,
            replaced: 79,
            added: 0,
            unnamed: 65,
            noTree: 0,
          },
          unnamedAtEnd: 65,
          unnamedChanged: [],
          parents: {
            checked: 79,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 65,
            total: 65,
          },
        },
        perSolve: {
          solves: '2m',
          presenceLookups: '65',
          pathLookups: '90',
          reached: '14',
          occurrences: '79',
          allChildrenRouted: '11',
        },
      },
      '256': {
        totals: {
          solves: 1,
          asked: 271,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 271,
            replaced: 271,
            added: 0,
            unnamed: 257,
            noTree: 0,
          },
          unnamedAtEnd: 257,
          unnamedChanged: [],
          parents: {
            checked: 271,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 257,
            total: 257,
          },
        },
        perSolve: {
          solves: '2m',
          presenceLookups: '257',
          pathLookups: '90',
          reached: '14',
          occurrences: '271',
          allChildrenRouted: '11',
        },
      },
      '1024': {
        totals: {
          solves: 1,
          asked: 1039,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 1039,
            replaced: 1039,
            added: 0,
            unnamed: 1025,
            noTree: 0,
          },
          unnamedAtEnd: 1025,
          unnamedChanged: [],
          parents: {
            checked: 1039,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 1025,
            total: 1025,
          },
        },
        perSolve: {
          solves: '2m',
          presenceLookups: '1025',
          pathLookups: '90',
          reached: '14',
          occurrences: '1039',
          allChildrenRouted: '11',
        },
      },
    },
    'loop-discovery': {
      '64': {
        totals: {
          solves: 1,
          asked: 69,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 70,
            replaced: 69,
            added: 1,
            unnamed: 64,
            noTree: 0,
          },
          unnamedAtEnd: 64,
          unnamedChanged: [],
          parents: {
            checked: 69,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 64,
            total: 64,
          },
        },
        perSolve: {
          solves: '2m',
          presenceLookups: '64',
          pathLookups: '6',
          reached: '6',
          occurrences: '70',
          allChildrenRouted: '1',
        },
      },
      '256': {
        totals: {
          solves: 1,
          asked: 261,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 262,
            replaced: 261,
            added: 1,
            unnamed: 256,
            noTree: 0,
          },
          unnamedAtEnd: 256,
          unnamedChanged: [],
          parents: {
            checked: 261,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 256,
            total: 256,
          },
        },
        perSolve: {
          solves: '2m',
          presenceLookups: '256',
          pathLookups: '6',
          reached: '6',
          occurrences: '262',
          allChildrenRouted: '1',
        },
      },
      '1024': {
        totals: {
          solves: 1,
          asked: 1029,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 1030,
            replaced: 1029,
            added: 1,
            unnamed: 1024,
            noTree: 0,
          },
          unnamedAtEnd: 1024,
          unnamedChanged: [],
          parents: {
            checked: 1029,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 1024,
            total: 1024,
          },
        },
        perSolve: {
          solves: '2m',
          presenceLookups: '1024',
          pathLookups: '6',
          reached: '6',
          occurrences: '1030',
          allChildrenRouted: '1',
        },
      },
    },
    'object-write': {
      '64': {
        totals: {
          solves: 3,
          asked: 201,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 201,
            replaced: 201,
            added: 0,
            unnamed: 0,
            noTree: 0,
          },
          unnamedAtEnd: 0,
          unnamedChanged: [],
          parents: {
            checked: 201,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 0,
            total: 0,
          },
        },
        perSolve: {
          solves: '2 3 4m',
          presenceLookups: '0 0 0',
          pathLookups: '66 66 66',
          reached: '67 67 67',
          occurrences: '67 67 67',
          allChildrenRouted: '1 1 1',
        },
      },
      '256': {
        totals: {
          solves: 3,
          asked: 777,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 777,
            replaced: 777,
            added: 0,
            unnamed: 0,
            noTree: 0,
          },
          unnamedAtEnd: 0,
          unnamedChanged: [],
          parents: {
            checked: 777,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 0,
            total: 0,
          },
        },
        perSolve: {
          solves: '2 3 4m',
          presenceLookups: '0 0 0',
          pathLookups: '258 258 258',
          reached: '259 259 259',
          occurrences: '259 259 259',
          allChildrenRouted: '1 1 1',
        },
      },
      '1024': {
        totals: {
          solves: 3,
          asked: 3081,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 3081,
            replaced: 3081,
            added: 0,
            unnamed: 0,
            noTree: 0,
          },
          unnamedAtEnd: 0,
          unnamedChanged: [],
          parents: {
            checked: 3081,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 0,
            total: 0,
          },
        },
        perSolve: {
          solves: '2 3 4m',
          presenceLookups: '0 0 0',
          pathLookups: '1026 1026 1026',
          reached: '1027 1027 1027',
          occurrences: '1027 1027 1027',
          allChildrenRouted: '1 1 1',
        },
      },
    },
    load: {
      '64': {
        totals: {
          solves: 0,
          asked: 0,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 0,
            replaced: 0,
            added: 0,
            unnamed: 0,
            noTree: 0,
          },
          unnamedAtEnd: 0,
          unnamedChanged: [],
          parents: {
            checked: 0,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 0,
            total: 0,
          },
        },
        perSolve: {
          solves: '',
          presenceLookups: '',
          pathLookups: '',
          reached: '',
          occurrences: '',
          allChildrenRouted: '',
        },
      },
      '256': {
        totals: {
          solves: 0,
          asked: 0,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 0,
            replaced: 0,
            added: 0,
            unnamed: 0,
            noTree: 0,
          },
          unnamedAtEnd: 0,
          unnamedChanged: [],
          parents: {
            checked: 0,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 0,
            total: 0,
          },
        },
        perSolve: {
          solves: '',
          presenceLookups: '',
          pathLookups: '',
          reached: '',
          occurrences: '',
          allChildrenRouted: '',
        },
      },
      '1024': {
        totals: {
          solves: 0,
          asked: 0,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 0,
            replaced: 0,
            added: 0,
            unnamed: 0,
            noTree: 0,
          },
          unnamedAtEnd: 0,
          unnamedChanged: [],
          parents: {
            checked: 0,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 0,
            total: 0,
          },
        },
        perSolve: {
          solves: '',
          presenceLookups: '',
          pathLookups: '',
          reached: '',
          occurrences: '',
          allChildrenRouted: '',
        },
      },
    },
    'load-defaults': {
      '64': {
        totals: {
          solves: 64,
          asked: 4160,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 4160,
            replaced: 4160,
            added: 0,
            unnamed: 2016,
            noTree: 0,
          },
          unnamedAtEnd: 2016,
          unnamedChanged: [],
          parents: {
            checked: 4160,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 63,
            total: 2016,
          },
        },
        perSolve: {
          solves:
            '2m 3m 4m 5m 6m 7m 8m 9m 10m 11m 12m 13m 14m 15m 16m 17m 18m 19m 20m 21m 22m 23m 24m 25m 26m 27m 28m 29m 30m 31m 32m 33m 34m 35m 36m 37m 38m 39m 40m 41m 42m 43m 44m 45m 46m 47m 48m 49m 50m 51m 52m 53m 54m 55m 56m 57m 58m 59m 60m 61m 62m 63m 64m 65m',
          presenceLookups:
            '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 47 48 49 50 51 52 53 54 55 56 57 58 59 60 61 62 63',
          pathLookups:
            '64 63 62 61 60 59 58 57 56 55 54 53 52 51 50 49 48 47 46 45 44 43 42 41 40 39 38 37 36 35 34 33 32 31 30 29 28 27 26 25 24 23 22 21 20 19 18 17 16 15 14 13 12 11 10 9 8 7 6 5 4 3 2 1',
          reached:
            '65 64 63 62 61 60 59 58 57 56 55 54 53 52 51 50 49 48 47 46 45 44 43 42 41 40 39 38 37 36 35 34 33 32 31 30 29 28 27 26 25 24 23 22 21 20 19 18 17 16 15 14 13 12 11 10 9 8 7 6 5 4 3 2',
          occurrences:
            '65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65',
          allChildrenRouted:
            '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0',
        },
      },
      '256': {
        totals: {
          solves: 256,
          asked: 65792,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 65792,
            replaced: 65792,
            added: 0,
            unnamed: 32640,
            noTree: 0,
          },
          unnamedAtEnd: 32640,
          unnamedChanged: [],
          parents: {
            checked: 65792,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 255,
            total: 32640,
          },
        },
        perSolve: {
          solves:
            '2m 3m 4m 5m 6m 7m 8m 9m 10m 11m 12m 13m 14m 15m 16m 17m 18m 19m 20m 21m 22m 23m 24m 25m 26m 27m 28m 29m 30m 31m 32m 33m 34m 35m 36m 37m 38m 39m 40m 41m 42m 43m 44m 45m 46m 47m 48m 49m 50m 51m 52m 53m 54m 55m 56m 57m 58m 59m 60m 61m 62m 63m 64m 65m 66m 67m 68m 69m 70m 71m 72m 73m 74m 75m 76m 77m 78m 79m 80m 81m 82m 83m 84m 85m 86m 87m 88m 89m 90m 91m 92m 93m 94m 95m 96m 97m 98m 99m 100m 101m 102m 103m 104m 105m 106m 107m 108m 109m 110m 111m 112m 113m 114m 115m 116m 117m 118m 119m 120m 121m 122m 123m 124m 125m 126m 127m 128m 129m 130m 131m 132m 133m 134m 135m 136m 137m 138m 139m 140m 141m 142m 143m 144m 145m 146m 147m 148m 149m 150m 151m 152m 153m 154m 155m 156m 157m 158m 159m 160m 161m 162m 163m 164m 165m 166m 167m 168m 169m 170m 171m 172m 173m 174m 175m 176m 177m 178m 179m 180m 181m 182m 183m 184m 185m 186m 187m 188m 189m 190m 191m 192m 193m 194m 195m 196m 197m 198m 199m 200m 201m 202m 203m 204m 205m 206m 207m 208m 209m 210m 211m 212m 213m 214m 215m 216m 217m 218m 219m 220m 221m 222m 223m 224m 225m 226m 227m 228m 229m 230m 231m 232m 233m 234m 235m 236m 237m 238m 239m 240m 241m 242m 243m 244m 245m 246m 247m 248m 249m 250m 251m 252m 253m 254m 255m 256m 257m',
          presenceLookups:
            '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 47 48 49 50 51 52 53 54 55 56 57 58 59 60 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76 77 78 79 80 81 82 83 84 85 86 87 88 89 90 91 92 93 94 95 96 97 98 99 100 101 102 103 104 105 106 107 108 109 110 111 112 113 114 115 116 117 118 119 120 121 122 123 124 125 126 127 128 129 130 131 132 133 134 135 136 137 138 139 140 141 142 143 144 145 146 147 148 149 150 151 152 153 154 155 156 157 158 159 160 161 162 163 164 165 166 167 168 169 170 171 172 173 174 175 176 177 178 179 180 181 182 183 184 185 186 187 188 189 190 191 192 193 194 195 196 197 198 199 200 201 202 203 204 205 206 207 208 209 210 211 212 213 214 215 216 217 218 219 220 221 222 223 224 225 226 227 228 229 230 231 232 233 234 235 236 237 238 239 240 241 242 243 244 245 246 247 248 249 250 251 252 253 254 255',
          pathLookups:
            '256 255 254 253 252 251 250 249 248 247 246 245 244 243 242 241 240 239 238 237 236 235 234 233 232 231 230 229 228 227 226 225 224 223 222 221 220 219 218 217 216 215 214 213 212 211 210 209 208 207 206 205 204 203 202 201 200 199 198 197 196 195 194 193 192 191 190 189 188 187 186 185 184 183 182 181 180 179 178 177 176 175 174 173 172 171 170 169 168 167 166 165 164 163 162 161 160 159 158 157 156 155 154 153 152 151 150 149 148 147 146 145 144 143 142 141 140 139 138 137 136 135 134 133 132 131 130 129 128 127 126 125 124 123 122 121 120 119 118 117 116 115 114 113 112 111 110 109 108 107 106 105 104 103 102 101 100 99 98 97 96 95 94 93 92 91 90 89 88 87 86 85 84 83 82 81 80 79 78 77 76 75 74 73 72 71 70 69 68 67 66 65 64 63 62 61 60 59 58 57 56 55 54 53 52 51 50 49 48 47 46 45 44 43 42 41 40 39 38 37 36 35 34 33 32 31 30 29 28 27 26 25 24 23 22 21 20 19 18 17 16 15 14 13 12 11 10 9 8 7 6 5 4 3 2 1',
          reached:
            '257 256 255 254 253 252 251 250 249 248 247 246 245 244 243 242 241 240 239 238 237 236 235 234 233 232 231 230 229 228 227 226 225 224 223 222 221 220 219 218 217 216 215 214 213 212 211 210 209 208 207 206 205 204 203 202 201 200 199 198 197 196 195 194 193 192 191 190 189 188 187 186 185 184 183 182 181 180 179 178 177 176 175 174 173 172 171 170 169 168 167 166 165 164 163 162 161 160 159 158 157 156 155 154 153 152 151 150 149 148 147 146 145 144 143 142 141 140 139 138 137 136 135 134 133 132 131 130 129 128 127 126 125 124 123 122 121 120 119 118 117 116 115 114 113 112 111 110 109 108 107 106 105 104 103 102 101 100 99 98 97 96 95 94 93 92 91 90 89 88 87 86 85 84 83 82 81 80 79 78 77 76 75 74 73 72 71 70 69 68 67 66 65 64 63 62 61 60 59 58 57 56 55 54 53 52 51 50 49 48 47 46 45 44 43 42 41 40 39 38 37 36 35 34 33 32 31 30 29 28 27 26 25 24 23 22 21 20 19 18 17 16 15 14 13 12 11 10 9 8 7 6 5 4 3 2',
          occurrences:
            '257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257',
          allChildrenRouted:
            '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0',
        },
      },
      '1024': {
        totals: {
          solves: 1024,
          asked: 1049600,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 1049600,
            replaced: 1049600,
            added: 0,
            unnamed: 523776,
            noTree: 0,
          },
          unnamedAtEnd: 523776,
          unnamedChanged: [],
          parents: {
            checked: 1049600,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 1023,
            total: 523776,
          },
        },
        perSolve: {
          solves:
            '2m 3m 4m 5m 6m 7m 8m 9m 10m 11m 12m 13m 14m 15m 16m 17m 18m 19m 20m 21m 22m 23m 24m 25m 26m 27m 28m 29m 30m 31m 32m 33m 34m 35m 36m 37m 38m 39m 40m 41m 42m 43m 44m 45m 46m 47m 48m 49m 50m 51m 52m 53m 54m 55m 56m 57m 58m 59m 60m 61m 62m 63m 64m 65m 66m 67m 68m 69m 70m 71m 72m 73m 74m 75m 76m 77m 78m 79m 80m 81m 82m 83m 84m 85m 86m 87m 88m 89m 90m 91m 92m 93m 94m 95m 96m 97m 98m 99m 100m 101m 102m 103m 104m 105m 106m 107m 108m 109m 110m 111m 112m 113m 114m 115m 116m 117m 118m 119m 120m 121m 122m 123m 124m 125m 126m 127m 128m 129m 130m 131m 132m 133m 134m 135m 136m 137m 138m 139m 140m 141m 142m 143m 144m 145m 146m 147m 148m 149m 150m 151m 152m 153m 154m 155m 156m 157m 158m 159m 160m 161m 162m 163m 164m 165m 166m 167m 168m 169m 170m 171m 172m 173m 174m 175m 176m 177m 178m 179m 180m 181m 182m 183m 184m 185m 186m 187m 188m 189m 190m 191m 192m 193m 194m 195m 196m 197m 198m 199m 200m 201m 202m 203m 204m 205m 206m 207m 208m 209m 210m 211m 212m 213m 214m 215m 216m 217m 218m 219m 220m 221m 222m 223m 224m 225m 226m 227m 228m 229m 230m 231m 232m 233m 234m 235m 236m 237m 238m 239m 240m 241m 242m 243m 244m 245m 246m 247m 248m 249m 250m 251m 252m 253m 254m 255m 256m 257m 258m 259m 260m 261m 262m 263m 264m 265m 266m 267m 268m 269m 270m 271m 272m 273m 274m 275m 276m 277m 278m 279m 280m 281m 282m 283m 284m 285m 286m 287m 288m 289m 290m 291m 292m 293m 294m 295m 296m 297m 298m 299m 300m 301m 302m 303m 304m 305m 306m 307m 308m 309m 310m 311m 312m 313m 314m 315m 316m 317m 318m 319m 320m 321m 322m 323m 324m 325m 326m 327m 328m 329m 330m 331m 332m 333m 334m 335m 336m 337m 338m 339m 340m 341m 342m 343m 344m 345m 346m 347m 348m 349m 350m 351m 352m 353m 354m 355m 356m 357m 358m 359m 360m 361m 362m 363m 364m 365m 366m 367m 368m 369m 370m 371m 372m 373m 374m 375m 376m 377m 378m 379m 380m 381m 382m 383m 384m 385m 386m 387m 388m 389m 390m 391m 392m 393m 394m 395m 396m 397m 398m 399m 400m 401m 402m 403m 404m 405m 406m 407m 408m 409m 410m 411m 412m 413m 414m 415m 416m 417m 418m 419m 420m 421m 422m 423m 424m 425m 426m 427m 428m 429m 430m 431m 432m 433m 434m 435m 436m 437m 438m 439m 440m 441m 442m 443m 444m 445m 446m 447m 448m 449m 450m 451m 452m 453m 454m 455m 456m 457m 458m 459m 460m 461m 462m 463m 464m 465m 466m 467m 468m 469m 470m 471m 472m 473m 474m 475m 476m 477m 478m 479m 480m 481m 482m 483m 484m 485m 486m 487m 488m 489m 490m 491m 492m 493m 494m 495m 496m 497m 498m 499m 500m 501m 502m 503m 504m 505m 506m 507m 508m 509m 510m 511m 512m 513m 514m 515m 516m 517m 518m 519m 520m 521m 522m 523m 524m 525m 526m 527m 528m 529m 530m 531m 532m 533m 534m 535m 536m 537m 538m 539m 540m 541m 542m 543m 544m 545m 546m 547m 548m 549m 550m 551m 552m 553m 554m 555m 556m 557m 558m 559m 560m 561m 562m 563m 564m 565m 566m 567m 568m 569m 570m 571m 572m 573m 574m 575m 576m 577m 578m 579m 580m 581m 582m 583m 584m 585m 586m 587m 588m 589m 590m 591m 592m 593m 594m 595m 596m 597m 598m 599m 600m 601m 602m 603m 604m 605m 606m 607m 608m 609m 610m 611m 612m 613m 614m 615m 616m 617m 618m 619m 620m 621m 622m 623m 624m 625m 626m 627m 628m 629m 630m 631m 632m 633m 634m 635m 636m 637m 638m 639m 640m 641m 642m 643m 644m 645m 646m 647m 648m 649m 650m 651m 652m 653m 654m 655m 656m 657m 658m 659m 660m 661m 662m 663m 664m 665m 666m 667m 668m 669m 670m 671m 672m 673m 674m 675m 676m 677m 678m 679m 680m 681m 682m 683m 684m 685m 686m 687m 688m 689m 690m 691m 692m 693m 694m 695m 696m 697m 698m 699m 700m 701m 702m 703m 704m 705m 706m 707m 708m 709m 710m 711m 712m 713m 714m 715m 716m 717m 718m 719m 720m 721m 722m 723m 724m 725m 726m 727m 728m 729m 730m 731m 732m 733m 734m 735m 736m 737m 738m 739m 740m 741m 742m 743m 744m 745m 746m 747m 748m 749m 750m 751m 752m 753m 754m 755m 756m 757m 758m 759m 760m 761m 762m 763m 764m 765m 766m 767m 768m 769m 770m 771m 772m 773m 774m 775m 776m 777m 778m 779m 780m 781m 782m 783m 784m 785m 786m 787m 788m 789m 790m 791m 792m 793m 794m 795m 796m 797m 798m 799m 800m 801m 802m 803m 804m 805m 806m 807m 808m 809m 810m 811m 812m 813m 814m 815m 816m 817m 818m 819m 820m 821m 822m 823m 824m 825m 826m 827m 828m 829m 830m 831m 832m 833m 834m 835m 836m 837m 838m 839m 840m 841m 842m 843m 844m 845m 846m 847m 848m 849m 850m 851m 852m 853m 854m 855m 856m 857m 858m 859m 860m 861m 862m 863m 864m 865m 866m 867m 868m 869m 870m 871m 872m 873m 874m 875m 876m 877m 878m 879m 880m 881m 882m 883m 884m 885m 886m 887m 888m 889m 890m 891m 892m 893m 894m 895m 896m 897m 898m 899m 900m 901m 902m 903m 904m 905m 906m 907m 908m 909m 910m 911m 912m 913m 914m 915m 916m 917m 918m 919m 920m 921m 922m 923m 924m 925m 926m 927m 928m 929m 930m 931m 932m 933m 934m 935m 936m 937m 938m 939m 940m 941m 942m 943m 944m 945m 946m 947m 948m 949m 950m 951m 952m 953m 954m 955m 956m 957m 958m 959m 960m 961m 962m 963m 964m 965m 966m 967m 968m 969m 970m 971m 972m 973m 974m 975m 976m 977m 978m 979m 980m 981m 982m 983m 984m 985m 986m 987m 988m 989m 990m 991m 992m 993m 994m 995m 996m 997m 998m 999m 1000m 1001m 1002m 1003m 1004m 1005m 1006m 1007m 1008m 1009m 1010m 1011m 1012m 1013m 1014m 1015m 1016m 1017m 1018m 1019m 1020m 1021m 1022m 1023m 1024m 1025m',
          presenceLookups:
            '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 47 48 49 50 51 52 53 54 55 56 57 58 59 60 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76 77 78 79 80 81 82 83 84 85 86 87 88 89 90 91 92 93 94 95 96 97 98 99 100 101 102 103 104 105 106 107 108 109 110 111 112 113 114 115 116 117 118 119 120 121 122 123 124 125 126 127 128 129 130 131 132 133 134 135 136 137 138 139 140 141 142 143 144 145 146 147 148 149 150 151 152 153 154 155 156 157 158 159 160 161 162 163 164 165 166 167 168 169 170 171 172 173 174 175 176 177 178 179 180 181 182 183 184 185 186 187 188 189 190 191 192 193 194 195 196 197 198 199 200 201 202 203 204 205 206 207 208 209 210 211 212 213 214 215 216 217 218 219 220 221 222 223 224 225 226 227 228 229 230 231 232 233 234 235 236 237 238 239 240 241 242 243 244 245 246 247 248 249 250 251 252 253 254 255 256 257 258 259 260 261 262 263 264 265 266 267 268 269 270 271 272 273 274 275 276 277 278 279 280 281 282 283 284 285 286 287 288 289 290 291 292 293 294 295 296 297 298 299 300 301 302 303 304 305 306 307 308 309 310 311 312 313 314 315 316 317 318 319 320 321 322 323 324 325 326 327 328 329 330 331 332 333 334 335 336 337 338 339 340 341 342 343 344 345 346 347 348 349 350 351 352 353 354 355 356 357 358 359 360 361 362 363 364 365 366 367 368 369 370 371 372 373 374 375 376 377 378 379 380 381 382 383 384 385 386 387 388 389 390 391 392 393 394 395 396 397 398 399 400 401 402 403 404 405 406 407 408 409 410 411 412 413 414 415 416 417 418 419 420 421 422 423 424 425 426 427 428 429 430 431 432 433 434 435 436 437 438 439 440 441 442 443 444 445 446 447 448 449 450 451 452 453 454 455 456 457 458 459 460 461 462 463 464 465 466 467 468 469 470 471 472 473 474 475 476 477 478 479 480 481 482 483 484 485 486 487 488 489 490 491 492 493 494 495 496 497 498 499 500 501 502 503 504 505 506 507 508 509 510 511 512 513 514 515 516 517 518 519 520 521 522 523 524 525 526 527 528 529 530 531 532 533 534 535 536 537 538 539 540 541 542 543 544 545 546 547 548 549 550 551 552 553 554 555 556 557 558 559 560 561 562 563 564 565 566 567 568 569 570 571 572 573 574 575 576 577 578 579 580 581 582 583 584 585 586 587 588 589 590 591 592 593 594 595 596 597 598 599 600 601 602 603 604 605 606 607 608 609 610 611 612 613 614 615 616 617 618 619 620 621 622 623 624 625 626 627 628 629 630 631 632 633 634 635 636 637 638 639 640 641 642 643 644 645 646 647 648 649 650 651 652 653 654 655 656 657 658 659 660 661 662 663 664 665 666 667 668 669 670 671 672 673 674 675 676 677 678 679 680 681 682 683 684 685 686 687 688 689 690 691 692 693 694 695 696 697 698 699 700 701 702 703 704 705 706 707 708 709 710 711 712 713 714 715 716 717 718 719 720 721 722 723 724 725 726 727 728 729 730 731 732 733 734 735 736 737 738 739 740 741 742 743 744 745 746 747 748 749 750 751 752 753 754 755 756 757 758 759 760 761 762 763 764 765 766 767 768 769 770 771 772 773 774 775 776 777 778 779 780 781 782 783 784 785 786 787 788 789 790 791 792 793 794 795 796 797 798 799 800 801 802 803 804 805 806 807 808 809 810 811 812 813 814 815 816 817 818 819 820 821 822 823 824 825 826 827 828 829 830 831 832 833 834 835 836 837 838 839 840 841 842 843 844 845 846 847 848 849 850 851 852 853 854 855 856 857 858 859 860 861 862 863 864 865 866 867 868 869 870 871 872 873 874 875 876 877 878 879 880 881 882 883 884 885 886 887 888 889 890 891 892 893 894 895 896 897 898 899 900 901 902 903 904 905 906 907 908 909 910 911 912 913 914 915 916 917 918 919 920 921 922 923 924 925 926 927 928 929 930 931 932 933 934 935 936 937 938 939 940 941 942 943 944 945 946 947 948 949 950 951 952 953 954 955 956 957 958 959 960 961 962 963 964 965 966 967 968 969 970 971 972 973 974 975 976 977 978 979 980 981 982 983 984 985 986 987 988 989 990 991 992 993 994 995 996 997 998 999 1000 1001 1002 1003 1004 1005 1006 1007 1008 1009 1010 1011 1012 1013 1014 1015 1016 1017 1018 1019 1020 1021 1022 1023',
          pathLookups:
            '1024 1023 1022 1021 1020 1019 1018 1017 1016 1015 1014 1013 1012 1011 1010 1009 1008 1007 1006 1005 1004 1003 1002 1001 1000 999 998 997 996 995 994 993 992 991 990 989 988 987 986 985 984 983 982 981 980 979 978 977 976 975 974 973 972 971 970 969 968 967 966 965 964 963 962 961 960 959 958 957 956 955 954 953 952 951 950 949 948 947 946 945 944 943 942 941 940 939 938 937 936 935 934 933 932 931 930 929 928 927 926 925 924 923 922 921 920 919 918 917 916 915 914 913 912 911 910 909 908 907 906 905 904 903 902 901 900 899 898 897 896 895 894 893 892 891 890 889 888 887 886 885 884 883 882 881 880 879 878 877 876 875 874 873 872 871 870 869 868 867 866 865 864 863 862 861 860 859 858 857 856 855 854 853 852 851 850 849 848 847 846 845 844 843 842 841 840 839 838 837 836 835 834 833 832 831 830 829 828 827 826 825 824 823 822 821 820 819 818 817 816 815 814 813 812 811 810 809 808 807 806 805 804 803 802 801 800 799 798 797 796 795 794 793 792 791 790 789 788 787 786 785 784 783 782 781 780 779 778 777 776 775 774 773 772 771 770 769 768 767 766 765 764 763 762 761 760 759 758 757 756 755 754 753 752 751 750 749 748 747 746 745 744 743 742 741 740 739 738 737 736 735 734 733 732 731 730 729 728 727 726 725 724 723 722 721 720 719 718 717 716 715 714 713 712 711 710 709 708 707 706 705 704 703 702 701 700 699 698 697 696 695 694 693 692 691 690 689 688 687 686 685 684 683 682 681 680 679 678 677 676 675 674 673 672 671 670 669 668 667 666 665 664 663 662 661 660 659 658 657 656 655 654 653 652 651 650 649 648 647 646 645 644 643 642 641 640 639 638 637 636 635 634 633 632 631 630 629 628 627 626 625 624 623 622 621 620 619 618 617 616 615 614 613 612 611 610 609 608 607 606 605 604 603 602 601 600 599 598 597 596 595 594 593 592 591 590 589 588 587 586 585 584 583 582 581 580 579 578 577 576 575 574 573 572 571 570 569 568 567 566 565 564 563 562 561 560 559 558 557 556 555 554 553 552 551 550 549 548 547 546 545 544 543 542 541 540 539 538 537 536 535 534 533 532 531 530 529 528 527 526 525 524 523 522 521 520 519 518 517 516 515 514 513 512 511 510 509 508 507 506 505 504 503 502 501 500 499 498 497 496 495 494 493 492 491 490 489 488 487 486 485 484 483 482 481 480 479 478 477 476 475 474 473 472 471 470 469 468 467 466 465 464 463 462 461 460 459 458 457 456 455 454 453 452 451 450 449 448 447 446 445 444 443 442 441 440 439 438 437 436 435 434 433 432 431 430 429 428 427 426 425 424 423 422 421 420 419 418 417 416 415 414 413 412 411 410 409 408 407 406 405 404 403 402 401 400 399 398 397 396 395 394 393 392 391 390 389 388 387 386 385 384 383 382 381 380 379 378 377 376 375 374 373 372 371 370 369 368 367 366 365 364 363 362 361 360 359 358 357 356 355 354 353 352 351 350 349 348 347 346 345 344 343 342 341 340 339 338 337 336 335 334 333 332 331 330 329 328 327 326 325 324 323 322 321 320 319 318 317 316 315 314 313 312 311 310 309 308 307 306 305 304 303 302 301 300 299 298 297 296 295 294 293 292 291 290 289 288 287 286 285 284 283 282 281 280 279 278 277 276 275 274 273 272 271 270 269 268 267 266 265 264 263 262 261 260 259 258 257 256 255 254 253 252 251 250 249 248 247 246 245 244 243 242 241 240 239 238 237 236 235 234 233 232 231 230 229 228 227 226 225 224 223 222 221 220 219 218 217 216 215 214 213 212 211 210 209 208 207 206 205 204 203 202 201 200 199 198 197 196 195 194 193 192 191 190 189 188 187 186 185 184 183 182 181 180 179 178 177 176 175 174 173 172 171 170 169 168 167 166 165 164 163 162 161 160 159 158 157 156 155 154 153 152 151 150 149 148 147 146 145 144 143 142 141 140 139 138 137 136 135 134 133 132 131 130 129 128 127 126 125 124 123 122 121 120 119 118 117 116 115 114 113 112 111 110 109 108 107 106 105 104 103 102 101 100 99 98 97 96 95 94 93 92 91 90 89 88 87 86 85 84 83 82 81 80 79 78 77 76 75 74 73 72 71 70 69 68 67 66 65 64 63 62 61 60 59 58 57 56 55 54 53 52 51 50 49 48 47 46 45 44 43 42 41 40 39 38 37 36 35 34 33 32 31 30 29 28 27 26 25 24 23 22 21 20 19 18 17 16 15 14 13 12 11 10 9 8 7 6 5 4 3 2 1',
          reached:
            '1025 1024 1023 1022 1021 1020 1019 1018 1017 1016 1015 1014 1013 1012 1011 1010 1009 1008 1007 1006 1005 1004 1003 1002 1001 1000 999 998 997 996 995 994 993 992 991 990 989 988 987 986 985 984 983 982 981 980 979 978 977 976 975 974 973 972 971 970 969 968 967 966 965 964 963 962 961 960 959 958 957 956 955 954 953 952 951 950 949 948 947 946 945 944 943 942 941 940 939 938 937 936 935 934 933 932 931 930 929 928 927 926 925 924 923 922 921 920 919 918 917 916 915 914 913 912 911 910 909 908 907 906 905 904 903 902 901 900 899 898 897 896 895 894 893 892 891 890 889 888 887 886 885 884 883 882 881 880 879 878 877 876 875 874 873 872 871 870 869 868 867 866 865 864 863 862 861 860 859 858 857 856 855 854 853 852 851 850 849 848 847 846 845 844 843 842 841 840 839 838 837 836 835 834 833 832 831 830 829 828 827 826 825 824 823 822 821 820 819 818 817 816 815 814 813 812 811 810 809 808 807 806 805 804 803 802 801 800 799 798 797 796 795 794 793 792 791 790 789 788 787 786 785 784 783 782 781 780 779 778 777 776 775 774 773 772 771 770 769 768 767 766 765 764 763 762 761 760 759 758 757 756 755 754 753 752 751 750 749 748 747 746 745 744 743 742 741 740 739 738 737 736 735 734 733 732 731 730 729 728 727 726 725 724 723 722 721 720 719 718 717 716 715 714 713 712 711 710 709 708 707 706 705 704 703 702 701 700 699 698 697 696 695 694 693 692 691 690 689 688 687 686 685 684 683 682 681 680 679 678 677 676 675 674 673 672 671 670 669 668 667 666 665 664 663 662 661 660 659 658 657 656 655 654 653 652 651 650 649 648 647 646 645 644 643 642 641 640 639 638 637 636 635 634 633 632 631 630 629 628 627 626 625 624 623 622 621 620 619 618 617 616 615 614 613 612 611 610 609 608 607 606 605 604 603 602 601 600 599 598 597 596 595 594 593 592 591 590 589 588 587 586 585 584 583 582 581 580 579 578 577 576 575 574 573 572 571 570 569 568 567 566 565 564 563 562 561 560 559 558 557 556 555 554 553 552 551 550 549 548 547 546 545 544 543 542 541 540 539 538 537 536 535 534 533 532 531 530 529 528 527 526 525 524 523 522 521 520 519 518 517 516 515 514 513 512 511 510 509 508 507 506 505 504 503 502 501 500 499 498 497 496 495 494 493 492 491 490 489 488 487 486 485 484 483 482 481 480 479 478 477 476 475 474 473 472 471 470 469 468 467 466 465 464 463 462 461 460 459 458 457 456 455 454 453 452 451 450 449 448 447 446 445 444 443 442 441 440 439 438 437 436 435 434 433 432 431 430 429 428 427 426 425 424 423 422 421 420 419 418 417 416 415 414 413 412 411 410 409 408 407 406 405 404 403 402 401 400 399 398 397 396 395 394 393 392 391 390 389 388 387 386 385 384 383 382 381 380 379 378 377 376 375 374 373 372 371 370 369 368 367 366 365 364 363 362 361 360 359 358 357 356 355 354 353 352 351 350 349 348 347 346 345 344 343 342 341 340 339 338 337 336 335 334 333 332 331 330 329 328 327 326 325 324 323 322 321 320 319 318 317 316 315 314 313 312 311 310 309 308 307 306 305 304 303 302 301 300 299 298 297 296 295 294 293 292 291 290 289 288 287 286 285 284 283 282 281 280 279 278 277 276 275 274 273 272 271 270 269 268 267 266 265 264 263 262 261 260 259 258 257 256 255 254 253 252 251 250 249 248 247 246 245 244 243 242 241 240 239 238 237 236 235 234 233 232 231 230 229 228 227 226 225 224 223 222 221 220 219 218 217 216 215 214 213 212 211 210 209 208 207 206 205 204 203 202 201 200 199 198 197 196 195 194 193 192 191 190 189 188 187 186 185 184 183 182 181 180 179 178 177 176 175 174 173 172 171 170 169 168 167 166 165 164 163 162 161 160 159 158 157 156 155 154 153 152 151 150 149 148 147 146 145 144 143 142 141 140 139 138 137 136 135 134 133 132 131 130 129 128 127 126 125 124 123 122 121 120 119 118 117 116 115 114 113 112 111 110 109 108 107 106 105 104 103 102 101 100 99 98 97 96 95 94 93 92 91 90 89 88 87 86 85 84 83 82 81 80 79 78 77 76 75 74 73 72 71 70 69 68 67 66 65 64 63 62 61 60 59 58 57 56 55 54 53 52 51 50 49 48 47 46 45 44 43 42 41 40 39 38 37 36 35 34 33 32 31 30 29 28 27 26 25 24 23 22 21 20 19 18 17 16 15 14 13 12 11 10 9 8 7 6 5 4 3 2',
          occurrences:
            '1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025',
          allChildrenRouted:
            '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0',
        },
      },
    },
    'array-front-insert': {
      '64': {
        totals: {
          solves: 1,
          asked: 82,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 83,
            replaced: 82,
            added: 1,
            unnamed: 64,
            noTree: 0,
          },
          unnamedAtEnd: 64,
          unnamedChanged: [],
          parents: {
            checked: 82,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 64,
            total: 64,
          },
        },
        perSolve: {
          solves: '2m',
          presenceLookups: '64',
          pathLookups: '35',
          reached: '19',
          occurrences: '83',
          allChildrenRouted: '1',
        },
      },
      '256': {
        totals: {
          solves: 1,
          asked: 274,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 275,
            replaced: 274,
            added: 1,
            unnamed: 256,
            noTree: 0,
          },
          unnamedAtEnd: 256,
          unnamedChanged: [],
          parents: {
            checked: 274,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 256,
            total: 256,
          },
        },
        perSolve: {
          solves: '2m',
          presenceLookups: '256',
          pathLookups: '35',
          reached: '19',
          occurrences: '275',
          allChildrenRouted: '1',
        },
      },
      '1024': {
        totals: {
          solves: 1,
          asked: 1042,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 1043,
            replaced: 1042,
            added: 1,
            unnamed: 1024,
            noTree: 0,
          },
          unnamedAtEnd: 1024,
          unnamedChanged: [],
          parents: {
            checked: 1042,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 1024,
            total: 1024,
          },
        },
        perSolve: {
          solves: '2m',
          presenceLookups: '1024',
          pathLookups: '35',
          reached: '19',
          occurrences: '1043',
          allChildrenRouted: '1',
        },
      },
    },
    'context-change': {
      '64': {
        totals: {
          solves: 1,
          asked: 66,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 66,
            replaced: 66,
            added: 0,
            unnamed: 65,
            noTree: 0,
          },
          unnamedAtEnd: 65,
          unnamedChanged: [],
          parents: {
            checked: 66,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 64,
            total: 64,
          },
        },
        perSolve: {
          solves: '2m',
          presenceLookups: '64',
          pathLookups: '1',
          reached: '2',
          occurrences: '66',
          allChildrenRouted: '0',
        },
      },
      '256': {
        totals: {
          solves: 1,
          asked: 258,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 258,
            replaced: 258,
            added: 0,
            unnamed: 257,
            noTree: 0,
          },
          unnamedAtEnd: 257,
          unnamedChanged: [],
          parents: {
            checked: 258,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 256,
            total: 256,
          },
        },
        perSolve: {
          solves: '2m',
          presenceLookups: '256',
          pathLookups: '1',
          reached: '2',
          occurrences: '258',
          allChildrenRouted: '0',
        },
      },
      '1024': {
        totals: {
          solves: 1,
          asked: 1026,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 1026,
            replaced: 1026,
            added: 0,
            unnamed: 1025,
            noTree: 0,
          },
          unnamedAtEnd: 1025,
          unnamedChanged: [],
          parents: {
            checked: 1026,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 1024,
            total: 1024,
          },
        },
        perSolve: {
          solves: '2m',
          presenceLookups: '1024',
          pathLookups: '1',
          reached: '2',
          occurrences: '1026',
          allChildrenRouted: '0',
        },
      },
    },
    'subtree-reset': {
      '64': {
        totals: {
          solves: 2,
          asked: 147,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 82,
            replaced: 82,
            added: 0,
            unnamed: 64,
            noTree: 1,
          },
          unnamedAtEnd: 64,
          unnamedChanged: [],
          parents: {
            checked: 82,
            exceptions: [],
            noTree: 1,
          },
          departureRoots: {},
          presenceLookups: {
            max: 64,
            total: 128,
          },
        },
        perSolve: {
          solves: '2 3m',
          presenceLookups: '64 64',
          pathLookups: '33 33',
          reached: '18 18',
          occurrences: '82 82',
          allChildrenRouted: '1 1',
        },
      },
      '256': {
        totals: {
          solves: 2,
          asked: 531,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 274,
            replaced: 274,
            added: 0,
            unnamed: 256,
            noTree: 1,
          },
          unnamedAtEnd: 256,
          unnamedChanged: [],
          parents: {
            checked: 274,
            exceptions: [],
            noTree: 1,
          },
          departureRoots: {},
          presenceLookups: {
            max: 256,
            total: 512,
          },
        },
        perSolve: {
          solves: '2 3m',
          presenceLookups: '256 256',
          pathLookups: '33 33',
          reached: '18 18',
          occurrences: '274 274',
          allChildrenRouted: '1 1',
        },
      },
      '1024': {
        totals: {
          solves: 2,
          asked: 2067,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 1042,
            replaced: 1042,
            added: 0,
            unnamed: 1024,
            noTree: 1,
          },
          unnamedAtEnd: 1024,
          unnamedChanged: [],
          parents: {
            checked: 1042,
            exceptions: [],
            noTree: 1,
          },
          departureRoots: {},
          presenceLookups: {
            max: 1024,
            total: 2048,
          },
        },
        perSolve: {
          solves: '2 3m',
          presenceLookups: '1024 1024',
          pathLookups: '33 33',
          reached: '18 18',
          occurrences: '1042 1042',
          allChildrenRouted: '1 1',
        },
      },
    },
    'batch-write': {
      '64': {
        totals: {
          solves: 64,
          asked: 4160,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 4160,
            replaced: 4160,
            added: 0,
            unnamed: 4032,
            noTree: 0,
          },
          unnamedAtEnd: 4032,
          unnamedChanged: [],
          parents: {
            checked: 4160,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 63,
            total: 4032,
          },
        },
        perSolve: {
          solves:
            '2m 3m 4m 5m 6m 7m 8m 9m 10m 11m 12m 13m 14m 15m 16m 17m 18m 19m 20m 21m 22m 23m 24m 25m 26m 27m 28m 29m 30m 31m 32m 33m 34m 35m 36m 37m 38m 39m 40m 41m 42m 43m 44m 45m 46m 47m 48m 49m 50m 51m 52m 53m 54m 55m 56m 57m 58m 59m 60m 61m 62m 63m 64m 65m',
          presenceLookups:
            '63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63 63',
          pathLookups:
            '1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
          reached:
            '2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2',
          occurrences:
            '65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65 65',
          allChildrenRouted:
            '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0',
        },
      },
      '256': {
        totals: {
          solves: 256,
          asked: 65792,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 65792,
            replaced: 65792,
            added: 0,
            unnamed: 65280,
            noTree: 0,
          },
          unnamedAtEnd: 65280,
          unnamedChanged: [],
          parents: {
            checked: 65792,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 255,
            total: 65280,
          },
        },
        perSolve: {
          solves:
            '2m 3m 4m 5m 6m 7m 8m 9m 10m 11m 12m 13m 14m 15m 16m 17m 18m 19m 20m 21m 22m 23m 24m 25m 26m 27m 28m 29m 30m 31m 32m 33m 34m 35m 36m 37m 38m 39m 40m 41m 42m 43m 44m 45m 46m 47m 48m 49m 50m 51m 52m 53m 54m 55m 56m 57m 58m 59m 60m 61m 62m 63m 64m 65m 66m 67m 68m 69m 70m 71m 72m 73m 74m 75m 76m 77m 78m 79m 80m 81m 82m 83m 84m 85m 86m 87m 88m 89m 90m 91m 92m 93m 94m 95m 96m 97m 98m 99m 100m 101m 102m 103m 104m 105m 106m 107m 108m 109m 110m 111m 112m 113m 114m 115m 116m 117m 118m 119m 120m 121m 122m 123m 124m 125m 126m 127m 128m 129m 130m 131m 132m 133m 134m 135m 136m 137m 138m 139m 140m 141m 142m 143m 144m 145m 146m 147m 148m 149m 150m 151m 152m 153m 154m 155m 156m 157m 158m 159m 160m 161m 162m 163m 164m 165m 166m 167m 168m 169m 170m 171m 172m 173m 174m 175m 176m 177m 178m 179m 180m 181m 182m 183m 184m 185m 186m 187m 188m 189m 190m 191m 192m 193m 194m 195m 196m 197m 198m 199m 200m 201m 202m 203m 204m 205m 206m 207m 208m 209m 210m 211m 212m 213m 214m 215m 216m 217m 218m 219m 220m 221m 222m 223m 224m 225m 226m 227m 228m 229m 230m 231m 232m 233m 234m 235m 236m 237m 238m 239m 240m 241m 242m 243m 244m 245m 246m 247m 248m 249m 250m 251m 252m 253m 254m 255m 256m 257m',
          presenceLookups:
            '255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255 255',
          pathLookups:
            '1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
          reached:
            '2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2',
          occurrences:
            '257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257 257',
          allChildrenRouted:
            '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0',
        },
      },
      '1024': {
        totals: {
          solves: 1024,
          asked: 1049600,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 1049600,
            replaced: 1049600,
            added: 0,
            unnamed: 1047552,
            noTree: 0,
          },
          unnamedAtEnd: 1047552,
          unnamedChanged: [],
          parents: {
            checked: 1049600,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 1023,
            total: 1047552,
          },
        },
        perSolve: {
          solves:
            '2m 3m 4m 5m 6m 7m 8m 9m 10m 11m 12m 13m 14m 15m 16m 17m 18m 19m 20m 21m 22m 23m 24m 25m 26m 27m 28m 29m 30m 31m 32m 33m 34m 35m 36m 37m 38m 39m 40m 41m 42m 43m 44m 45m 46m 47m 48m 49m 50m 51m 52m 53m 54m 55m 56m 57m 58m 59m 60m 61m 62m 63m 64m 65m 66m 67m 68m 69m 70m 71m 72m 73m 74m 75m 76m 77m 78m 79m 80m 81m 82m 83m 84m 85m 86m 87m 88m 89m 90m 91m 92m 93m 94m 95m 96m 97m 98m 99m 100m 101m 102m 103m 104m 105m 106m 107m 108m 109m 110m 111m 112m 113m 114m 115m 116m 117m 118m 119m 120m 121m 122m 123m 124m 125m 126m 127m 128m 129m 130m 131m 132m 133m 134m 135m 136m 137m 138m 139m 140m 141m 142m 143m 144m 145m 146m 147m 148m 149m 150m 151m 152m 153m 154m 155m 156m 157m 158m 159m 160m 161m 162m 163m 164m 165m 166m 167m 168m 169m 170m 171m 172m 173m 174m 175m 176m 177m 178m 179m 180m 181m 182m 183m 184m 185m 186m 187m 188m 189m 190m 191m 192m 193m 194m 195m 196m 197m 198m 199m 200m 201m 202m 203m 204m 205m 206m 207m 208m 209m 210m 211m 212m 213m 214m 215m 216m 217m 218m 219m 220m 221m 222m 223m 224m 225m 226m 227m 228m 229m 230m 231m 232m 233m 234m 235m 236m 237m 238m 239m 240m 241m 242m 243m 244m 245m 246m 247m 248m 249m 250m 251m 252m 253m 254m 255m 256m 257m 258m 259m 260m 261m 262m 263m 264m 265m 266m 267m 268m 269m 270m 271m 272m 273m 274m 275m 276m 277m 278m 279m 280m 281m 282m 283m 284m 285m 286m 287m 288m 289m 290m 291m 292m 293m 294m 295m 296m 297m 298m 299m 300m 301m 302m 303m 304m 305m 306m 307m 308m 309m 310m 311m 312m 313m 314m 315m 316m 317m 318m 319m 320m 321m 322m 323m 324m 325m 326m 327m 328m 329m 330m 331m 332m 333m 334m 335m 336m 337m 338m 339m 340m 341m 342m 343m 344m 345m 346m 347m 348m 349m 350m 351m 352m 353m 354m 355m 356m 357m 358m 359m 360m 361m 362m 363m 364m 365m 366m 367m 368m 369m 370m 371m 372m 373m 374m 375m 376m 377m 378m 379m 380m 381m 382m 383m 384m 385m 386m 387m 388m 389m 390m 391m 392m 393m 394m 395m 396m 397m 398m 399m 400m 401m 402m 403m 404m 405m 406m 407m 408m 409m 410m 411m 412m 413m 414m 415m 416m 417m 418m 419m 420m 421m 422m 423m 424m 425m 426m 427m 428m 429m 430m 431m 432m 433m 434m 435m 436m 437m 438m 439m 440m 441m 442m 443m 444m 445m 446m 447m 448m 449m 450m 451m 452m 453m 454m 455m 456m 457m 458m 459m 460m 461m 462m 463m 464m 465m 466m 467m 468m 469m 470m 471m 472m 473m 474m 475m 476m 477m 478m 479m 480m 481m 482m 483m 484m 485m 486m 487m 488m 489m 490m 491m 492m 493m 494m 495m 496m 497m 498m 499m 500m 501m 502m 503m 504m 505m 506m 507m 508m 509m 510m 511m 512m 513m 514m 515m 516m 517m 518m 519m 520m 521m 522m 523m 524m 525m 526m 527m 528m 529m 530m 531m 532m 533m 534m 535m 536m 537m 538m 539m 540m 541m 542m 543m 544m 545m 546m 547m 548m 549m 550m 551m 552m 553m 554m 555m 556m 557m 558m 559m 560m 561m 562m 563m 564m 565m 566m 567m 568m 569m 570m 571m 572m 573m 574m 575m 576m 577m 578m 579m 580m 581m 582m 583m 584m 585m 586m 587m 588m 589m 590m 591m 592m 593m 594m 595m 596m 597m 598m 599m 600m 601m 602m 603m 604m 605m 606m 607m 608m 609m 610m 611m 612m 613m 614m 615m 616m 617m 618m 619m 620m 621m 622m 623m 624m 625m 626m 627m 628m 629m 630m 631m 632m 633m 634m 635m 636m 637m 638m 639m 640m 641m 642m 643m 644m 645m 646m 647m 648m 649m 650m 651m 652m 653m 654m 655m 656m 657m 658m 659m 660m 661m 662m 663m 664m 665m 666m 667m 668m 669m 670m 671m 672m 673m 674m 675m 676m 677m 678m 679m 680m 681m 682m 683m 684m 685m 686m 687m 688m 689m 690m 691m 692m 693m 694m 695m 696m 697m 698m 699m 700m 701m 702m 703m 704m 705m 706m 707m 708m 709m 710m 711m 712m 713m 714m 715m 716m 717m 718m 719m 720m 721m 722m 723m 724m 725m 726m 727m 728m 729m 730m 731m 732m 733m 734m 735m 736m 737m 738m 739m 740m 741m 742m 743m 744m 745m 746m 747m 748m 749m 750m 751m 752m 753m 754m 755m 756m 757m 758m 759m 760m 761m 762m 763m 764m 765m 766m 767m 768m 769m 770m 771m 772m 773m 774m 775m 776m 777m 778m 779m 780m 781m 782m 783m 784m 785m 786m 787m 788m 789m 790m 791m 792m 793m 794m 795m 796m 797m 798m 799m 800m 801m 802m 803m 804m 805m 806m 807m 808m 809m 810m 811m 812m 813m 814m 815m 816m 817m 818m 819m 820m 821m 822m 823m 824m 825m 826m 827m 828m 829m 830m 831m 832m 833m 834m 835m 836m 837m 838m 839m 840m 841m 842m 843m 844m 845m 846m 847m 848m 849m 850m 851m 852m 853m 854m 855m 856m 857m 858m 859m 860m 861m 862m 863m 864m 865m 866m 867m 868m 869m 870m 871m 872m 873m 874m 875m 876m 877m 878m 879m 880m 881m 882m 883m 884m 885m 886m 887m 888m 889m 890m 891m 892m 893m 894m 895m 896m 897m 898m 899m 900m 901m 902m 903m 904m 905m 906m 907m 908m 909m 910m 911m 912m 913m 914m 915m 916m 917m 918m 919m 920m 921m 922m 923m 924m 925m 926m 927m 928m 929m 930m 931m 932m 933m 934m 935m 936m 937m 938m 939m 940m 941m 942m 943m 944m 945m 946m 947m 948m 949m 950m 951m 952m 953m 954m 955m 956m 957m 958m 959m 960m 961m 962m 963m 964m 965m 966m 967m 968m 969m 970m 971m 972m 973m 974m 975m 976m 977m 978m 979m 980m 981m 982m 983m 984m 985m 986m 987m 988m 989m 990m 991m 992m 993m 994m 995m 996m 997m 998m 999m 1000m 1001m 1002m 1003m 1004m 1005m 1006m 1007m 1008m 1009m 1010m 1011m 1012m 1013m 1014m 1015m 1016m 1017m 1018m 1019m 1020m 1021m 1022m 1023m 1024m 1025m',
          presenceLookups:
            '1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023 1023',
          pathLookups:
            '1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
          reached:
            '2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2',
          occurrences:
            '1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025 1025',
          allChildrenRouted:
            '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0',
        },
      },
    },
    commit: {
      '64': {
        totals: {
          solves: 1,
          asked: 65,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 65,
            replaced: 65,
            added: 0,
            unnamed: 63,
            noTree: 0,
          },
          unnamedAtEnd: 63,
          unnamedChanged: [],
          parents: {
            checked: 65,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 63,
            total: 63,
          },
        },
        perSolve: {
          solves: '2m',
          presenceLookups: '63',
          pathLookups: '1',
          reached: '2',
          occurrences: '65',
          allChildrenRouted: '0',
        },
      },
      '256': {
        totals: {
          solves: 1,
          asked: 257,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 257,
            replaced: 257,
            added: 0,
            unnamed: 255,
            noTree: 0,
          },
          unnamedAtEnd: 255,
          unnamedChanged: [],
          parents: {
            checked: 257,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 255,
            total: 255,
          },
        },
        perSolve: {
          solves: '2m',
          presenceLookups: '255',
          pathLookups: '1',
          reached: '2',
          occurrences: '257',
          allChildrenRouted: '0',
        },
      },
      '1024': {
        totals: {
          solves: 1,
          asked: 1025,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 1025,
            replaced: 1025,
            added: 0,
            unnamed: 1023,
            noTree: 0,
          },
          unnamedAtEnd: 1023,
          unnamedChanged: [],
          parents: {
            checked: 1025,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 1023,
            total: 1023,
          },
        },
        perSolve: {
          solves: '2m',
          presenceLookups: '1023',
          pathLookups: '1',
          reached: '2',
          occurrences: '1025',
          allChildrenRouted: '0',
        },
      },
    },
    delivery: {
      '64': {
        totals: {
          solves: 1,
          asked: 82,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 82,
            replaced: 82,
            added: 0,
            unnamed: 80,
            noTree: 0,
          },
          unnamedAtEnd: 80,
          unnamedChanged: [],
          parents: {
            checked: 82,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 80,
            total: 80,
          },
        },
        perSolve: {
          solves: '2m',
          presenceLookups: '80',
          pathLookups: '1',
          reached: '2',
          occurrences: '82',
          allChildrenRouted: '0',
        },
      },
      '256': {
        totals: {
          solves: 1,
          asked: 274,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 274,
            replaced: 274,
            added: 0,
            unnamed: 272,
            noTree: 0,
          },
          unnamedAtEnd: 272,
          unnamedChanged: [],
          parents: {
            checked: 274,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 272,
            total: 272,
          },
        },
        perSolve: {
          solves: '2m',
          presenceLookups: '272',
          pathLookups: '1',
          reached: '2',
          occurrences: '274',
          allChildrenRouted: '0',
        },
      },
      '1024': {
        totals: {
          solves: 1,
          asked: 1042,
          differences: [],
          departures: 0,
          w: [],
          theorem: {
            compared: 1042,
            replaced: 1042,
            added: 0,
            unnamed: 1040,
            noTree: 0,
          },
          unnamedAtEnd: 1040,
          unnamedChanged: [],
          parents: {
            checked: 1042,
            exceptions: [],
            noTree: 0,
          },
          departureRoots: {},
          presenceLookups: {
            max: 1040,
            total: 1040,
          },
        },
        perSolve: {
          solves: '2m',
          presenceLookups: '1040',
          pathLookups: '1',
          reached: '2',
          occurrences: '1042',
          allChildrenRouted: '0',
        },
      },
    },
  },
  builder: {
    s2c: [
      '1 /on <- true solve 1 #3 /c/k present false by lists',
      '4 /on <- true solve 1 #4 /c/k present false by lists',
    ],
    R1: [
      '2 /depth <- 1 solve 1 #7 /node/next/next present false by found',
      '2 /depth <- 1 solve 1 #8 /node/next/next/level present false by lists',
      '4 /other <- 1 solve 1 #13 /node/next/next/next present false by found',
      '4 /other <- 1 solve 1 #14 /node/next/next/next/level present false by lists',
    ],
  },
  scenes: {
    X2: {
      views: 4,
      w: [],
      solves: [
        {
          label: '1 /on <- true solve 1',
          asked: 6,
          differences: [],
          departures: [
            '#3 /c/m present false by lists',
            '#4 /c/m/k present false by inherited',
          ],
          departureRoots: ['#3 /c/m rule 3 (no public child)'],
          theorem: {
            compared: 4,
            replaced: 4,
            added: 0,
            unnamed: 0,
            unnamedChanged: [],
          },
          parents: {
            checked: 6,
            exceptions: [],
          },
        },
        {
          label: '2 /x <- 1 solve 1',
          asked: 4,
          differences: [],
          departures: [],
          departureRoots: [],
          theorem: {
            compared: 4,
            replaced: 4,
            added: 0,
            unnamed: 1,
            unnamedChanged: [],
          },
          parents: {
            checked: 4,
            exceptions: [],
          },
        },
        {
          label: '3 /on <- false solve 1',
          asked: 4,
          differences: [],
          departures: [],
          departureRoots: [],
          theorem: {
            compared: 6,
            replaced: 4,
            added: 2,
            unnamed: 1,
            unnamedChanged: [],
          },
          parents: {
            checked: 4,
            exceptions: [],
          },
        },
      ],
    },
    X3: {
      views: 5,
      w: [],
      solves: [
        {
          label: '1 /on <- true solve 1',
          asked: 5,
          differences: [],
          departures: ['#4 /c/k present false by lists'],
          departureRoots: ['#4 /c/k rule 3 (no public child)'],
          theorem: {
            compared: 4,
            replaced: 4,
            added: 0,
            unnamed: 1,
            unnamedChanged: [],
          },
          parents: {
            checked: 5,
            exceptions: [],
          },
        },
        {
          label: '2 /x <- 1 solve 1',
          asked: 4,
          differences: [],
          departures: [],
          departureRoots: [],
          theorem: {
            compared: 4,
            replaced: 4,
            added: 0,
            unnamed: 1,
            unnamedChanged: [],
          },
          parents: {
            checked: 4,
            exceptions: [],
          },
        },
        {
          label: '3 /x <- 2 solve 1',
          asked: 4,
          differences: [],
          departures: [],
          departureRoots: [],
          theorem: {
            compared: 4,
            replaced: 4,
            added: 0,
            unnamed: 1,
            unnamedChanged: [],
          },
          parents: {
            checked: 4,
            exceptions: [],
          },
        },
        {
          label: '4 /on <- false solve 1',
          asked: 4,
          differences: [],
          departures: [],
          departureRoots: [],
          theorem: {
            compared: 5,
            replaced: 4,
            added: 1,
            unnamed: 1,
            unnamedChanged: [],
          },
          parents: {
            checked: 4,
            exceptions: [],
          },
        },
      ],
    },
    X4: {
      views: 4,
      w: [],
      solves: [
        {
          label: '1 /u <- "s" solve 1',
          asked: 68,
          differences: [],
          departures: [
            '#66 /u/0 present false by lists',
            '#67 /u/1 present false by lists',
          ],
          departureRoots: [
            '#66 /u/0 rule 3 (no public child)',
            '#67 /u/1 rule 3 (no public child)',
          ],
          theorem: {
            compared: 66,
            replaced: 66,
            added: 0,
            unnamed: 0,
            unnamedChanged: [],
          },
          parents: {
            checked: 68,
            exceptions: [],
          },
        },
        {
          label: '2 /u <- ["c"] solve 1',
          asked: 66,
          differences: [],
          departures: [],
          departureRoots: [],
          theorem: {
            compared: 67,
            replaced: 66,
            added: 1,
            unnamed: 0,
            unnamedChanged: [],
          },
          parents: {
            checked: 66,
            exceptions: [],
          },
        },
        {
          label: '3 /f0 <- "v" solve 1',
          asked: 67,
          differences: [],
          departures: [],
          departureRoots: [],
          theorem: {
            compared: 67,
            replaced: 67,
            added: 0,
            unnamed: 1,
            unnamedChanged: [],
          },
          parents: {
            checked: 67,
            exceptions: [],
          },
        },
      ],
    },
    X5: {
      views: 3,
      w: [],
      solves: [
        {
          label: '1 /on <- true solve 1',
          asked: 4,
          differences: [],
          departures: [],
          departureRoots: [],
          theorem: {
            compared: 6,
            replaced: 6,
            added: 0,
            unnamed: 0,
            unnamedChanged: [],
          },
          parents: {
            checked: 4,
            exceptions: [],
          },
        },
        {
          label: '2 /on <- false solve 1',
          asked: 4,
          differences: [],
          departures: [],
          departureRoots: [],
          theorem: {
            compared: 6,
            replaced: 6,
            added: 0,
            unnamed: 0,
            unnamedChanged: [],
          },
          parents: {
            checked: 4,
            exceptions: [],
          },
        },
      ],
    },
    X6d3: {
      views: 4,
      w: [],
      solves: [
        {
          label: '1 /depth <- 1 solve 1',
          asked: 14,
          differences: [],
          departures: [
            '#10 /node/next/next present false by found',
            '#11 /node/next/next/level present false by lists',
            '#12 /node/next/next/next present false by lists',
            '#13 /node/next/next/next/level present false by inherited',
          ],
          departureRoots: ['#10 /node/next/next rule 1'],
          theorem: {
            compared: 11,
            replaced: 11,
            added: 0,
            unnamed: 1,
            unnamedChanged: [],
          },
          parents: {
            checked: 14,
            exceptions: [],
          },
        },
        {
          label: '2 /depth <- 3 solve 1',
          asked: 10,
          differences: [],
          departures: [],
          departureRoots: [],
          theorem: {
            compared: 15,
            replaced: 11,
            added: 4,
            unnamed: 1,
            unnamedChanged: [],
          },
          parents: {
            checked: 10,
            exceptions: [],
          },
        },
        {
          label: '3 /other <- 1 solve 1',
          asked: 14,
          differences: [],
          departures: [
            '#17 /node/next/next/next present false by found',
            '#18 /node/next/next/next/level present false by lists',
          ],
          departureRoots: ['#17 /node/next/next/next rule 1'],
          theorem: {
            compared: 13,
            replaced: 13,
            added: 0,
            unnamed: 2,
            unnamedChanged: [],
          },
          parents: {
            checked: 14,
            exceptions: [],
          },
        },
      ],
    },
    X6d4: {
      views: 4,
      w: [],
      solves: [
        {
          label: '1 /depth <- 1 solve 1',
          asked: 16,
          differences: [],
          departures: [
            '#10 /node/next/next present false by found',
            '#11 /node/next/next/level present false by lists',
            '#12 /node/next/next/next present false by lists',
            '#13 /node/next/next/next/level present false by inherited',
            '#14 /node/next/next/next/next present false by inherited',
            '#15 /node/next/next/next/next/level present false by inherited',
          ],
          departureRoots: ['#10 /node/next/next rule 1'],
          theorem: {
            compared: 11,
            replaced: 11,
            added: 0,
            unnamed: 1,
            unnamedChanged: [],
          },
          parents: {
            checked: 16,
            exceptions: [],
          },
        },
        {
          label: '2 /depth <- 4 solve 1',
          asked: 10,
          differences: [],
          departures: [],
          departureRoots: [],
          theorem: {
            compared: 17,
            replaced: 11,
            added: 6,
            unnamed: 1,
            unnamedChanged: [],
          },
          parents: {
            checked: 10,
            exceptions: [],
          },
        },
        {
          label: '3 /other <- 1 solve 1',
          asked: 16,
          differences: [],
          departures: [
            '#19 /node/next/next/next present false by found',
            '#20 /node/next/next/next/level present false by lists',
            '#21 /node/next/next/next/next present false by lists',
            '#22 /node/next/next/next/next/level present false by inherited',
          ],
          departureRoots: ['#19 /node/next/next/next rule 1'],
          theorem: {
            compared: 13,
            replaced: 13,
            added: 0,
            unnamed: 2,
            unnamedChanged: [],
          },
          parents: {
            checked: 16,
            exceptions: [],
          },
        },
      ],
    },
    X6failed: {
      views: 6,
      w: [],
      solves: [
        {
          label: '1 /depth <- 3 solve 1',
          asked: 12,
          differences: [],
          departures: [],
          departureRoots: [],
          theorem: {
            compared: 13,
            replaced: 13,
            added: 0,
            unnamed: 1,
            unnamedChanged: [],
          },
          parents: {
            checked: 12,
            exceptions: [],
          },
        },
        {
          label: '2 /on <- true solve 1',
          asked: 12,
          differences: [],
          departures: [],
          departureRoots: [],
          theorem: {
            compared: 13,
            replaced: 13,
            added: 0,
            unnamed: 1,
            unnamedChanged: [],
          },
          parents: {
            checked: 12,
            exceptions: [],
          },
        },
        {
          label: '3 /on <- false and /depth <- 1 in one batch solve 2',
          asked: 12,
          differences: [],
          departures: [
            '#10 /node/next/next present false by found',
            '#11 /node/next/next/level present false by lists',
          ],
          departureRoots: ['#10 /node/next/next rule 1'],
          theorem: {
            compared: 11,
            replaced: 11,
            added: 0,
            unnamed: 3,
            unnamedChanged: [],
          },
          parents: {
            checked: 12,
            exceptions: [],
          },
        },
        {
          label: '4 /other <- 1 solve 1',
          asked: 10,
          differences: [],
          departures: [],
          departureRoots: [],
          theorem: {
            compared: 11,
            replaced: 11,
            added: 0,
            unnamed: 2,
            unnamedChanged: [],
          },
          parents: {
            checked: 10,
            exceptions: [],
          },
        },
      ],
    },
  },
};
