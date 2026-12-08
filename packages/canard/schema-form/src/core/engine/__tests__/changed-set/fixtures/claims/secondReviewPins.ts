// Facts of the second review's claims H1, M4, M5, M7 and H2 on the present code (6d0b16593), read from a run of secondReviewClaims.test.ts.

/** Observed facts by scene. */
export const SECOND_REVIEW_FACTS: Readonly<Record<string, unknown>> = {
  "H1 formula": {
    "thrown": [
      "/a <- 0 threw Derive expression failed at #/properties/d/controls/derived"
    ],
    "solves": [
      "load solve 1 | /d named true | instancesByPath 2 | evaluations at /d: #/properties/d/controls/derived error false | flag evaluations: none | flag hosts none",
      "1 /a <- 0 solve 1 | /d named true | instancesByPath 2 | evaluations at /d: #/properties/d/controls/derived error true | flag evaluations: none | flag hosts none",
      "2 /a <- 2 solve 1 | /d named true | instancesByPath 2 | evaluations at /d: none | flag evaluations: none | flag hosts none"
    ]
  },
  "H1 flag": {
    "thrown": [
      "/a <- 0 threw State key expression failed at #/properties/f/controls/visible"
    ],
    "solves": [
      "load solve 1 | /f named true | instancesByPath 2 | evaluations at /f: #/properties/f/controls/visible error false | flag evaluations: #/properties/f/controls/visible error false | flag hosts /f",
      "1 /a <- 0 solve 1 | /f named false | instancesByPath 2 | evaluations at /f: #/properties/f/controls/visible error true | flag evaluations: #/properties/f/controls/visible error true | flag hosts /f",
      "2 /a <- 2 solve 1 | /f named false | instancesByPath 2 | evaluations at /f: #/properties/f/controls/visible error false | flag evaluations: #/properties/f/controls/visible error false | flag hosts /f"
    ]
  },
  "H1 K": {
    "solvesSeen": 250,
    "lines": [
      "scale context-change 2 operation solve 1: outcomes -; flag hosts /reader",
      "scene 5 flags and a reset predicate in authored order c, a, b 1 /u <- \"unrelated\" solve 1: outcomes -; flag hosts /c,/a,/b",
      "scene 5 flags and a reset predicate in authored order c, a, b 2 context change solve 1: outcomes -; flag hosts /c,/a,/b"
    ]
  },
  "M4": [
    "scale load-defaults load solve 3: loadTypes 1, loadStrategies 1",
    "scale load-defaults load solve 4: loadTypes 2, loadStrategies 2",
    "scale load-defaults load solve 5: loadTypes 3, loadStrategies 3",
    "scale load-defaults load solve 6: loadTypes 4, loadStrategies 4",
    "scale load-defaults load solve 7: loadTypes 5, loadStrategies 5",
    "scale load-defaults load solve 8: loadTypes 6, loadStrategies 6",
    "scale load-defaults load solve 9: loadTypes 7, loadStrategies 7",
    "scale load-defaults load solve 10: loadTypes 8, loadStrategies 8",
    "scale load-defaults load solve 11: loadTypes 9, loadStrategies 9",
    "scale load-defaults load solve 12: loadTypes 10, loadStrategies 10",
    "scale load-defaults load solve 13: loadTypes 11, loadStrategies 11",
    "scale load-defaults load solve 14: loadTypes 12, loadStrategies 12",
    "scale load-defaults load solve 15: loadTypes 13, loadStrategies 13",
    "scale load-defaults load solve 16: loadTypes 14, loadStrategies 14",
    "scale load-defaults load solve 17: loadTypes 15, loadStrategies 15",
    "scale load-defaults load solve 18: loadTypes 16, loadStrategies 16",
    "scale load-defaults load solve 19: loadTypes 17, loadStrategies 17",
    "scale load-defaults load solve 20: loadTypes 18, loadStrategies 18",
    "scale load-defaults load solve 21: loadTypes 19, loadStrategies 19",
    "scale load-defaults load solve 22: loadTypes 20, loadStrategies 20",
    "scale load-defaults load solve 23: loadTypes 21, loadStrategies 21",
    "scale load-defaults load solve 24: loadTypes 22, loadStrategies 22",
    "scale load-defaults load solve 25: loadTypes 23, loadStrategies 23",
    "scale load-defaults load solve 26: loadTypes 24, loadStrategies 24",
    "scale load-defaults load solve 27: loadTypes 25, loadStrategies 25",
    "scale load-defaults load solve 28: loadTypes 26, loadStrategies 26",
    "scale load-defaults load solve 29: loadTypes 27, loadStrategies 27",
    "scale load-defaults load solve 30: loadTypes 28, loadStrategies 28",
    "scale load-defaults load solve 31: loadTypes 29, loadStrategies 29",
    "scale load-defaults load solve 32: loadTypes 30, loadStrategies 30",
    "scale load-defaults load solve 33: loadTypes 31, loadStrategies 31",
    "scale load-defaults load solve 34: loadTypes 32, loadStrategies 32",
    "scale load-defaults load solve 35: loadTypes 33, loadStrategies 33",
    "scale load-defaults load solve 36: loadTypes 34, loadStrategies 34",
    "scale load-defaults load solve 37: loadTypes 35, loadStrategies 35",
    "scale load-defaults load solve 38: loadTypes 36, loadStrategies 36",
    "scale load-defaults load solve 39: loadTypes 37, loadStrategies 37",
    "scale load-defaults load solve 40: loadTypes 38, loadStrategies 38",
    "scale load-defaults load solve 41: loadTypes 39, loadStrategies 39",
    "scale load-defaults load solve 42: loadTypes 40, loadStrategies 40",
    "scale load-defaults load solve 43: loadTypes 41, loadStrategies 41",
    "scale load-defaults load solve 44: loadTypes 42, loadStrategies 42",
    "scale load-defaults load solve 45: loadTypes 43, loadStrategies 43",
    "scale load-defaults load solve 46: loadTypes 44, loadStrategies 44",
    "scale load-defaults load solve 47: loadTypes 45, loadStrategies 45",
    "scale load-defaults load solve 48: loadTypes 46, loadStrategies 46",
    "scale load-defaults load solve 49: loadTypes 47, loadStrategies 47",
    "scale load-defaults load solve 50: loadTypes 48, loadStrategies 48",
    "scale load-defaults load solve 51: loadTypes 49, loadStrategies 49",
    "scale load-defaults load solve 52: loadTypes 50, loadStrategies 50",
    "scale load-defaults load solve 53: loadTypes 51, loadStrategies 51",
    "scale load-defaults load solve 54: loadTypes 52, loadStrategies 52",
    "scale load-defaults load solve 55: loadTypes 53, loadStrategies 53",
    "scale load-defaults load solve 56: loadTypes 54, loadStrategies 54",
    "scale load-defaults load solve 57: loadTypes 55, loadStrategies 55",
    "scale load-defaults load solve 58: loadTypes 56, loadStrategies 56",
    "scale load-defaults load solve 59: loadTypes 57, loadStrategies 57",
    "scale load-defaults load solve 60: loadTypes 58, loadStrategies 58",
    "scale load-defaults load solve 61: loadTypes 59, loadStrategies 59",
    "scale load-defaults load solve 62: loadTypes 60, loadStrategies 60",
    "scale load-defaults load solve 63: loadTypes 61, loadStrategies 61",
    "scale load-defaults load solve 64: loadTypes 62, loadStrategies 62",
    "scale load-defaults load solve 65: loadTypes 63, loadStrategies 63",
    "scale subtree-reset 2 operation solve 1: loadTypes 64, loadStrategies 64",
    "facts s2c branch closes to terminal and reopens 1 /on <- true solve 1: terminalSources 1",
    "facts s2c branch closes to terminal and reopens 4 /on <- true solve 1: terminalSources 1",
    "scene 2 two injects authored z before a load solve 2: injects 2, loadTypes 2, loadStrategies 2",
    "scene 2 two injects authored z before a 1 /a <- 3 solve 1: injects 1",
    "scene 2 two injects authored z before a 1 /a <- 3 solve 2: injects 1",
    "scene 2 two injects authored z before a 2 /z <- 4 solve 1: injects 1",
    "scene 2 two injects authored z before a 2 /z <- 4 solve 2: injects 1",
    "scene 3 subtree reset 2 /scope resetSubtree() solve 1: loadTypes 1, loadStrategies 1",
    "scene 5 flags and a reset predicate in authored order c, a, b 1 /u <- \"unrelated\" solve 1: resetInteraction 1",
    "scene 5 flags and a reset predicate in authored order c, a, b 2 context change solve 1: resetInteraction 1"
  ],
  "M5": {
    "lines": [
      "F a diverging loop turned on, then unrelated writes, then turned off 2 /u <- \"a\" solve 1: previously live 5, load false",
      "F a diverging loop turned on, then unrelated writes, then turned off 3 /on <- false solve 1: previously live 5, load false",
      "F2 a value that makes a loop diverge, then a batch that repairs it and gates g off 2 /u <- \"a\" solve 1: previously live 7, load false",
      "F2 a value that makes a loop diverge, then a batch that repairs it and gates g off 3 /n <- 0 and /k <- 1 in one batch solve 1: previously live 7, load false"
    ],
    "thrown": [
      "/on <- true threw Settlement budget exceeded at /on",
      "/u <- \"a\" threw Settlement budget exceeded at /u",
      "/n <- 1 threw Settlement budget exceeded at /n",
      "/u <- \"a\" threw Settlement budget exceeded at /u"
    ]
  },
  "M7 N5": {
    "runs": 1,
    "keys": 5
  },
  "M7": {
    "leaf-write": {
      "64": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 79
      },
      "256": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 271
      },
      "1024": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 1039
      }
    },
    "loop-discovery": {
      "64": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 69
      },
      "256": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 261
      },
      "1024": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 1029
      }
    },
    "object-write": {
      "64": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 67
      },
      "256": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 259
      },
      "1024": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 1027
      }
    },
    "load": {
      "64": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 0
      },
      "256": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 0
      },
      "1024": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 0
      }
    },
    "load-defaults": {
      "64": {
        "solves": 65,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 4160
      },
      "256": {
        "solves": 257,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 65792
      },
      "1024": {
        "solves": 1025,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 1049600
      }
    },
    "array-front-insert": {
      "64": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 82
      },
      "256": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 274
      },
      "1024": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 1042
      }
    },
    "context-change": {
      "64": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 66
      },
      "256": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 258
      },
      "1024": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 1026
      }
    },
    "subtree-reset": {
      "64": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 65
      },
      "256": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 257
      },
      "1024": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 1025
      }
    },
    "batch-write": {
      "64": {
        "solves": 64,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 4160
      },
      "256": {
        "solves": 256,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 65792
      },
      "1024": {
        "solves": 1024,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 1049600
      }
    },
    "commit": {
      "64": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 65
      },
      "256": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 257
      },
      "1024": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 1025
      }
    },
    "delivery": {
      "64": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 82
      },
      "256": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 274
      },
      "1024": {
        "solves": 1,
        "runs": 0,
        "keys": 0,
        "previouslyLive": 1042
      }
    }
  },
  "H2": {
    "classes": {
      "not reached, a condition holds": 42,
      "reached, no condition": 40,
      "not reached, no condition": 170,
      "reached, a condition holds": 2
    },
    "lines": [
      "scale leaf-write load solve 1: calls none; conditions no previous,mode change",
      "scale loop-discovery load solve 1: calls none; conditions no previous,mode change",
      "scale object-write load solve 1: calls none; conditions no previous,mode change",
      "scale load load solve 1: calls none; conditions no previous,mode change",
      "scale load-defaults load solve 1: calls none; conditions no previous,mode change",
      "scale array-front-insert load solve 1: calls none; conditions no previous,mode change",
      "scale context-change load solve 1: calls none; conditions no previous,mode change",
      "scale subtree-reset load solve 1: calls none; conditions no previous,mode change",
      "scale batch-write load solve 1: calls none; conditions no previous,mode change",
      "scale commit load solve 1: calls none; conditions no previous,mode change",
      "scale delivery load solve 1: calls none; conditions no previous,mode change",
      "facts s2a object default and derived {x:1} load solve 1: calls none; conditions no previous,mode change",
      "facts s2a-alt derived reads ../t load solve 1: calls none; conditions no previous,mode change",
      "facts s2b y = ../x + 1 load solve 1: calls none; conditions no previous,mode change",
      "facts s2c branch closes to terminal and reopens load solve 1: calls none; conditions no previous,mode change",
      "facts s2c branch closes to terminal and reopens 2 /on <- false solve 1: calls seeds 1; conditions openings",
      "facts s2c branch closes to terminal and reopens 6 /on <- false solve 1: calls seeds 1; conditions openings",
      "facts s3a refused cyclic writes b then a load solve 1: calls none; conditions no previous,mode change",
      "facts s3a refused cyclic writes a then b load solve 1: calls none; conditions no previous,mode change",
      "facts s3a refused cyclic writes c, a, b load solve 1: calls none; conditions no previous,mode change",
      "facts s3b insert at the head of a list load solve 1: calls none; conditions no previous,mode change",
      "facts s4a virtual group pair load solve 1: calls none; conditions no previous,mode change",
      "facts s4b fixed-prefix tuple loaded empty load solve 1: calls none; conditions no previous,mode change",
      "facts s4c undeclared keys removed and merged back load solve 1: calls none; conditions no previous,mode change",
      "facts s4c undeclared keys reordered by overwrite load solve 1: calls none; conditions no previous,mode change",
      "facts s5a -0 over 0 with derived 1 / ../a load solve 1: calls none; conditions no previous,mode change",
      "facts s5b propertyOrder under a gate load solve 1: calls none; conditions no previous,mode change",
      "facts s5c formula returning a new Date load solve 1: calls none; conditions no previous,mode change",
      "facts s7 parent gate adds omitEmpty false and a default load solve 1: calls none; conditions no previous,mode change",
      "facts x7 the same gate hosted outside load solve 1: calls none; conditions no previous,mode change",
      "facts x7 the gate on the defaulted child load solve 1: calls none; conditions no previous,mode change",
      "scene 1 derived object over three children load solve 1: calls none; conditions no previous,mode change",
      "scene 1 gate adds required x to its host load solve 1: calls none; conditions no previous,mode change",
      "scene 2 middle property gated off and on load solve 1: calls none; conditions no previous,mode change",
      "scene 2 properties named '10' and '2' load solve 1: calls none; conditions no previous,mode change",
      "scene 2 list after insert(0) load solve 1: calls none; conditions no previous,mode change",
      "scene 2 two injects authored z before a load solve 1: calls none; conditions no previous,mode change",
      "scene 3 subtree reset load solve 1: calls none; conditions no previous,mode change",
      "scene 3 batch of two writes load solve 1: calls none; conditions no previous,mode change",
      "scene 4 tuple loaded empty, /1 written load solve 1: calls none; conditions no previous,mode change",
      "scene 4 eight nullable items with omitTrailingEmpty load solve 1: calls none; conditions no previous,mode change",
      "scene 4 virtual pair over a and b load solve 1: calls none; conditions no previous,mode change",
      "scene 5 flags and a reset predicate in authored order c, a, b load solve 1: calls none; conditions no previous,mode change",
      "H2 a form without gates or formulas load solve 1: calls none; conditions no previous,mode change",
      "H2 a form without gates or formulas 1 /a <- \"x\" solve 1: calls none; conditions none",
      "H2 a form without gates or formulas 2 /list <- [1,2] solve 1: calls none; conditions none",
      "H2 a form without gates or formulas 3 /a <- \"y\" solve 1: calls none; conditions none"
    ]
  }
};
