/**
 * Pinned records of askedClose.test.ts and askedScenes.test.ts, read from runs on the present engine
 * at 1a4822d0b (design-s3-kept-and-close-2.md runs 1 to 6). X9's journal.departed names the
 * departures of a two-layout Solve by their preceding pointer, and X5 records its premise as not
 * reached; their test titles say so.
 */
export const ASKED_PINS: {
  readonly families: Record<string, unknown>;
  readonly scale: Record<string, unknown>;
  readonly cases: Record<string, unknown>;
  readonly lookups: Record<string, unknown>;
  readonly scenes: Record<string, unknown>;
  readonly routes: unknown;
  readonly fresh: Record<string, unknown>;
} = {
  "families": {
    "K": {
      "solves": 209,
      "lifetimes": 9398,
      "asked": 2756,
      "departedBy": {
        "no-hold": 0,
        "a": 3,
        "b": 2,
        "c": 0
      },
      "differences": [],
      "kept": {
        "same": 0,
        "equal": 6642,
        "differ": []
      },
      "lemma": {
        "checked": 1,
        "exceptions": []
      },
      "unreached": {
        "checked": 6577,
        "noTree": 2,
        "exceptions": []
      },
      "lookups": {
        "walk": 10,
        "after": {
          "anonymous in readViewSnapshot.ts": 9427,
          "readInstanceAtPointer": 10,
          "collectDefaultPlaces": 4198,
          "readFieldAtSlot": 4
        },
        "exceptions": []
      },
      "w": []
    },
    "view": {
      "solves": 14,
      "lifetimes": 84,
      "asked": 61,
      "departedBy": {
        "no-hold": 0,
        "a": 4,
        "b": 1,
        "c": 0
      },
      "differences": [],
      "kept": {
        "same": 0,
        "equal": 23,
        "differ": []
      },
      "lemma": {
        "checked": 2,
        "exceptions": []
      },
      "unreached": {
        "checked": 23,
        "noTree": 0,
        "exceptions": []
      },
      "lookups": {
        "walk": 3,
        "after": {
          "anonymous in readViewSnapshot.ts": 87,
          "readInstanceAtPointer": 3
        },
        "exceptions": []
      },
      "w": []
    },
    "otherFamily": {
      "solves": 26,
      "lifetimes": 118,
      "asked": 106,
      "departedBy": {
        "no-hold": 0,
        "a": 11,
        "b": 2,
        "c": 0
      },
      "differences": [],
      "kept": {
        "same": 0,
        "equal": 12,
        "differ": []
      },
      "lemma": {
        "checked": 0,
        "exceptions": []
      },
      "unreached": {
        "checked": 12,
        "noTree": 0,
        "exceptions": []
      },
      "lookups": {
        "walk": 19,
        "after": {
          "anonymous in readViewSnapshot.ts": 133,
          "readInstanceAtPointer": 20,
          "collectDefaultPlaces": 12,
          "readFieldAtSlot": 3
        },
        "exceptions": []
      },
      "w": []
    },
    "finding": {
      "solves": 9,
      "lifetimes": 35,
      "asked": 33,
      "departedBy": {
        "no-hold": 0,
        "a": 2,
        "b": 2,
        "c": 0
      },
      "differences": [],
      "kept": {
        "same": 0,
        "equal": 2,
        "differ": []
      },
      "lemma": {
        "checked": 0,
        "exceptions": []
      },
      "unreached": {
        "checked": 2,
        "noTree": 0,
        "exceptions": []
      },
      "lookups": {
        "walk": 8,
        "after": {
          "anonymous in readViewSnapshot.ts": 41,
          "readInstanceAtPointer": 8
        },
        "exceptions": []
      },
      "w": []
    },
    "prover": {
      "solves": 36,
      "lifetimes": 182,
      "asked": 152,
      "departedBy": {
        "no-hold": 0,
        "a": 12,
        "b": 2,
        "c": 1
      },
      "differences": [],
      "kept": {
        "same": 0,
        "equal": 30,
        "differ": []
      },
      "lemma": {
        "checked": 2,
        "exceptions": []
      },
      "unreached": {
        "checked": 30,
        "noTree": 0,
        "exceptions": []
      },
      "lookups": {
        "walk": 38,
        "after": {
          "anonymous in readViewSnapshot.ts": 222,
          "readInstanceAtPointer": 38
        },
        "exceptions": []
      },
      "w": []
    },
    "failure": {
      "solves": 10,
      "lifetimes": 47,
      "asked": 37,
      "departedBy": {
        "no-hold": 0,
        "a": 2,
        "b": 0,
        "c": 0
      },
      "differences": [],
      "kept": {
        "same": 0,
        "equal": 10,
        "differ": []
      },
      "lemma": {
        "checked": 1,
        "exceptions": []
      },
      "unreached": {
        "checked": 10,
        "noTree": 0,
        "exceptions": []
      },
      "lookups": {
        "walk": 1,
        "after": {
          "anonymous in readViewSnapshot.ts": 48,
          "readInstanceAtPointer": 1
        },
        "exceptions": []
      },
      "w": []
    },
    "notLive": {
      "solves": 14,
      "lifetimes": 46,
      "asked": 38,
      "departedBy": {
        "no-hold": 0,
        "a": 1,
        "b": 0,
        "c": 0
      },
      "differences": [],
      "kept": {
        "same": 0,
        "equal": 8,
        "differ": []
      },
      "lemma": {
        "checked": 0,
        "exceptions": []
      },
      "unreached": {
        "checked": 8,
        "noTree": 0,
        "exceptions": []
      },
      "lookups": {
        "walk": 22,
        "after": {
          "collectDefaultPlaces": 12,
          "anonymous in readViewSnapshot.ts": 71,
          "readInstanceAtPointer": 21
        },
        "exceptions": []
      },
      "w": []
    },
    "ruleReading": {
      "solves": 29,
      "lifetimes": 167,
      "asked": 114,
      "departedBy": {
        "no-hold": 0,
        "a": 2,
        "b": 0,
        "c": 2
      },
      "differences": [],
      "kept": {
        "same": 0,
        "equal": 53,
        "differ": []
      },
      "lemma": {
        "checked": 0,
        "exceptions": []
      },
      "unreached": {
        "checked": 50,
        "noTree": 1,
        "exceptions": []
      },
      "lookups": {
        "walk": 23,
        "after": {
          "readInstanceAtPointer": 21,
          "anonymous in readViewSnapshot.ts": 195,
          "collectDefaultPlaces": 21
        },
        "exceptions": []
      },
      "w": []
    },
    "presence": {
      "solves": 22,
      "lifetimes": 366,
      "asked": 344,
      "departedBy": {
        "no-hold": 0,
        "a": 5,
        "b": 4,
        "c": 14
      },
      "differences": [],
      "kept": {
        "same": 0,
        "equal": 22,
        "differ": []
      },
      "lemma": {
        "checked": 0,
        "exceptions": []
      },
      "unreached": {
        "checked": 22,
        "noTree": 0,
        "exceptions": []
      },
      "lookups": {
        "walk": 28,
        "after": {
          "anonymous in readViewSnapshot.ts": 394,
          "readInstanceAtPointer": 23
        },
        "exceptions": []
      },
      "w": []
    }
  },
  "scale": {
    "leaf-write": {
      "64": {
        "totals": {
          "solves": 1,
          "lifetimes": 79,
          "asked": 14,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 65,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 65,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m",
          "closeAsked": "14",
          "closeProbes": "11",
          "topGroups": "1",
          "childrenRead": "78",
          "reached": "14"
        }
      },
      "256": {
        "totals": {
          "solves": 1,
          "lifetimes": 271,
          "asked": 14,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 257,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 257,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m",
          "closeAsked": "14",
          "closeProbes": "11",
          "topGroups": "1",
          "childrenRead": "270",
          "reached": "14"
        }
      },
      "1024": {
        "totals": {
          "solves": 1,
          "lifetimes": 1039,
          "asked": 14,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 1025,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 1025,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m",
          "closeAsked": "14",
          "closeProbes": "11",
          "topGroups": "1",
          "childrenRead": "1038",
          "reached": "14"
        }
      }
    },
    "loop-discovery": {
      "64": {
        "totals": {
          "solves": 1,
          "lifetimes": 69,
          "asked": 5,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 64,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 64,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 1,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m",
          "closeAsked": "5",
          "closeProbes": "0",
          "topGroups": "0",
          "childrenRead": "68",
          "reached": "6"
        }
      },
      "256": {
        "totals": {
          "solves": 1,
          "lifetimes": 261,
          "asked": 5,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 256,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 256,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 1,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m",
          "closeAsked": "5",
          "closeProbes": "0",
          "topGroups": "0",
          "childrenRead": "260",
          "reached": "6"
        }
      },
      "1024": {
        "totals": {
          "solves": 1,
          "lifetimes": 1029,
          "asked": 5,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 1024,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 1024,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 1,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m",
          "closeAsked": "5",
          "closeProbes": "0",
          "topGroups": "0",
          "childrenRead": "1028",
          "reached": "6"
        }
      }
    },
    "object-write": {
      "64": {
        "totals": {
          "solves": 3,
          "lifetimes": 201,
          "asked": 201,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 0,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 0,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2 3 4m",
          "closeAsked": "67 67 67",
          "closeProbes": "1 1 1",
          "topGroups": "1 1 1",
          "childrenRead": "66 66 66",
          "reached": "67 67 67"
        }
      },
      "256": {
        "totals": {
          "solves": 3,
          "lifetimes": 777,
          "asked": 777,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 0,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 0,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2 3 4m",
          "closeAsked": "259 259 259",
          "closeProbes": "1 1 1",
          "topGroups": "1 1 1",
          "childrenRead": "258 258 258",
          "reached": "259 259 259"
        }
      },
      "1024": {
        "totals": {
          "solves": 3,
          "lifetimes": 3081,
          "asked": 3081,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 0,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 0,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2 3 4m",
          "closeAsked": "1027 1027 1027",
          "closeProbes": "1 1 1",
          "topGroups": "1 1 1",
          "childrenRead": "1026 1026 1026",
          "reached": "1027 1027 1027"
        }
      }
    },
    "load": {
      "64": {
        "totals": {
          "solves": 0,
          "lifetimes": 0,
          "asked": 0,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 0,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 0,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "",
          "closeAsked": "",
          "closeProbes": "",
          "topGroups": "",
          "childrenRead": "",
          "reached": ""
        }
      },
      "256": {
        "totals": {
          "solves": 0,
          "lifetimes": 0,
          "asked": 0,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 0,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 0,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "",
          "closeAsked": "",
          "closeProbes": "",
          "topGroups": "",
          "childrenRead": "",
          "reached": ""
        }
      },
      "1024": {
        "totals": {
          "solves": 0,
          "lifetimes": 0,
          "asked": 0,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 0,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 0,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "",
          "closeAsked": "",
          "closeProbes": "",
          "topGroups": "",
          "childrenRead": "",
          "reached": ""
        }
      }
    },
    "load-defaults": {
      "64": {
        "totals": {
          "solves": 64,
          "lifetimes": 4160,
          "asked": 2144,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 2016,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 2016,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m 3m 4m 5m 6m 7m 8m 9m 10m 11m 12m 13m 14m 15m 16m 17m 18m 19m 20m 21m 22m 23m 24m 25m 26m 27m 28m 29m 30m 31m 32m 33m 34m 35m 36m 37m 38m 39m 40m 41m 42m 43m 44m 45m 46m 47m 48m 49m 50m 51m 52m 53m 54m 55m 56m 57m 58m 59m 60m 61m 62m 63m 64m 65m",
          "closeAsked": "65 64 63 62 61 60 59 58 57 56 55 54 53 52 51 50 49 48 47 46 45 44 43 42 41 40 39 38 37 36 35 34 33 32 31 30 29 28 27 26 25 24 23 22 21 20 19 18 17 16 15 14 13 12 11 10 9 8 7 6 5 4 3 2",
          "closeProbes": "1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0",
          "topGroups": "1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0",
          "childrenRead": "64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64",
          "reached": "65 64 63 62 61 60 59 58 57 56 55 54 53 52 51 50 49 48 47 46 45 44 43 42 41 40 39 38 37 36 35 34 33 32 31 30 29 28 27 26 25 24 23 22 21 20 19 18 17 16 15 14 13 12 11 10 9 8 7 6 5 4 3 2"
        }
      },
      "256": {
        "totals": {
          "solves": 256,
          "lifetimes": 65792,
          "asked": 33152,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 32640,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 32640,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m 3m 4m 5m 6m 7m 8m 9m 10m 11m 12m 13m 14m 15m 16m 17m 18m 19m 20m 21m 22m 23m 24m 25m 26m 27m 28m 29m 30m 31m 32m 33m 34m 35m 36m 37m 38m 39m 40m 41m 42m 43m 44m 45m 46m 47m 48m 49m 50m 51m 52m 53m 54m 55m 56m 57m 58m 59m 60m 61m 62m 63m 64m 65m 66m 67m 68m 69m 70m 71m 72m 73m 74m 75m 76m 77m 78m 79m 80m 81m 82m 83m 84m 85m 86m 87m 88m 89m 90m 91m 92m 93m 94m 95m 96m 97m 98m 99m 100m 101m 102m 103m 104m 105m 106m 107m 108m 109m 110m 111m 112m 113m 114m 115m 116m 117m 118m 119m 120m 121m 122m 123m 124m 125m 126m 127m 128m 129m 130m 131m 132m 133m 134m 135m 136m 137m 138m 139m 140m 141m 142m 143m 144m 145m 146m 147m 148m 149m 150m 151m 152m 153m 154m 155m 156m 157m 158m 159m 160m 161m 162m 163m 164m 165m 166m 167m 168m 169m 170m 171m 172m 173m 174m 175m 176m 177m 178m 179m 180m 181m 182m 183m 184m 185m 186m 187m 188m 189m 190m 191m 192m 193m 194m 195m 196m 197m 198m 199m 200m 201m 202m 203m 204m 205m 206m 207m 208m 209m 210m 211m 212m 213m 214m 215m 216m 217m 218m 219m 220m 221m 222m 223m 224m 225m 226m 227m 228m 229m 230m 231m 232m 233m 234m 235m 236m 237m 238m 239m 240m 241m 242m 243m 244m 245m 246m 247m 248m 249m 250m 251m 252m 253m 254m 255m 256m 257m",
          "closeAsked": "257 256 255 254 253 252 251 250 249 248 247 246 245 244 243 242 241 240 239 238 237 236 235 234 233 232 231 230 229 228 227 226 225 224 223 222 221 220 219 218 217 216 215 214 213 212 211 210 209 208 207 206 205 204 203 202 201 200 199 198 197 196 195 194 193 192 191 190 189 188 187 186 185 184 183 182 181 180 179 178 177 176 175 174 173 172 171 170 169 168 167 166 165 164 163 162 161 160 159 158 157 156 155 154 153 152 151 150 149 148 147 146 145 144 143 142 141 140 139 138 137 136 135 134 133 132 131 130 129 128 127 126 125 124 123 122 121 120 119 118 117 116 115 114 113 112 111 110 109 108 107 106 105 104 103 102 101 100 99 98 97 96 95 94 93 92 91 90 89 88 87 86 85 84 83 82 81 80 79 78 77 76 75 74 73 72 71 70 69 68 67 66 65 64 63 62 61 60 59 58 57 56 55 54 53 52 51 50 49 48 47 46 45 44 43 42 41 40 39 38 37 36 35 34 33 32 31 30 29 28 27 26 25 24 23 22 21 20 19 18 17 16 15 14 13 12 11 10 9 8 7 6 5 4 3 2",
          "closeProbes": "1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0",
          "topGroups": "1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0",
          "childrenRead": "256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256",
          "reached": "257 256 255 254 253 252 251 250 249 248 247 246 245 244 243 242 241 240 239 238 237 236 235 234 233 232 231 230 229 228 227 226 225 224 223 222 221 220 219 218 217 216 215 214 213 212 211 210 209 208 207 206 205 204 203 202 201 200 199 198 197 196 195 194 193 192 191 190 189 188 187 186 185 184 183 182 181 180 179 178 177 176 175 174 173 172 171 170 169 168 167 166 165 164 163 162 161 160 159 158 157 156 155 154 153 152 151 150 149 148 147 146 145 144 143 142 141 140 139 138 137 136 135 134 133 132 131 130 129 128 127 126 125 124 123 122 121 120 119 118 117 116 115 114 113 112 111 110 109 108 107 106 105 104 103 102 101 100 99 98 97 96 95 94 93 92 91 90 89 88 87 86 85 84 83 82 81 80 79 78 77 76 75 74 73 72 71 70 69 68 67 66 65 64 63 62 61 60 59 58 57 56 55 54 53 52 51 50 49 48 47 46 45 44 43 42 41 40 39 38 37 36 35 34 33 32 31 30 29 28 27 26 25 24 23 22 21 20 19 18 17 16 15 14 13 12 11 10 9 8 7 6 5 4 3 2"
        }
      },
      "1024": {
        "totals": {
          "solves": 1024,
          "lifetimes": 1049600,
          "asked": 525824,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 523776,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 523776,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m 3m 4m 5m 6m 7m 8m 9m 10m 11m 12m 13m 14m 15m 16m 17m 18m 19m 20m 21m 22m 23m 24m 25m 26m 27m 28m 29m 30m 31m 32m 33m 34m 35m 36m 37m 38m 39m 40m 41m 42m 43m 44m 45m 46m 47m 48m 49m 50m 51m 52m 53m 54m 55m 56m 57m 58m 59m 60m 61m 62m 63m 64m 65m 66m 67m 68m 69m 70m 71m 72m 73m 74m 75m 76m 77m 78m 79m 80m 81m 82m 83m 84m 85m 86m 87m 88m 89m 90m 91m 92m 93m 94m 95m 96m 97m 98m 99m 100m 101m 102m 103m 104m 105m 106m 107m 108m 109m 110m 111m 112m 113m 114m 115m 116m 117m 118m 119m 120m 121m 122m 123m 124m 125m 126m 127m 128m 129m 130m 131m 132m 133m 134m 135m 136m 137m 138m 139m 140m 141m 142m 143m 144m 145m 146m 147m 148m 149m 150m 151m 152m 153m 154m 155m 156m 157m 158m 159m 160m 161m 162m 163m 164m 165m 166m 167m 168m 169m 170m 171m 172m 173m 174m 175m 176m 177m 178m 179m 180m 181m 182m 183m 184m 185m 186m 187m 188m 189m 190m 191m 192m 193m 194m 195m 196m 197m 198m 199m 200m 201m 202m 203m 204m 205m 206m 207m 208m 209m 210m 211m 212m 213m 214m 215m 216m 217m 218m 219m 220m 221m 222m 223m 224m 225m 226m 227m 228m 229m 230m 231m 232m 233m 234m 235m 236m 237m 238m 239m 240m 241m 242m 243m 244m 245m 246m 247m 248m 249m 250m 251m 252m 253m 254m 255m 256m 257m 258m 259m 260m 261m 262m 263m 264m 265m 266m 267m 268m 269m 270m 271m 272m 273m 274m 275m 276m 277m 278m 279m 280m 281m 282m 283m 284m 285m 286m 287m 288m 289m 290m 291m 292m 293m 294m 295m 296m 297m 298m 299m 300m 301m 302m 303m 304m 305m 306m 307m 308m 309m 310m 311m 312m 313m 314m 315m 316m 317m 318m 319m 320m 321m 322m 323m 324m 325m 326m 327m 328m 329m 330m 331m 332m 333m 334m 335m 336m 337m 338m 339m 340m 341m 342m 343m 344m 345m 346m 347m 348m 349m 350m 351m 352m 353m 354m 355m 356m 357m 358m 359m 360m 361m 362m 363m 364m 365m 366m 367m 368m 369m 370m 371m 372m 373m 374m 375m 376m 377m 378m 379m 380m 381m 382m 383m 384m 385m 386m 387m 388m 389m 390m 391m 392m 393m 394m 395m 396m 397m 398m 399m 400m 401m 402m 403m 404m 405m 406m 407m 408m 409m 410m 411m 412m 413m 414m 415m 416m 417m 418m 419m 420m 421m 422m 423m 424m 425m 426m 427m 428m 429m 430m 431m 432m 433m 434m 435m 436m 437m 438m 439m 440m 441m 442m 443m 444m 445m 446m 447m 448m 449m 450m 451m 452m 453m 454m 455m 456m 457m 458m 459m 460m 461m 462m 463m 464m 465m 466m 467m 468m 469m 470m 471m 472m 473m 474m 475m 476m 477m 478m 479m 480m 481m 482m 483m 484m 485m 486m 487m 488m 489m 490m 491m 492m 493m 494m 495m 496m 497m 498m 499m 500m 501m 502m 503m 504m 505m 506m 507m 508m 509m 510m 511m 512m 513m 514m 515m 516m 517m 518m 519m 520m 521m 522m 523m 524m 525m 526m 527m 528m 529m 530m 531m 532m 533m 534m 535m 536m 537m 538m 539m 540m 541m 542m 543m 544m 545m 546m 547m 548m 549m 550m 551m 552m 553m 554m 555m 556m 557m 558m 559m 560m 561m 562m 563m 564m 565m 566m 567m 568m 569m 570m 571m 572m 573m 574m 575m 576m 577m 578m 579m 580m 581m 582m 583m 584m 585m 586m 587m 588m 589m 590m 591m 592m 593m 594m 595m 596m 597m 598m 599m 600m 601m 602m 603m 604m 605m 606m 607m 608m 609m 610m 611m 612m 613m 614m 615m 616m 617m 618m 619m 620m 621m 622m 623m 624m 625m 626m 627m 628m 629m 630m 631m 632m 633m 634m 635m 636m 637m 638m 639m 640m 641m 642m 643m 644m 645m 646m 647m 648m 649m 650m 651m 652m 653m 654m 655m 656m 657m 658m 659m 660m 661m 662m 663m 664m 665m 666m 667m 668m 669m 670m 671m 672m 673m 674m 675m 676m 677m 678m 679m 680m 681m 682m 683m 684m 685m 686m 687m 688m 689m 690m 691m 692m 693m 694m 695m 696m 697m 698m 699m 700m 701m 702m 703m 704m 705m 706m 707m 708m 709m 710m 711m 712m 713m 714m 715m 716m 717m 718m 719m 720m 721m 722m 723m 724m 725m 726m 727m 728m 729m 730m 731m 732m 733m 734m 735m 736m 737m 738m 739m 740m 741m 742m 743m 744m 745m 746m 747m 748m 749m 750m 751m 752m 753m 754m 755m 756m 757m 758m 759m 760m 761m 762m 763m 764m 765m 766m 767m 768m 769m 770m 771m 772m 773m 774m 775m 776m 777m 778m 779m 780m 781m 782m 783m 784m 785m 786m 787m 788m 789m 790m 791m 792m 793m 794m 795m 796m 797m 798m 799m 800m 801m 802m 803m 804m 805m 806m 807m 808m 809m 810m 811m 812m 813m 814m 815m 816m 817m 818m 819m 820m 821m 822m 823m 824m 825m 826m 827m 828m 829m 830m 831m 832m 833m 834m 835m 836m 837m 838m 839m 840m 841m 842m 843m 844m 845m 846m 847m 848m 849m 850m 851m 852m 853m 854m 855m 856m 857m 858m 859m 860m 861m 862m 863m 864m 865m 866m 867m 868m 869m 870m 871m 872m 873m 874m 875m 876m 877m 878m 879m 880m 881m 882m 883m 884m 885m 886m 887m 888m 889m 890m 891m 892m 893m 894m 895m 896m 897m 898m 899m 900m 901m 902m 903m 904m 905m 906m 907m 908m 909m 910m 911m 912m 913m 914m 915m 916m 917m 918m 919m 920m 921m 922m 923m 924m 925m 926m 927m 928m 929m 930m 931m 932m 933m 934m 935m 936m 937m 938m 939m 940m 941m 942m 943m 944m 945m 946m 947m 948m 949m 950m 951m 952m 953m 954m 955m 956m 957m 958m 959m 960m 961m 962m 963m 964m 965m 966m 967m 968m 969m 970m 971m 972m 973m 974m 975m 976m 977m 978m 979m 980m 981m 982m 983m 984m 985m 986m 987m 988m 989m 990m 991m 992m 993m 994m 995m 996m 997m 998m 999m 1000m 1001m 1002m 1003m 1004m 1005m 1006m 1007m 1008m 1009m 1010m 1011m 1012m 1013m 1014m 1015m 1016m 1017m 1018m 1019m 1020m 1021m 1022m 1023m 1024m 1025m",
          "closeAsked": "1025 1024 1023 1022 1021 1020 1019 1018 1017 1016 1015 1014 1013 1012 1011 1010 1009 1008 1007 1006 1005 1004 1003 1002 1001 1000 999 998 997 996 995 994 993 992 991 990 989 988 987 986 985 984 983 982 981 980 979 978 977 976 975 974 973 972 971 970 969 968 967 966 965 964 963 962 961 960 959 958 957 956 955 954 953 952 951 950 949 948 947 946 945 944 943 942 941 940 939 938 937 936 935 934 933 932 931 930 929 928 927 926 925 924 923 922 921 920 919 918 917 916 915 914 913 912 911 910 909 908 907 906 905 904 903 902 901 900 899 898 897 896 895 894 893 892 891 890 889 888 887 886 885 884 883 882 881 880 879 878 877 876 875 874 873 872 871 870 869 868 867 866 865 864 863 862 861 860 859 858 857 856 855 854 853 852 851 850 849 848 847 846 845 844 843 842 841 840 839 838 837 836 835 834 833 832 831 830 829 828 827 826 825 824 823 822 821 820 819 818 817 816 815 814 813 812 811 810 809 808 807 806 805 804 803 802 801 800 799 798 797 796 795 794 793 792 791 790 789 788 787 786 785 784 783 782 781 780 779 778 777 776 775 774 773 772 771 770 769 768 767 766 765 764 763 762 761 760 759 758 757 756 755 754 753 752 751 750 749 748 747 746 745 744 743 742 741 740 739 738 737 736 735 734 733 732 731 730 729 728 727 726 725 724 723 722 721 720 719 718 717 716 715 714 713 712 711 710 709 708 707 706 705 704 703 702 701 700 699 698 697 696 695 694 693 692 691 690 689 688 687 686 685 684 683 682 681 680 679 678 677 676 675 674 673 672 671 670 669 668 667 666 665 664 663 662 661 660 659 658 657 656 655 654 653 652 651 650 649 648 647 646 645 644 643 642 641 640 639 638 637 636 635 634 633 632 631 630 629 628 627 626 625 624 623 622 621 620 619 618 617 616 615 614 613 612 611 610 609 608 607 606 605 604 603 602 601 600 599 598 597 596 595 594 593 592 591 590 589 588 587 586 585 584 583 582 581 580 579 578 577 576 575 574 573 572 571 570 569 568 567 566 565 564 563 562 561 560 559 558 557 556 555 554 553 552 551 550 549 548 547 546 545 544 543 542 541 540 539 538 537 536 535 534 533 532 531 530 529 528 527 526 525 524 523 522 521 520 519 518 517 516 515 514 513 512 511 510 509 508 507 506 505 504 503 502 501 500 499 498 497 496 495 494 493 492 491 490 489 488 487 486 485 484 483 482 481 480 479 478 477 476 475 474 473 472 471 470 469 468 467 466 465 464 463 462 461 460 459 458 457 456 455 454 453 452 451 450 449 448 447 446 445 444 443 442 441 440 439 438 437 436 435 434 433 432 431 430 429 428 427 426 425 424 423 422 421 420 419 418 417 416 415 414 413 412 411 410 409 408 407 406 405 404 403 402 401 400 399 398 397 396 395 394 393 392 391 390 389 388 387 386 385 384 383 382 381 380 379 378 377 376 375 374 373 372 371 370 369 368 367 366 365 364 363 362 361 360 359 358 357 356 355 354 353 352 351 350 349 348 347 346 345 344 343 342 341 340 339 338 337 336 335 334 333 332 331 330 329 328 327 326 325 324 323 322 321 320 319 318 317 316 315 314 313 312 311 310 309 308 307 306 305 304 303 302 301 300 299 298 297 296 295 294 293 292 291 290 289 288 287 286 285 284 283 282 281 280 279 278 277 276 275 274 273 272 271 270 269 268 267 266 265 264 263 262 261 260 259 258 257 256 255 254 253 252 251 250 249 248 247 246 245 244 243 242 241 240 239 238 237 236 235 234 233 232 231 230 229 228 227 226 225 224 223 222 221 220 219 218 217 216 215 214 213 212 211 210 209 208 207 206 205 204 203 202 201 200 199 198 197 196 195 194 193 192 191 190 189 188 187 186 185 184 183 182 181 180 179 178 177 176 175 174 173 172 171 170 169 168 167 166 165 164 163 162 161 160 159 158 157 156 155 154 153 152 151 150 149 148 147 146 145 144 143 142 141 140 139 138 137 136 135 134 133 132 131 130 129 128 127 126 125 124 123 122 121 120 119 118 117 116 115 114 113 112 111 110 109 108 107 106 105 104 103 102 101 100 99 98 97 96 95 94 93 92 91 90 89 88 87 86 85 84 83 82 81 80 79 78 77 76 75 74 73 72 71 70 69 68 67 66 65 64 63 62 61 60 59 58 57 56 55 54 53 52 51 50 49 48 47 46 45 44 43 42 41 40 39 38 37 36 35 34 33 32 31 30 29 28 27 26 25 24 23 22 21 20 19 18 17 16 15 14 13 12 11 10 9 8 7 6 5 4 3 2",
          "closeProbes": "1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0",
          "topGroups": "1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0",
          "childrenRead": "1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024",
          "reached": "1025 1024 1023 1022 1021 1020 1019 1018 1017 1016 1015 1014 1013 1012 1011 1010 1009 1008 1007 1006 1005 1004 1003 1002 1001 1000 999 998 997 996 995 994 993 992 991 990 989 988 987 986 985 984 983 982 981 980 979 978 977 976 975 974 973 972 971 970 969 968 967 966 965 964 963 962 961 960 959 958 957 956 955 954 953 952 951 950 949 948 947 946 945 944 943 942 941 940 939 938 937 936 935 934 933 932 931 930 929 928 927 926 925 924 923 922 921 920 919 918 917 916 915 914 913 912 911 910 909 908 907 906 905 904 903 902 901 900 899 898 897 896 895 894 893 892 891 890 889 888 887 886 885 884 883 882 881 880 879 878 877 876 875 874 873 872 871 870 869 868 867 866 865 864 863 862 861 860 859 858 857 856 855 854 853 852 851 850 849 848 847 846 845 844 843 842 841 840 839 838 837 836 835 834 833 832 831 830 829 828 827 826 825 824 823 822 821 820 819 818 817 816 815 814 813 812 811 810 809 808 807 806 805 804 803 802 801 800 799 798 797 796 795 794 793 792 791 790 789 788 787 786 785 784 783 782 781 780 779 778 777 776 775 774 773 772 771 770 769 768 767 766 765 764 763 762 761 760 759 758 757 756 755 754 753 752 751 750 749 748 747 746 745 744 743 742 741 740 739 738 737 736 735 734 733 732 731 730 729 728 727 726 725 724 723 722 721 720 719 718 717 716 715 714 713 712 711 710 709 708 707 706 705 704 703 702 701 700 699 698 697 696 695 694 693 692 691 690 689 688 687 686 685 684 683 682 681 680 679 678 677 676 675 674 673 672 671 670 669 668 667 666 665 664 663 662 661 660 659 658 657 656 655 654 653 652 651 650 649 648 647 646 645 644 643 642 641 640 639 638 637 636 635 634 633 632 631 630 629 628 627 626 625 624 623 622 621 620 619 618 617 616 615 614 613 612 611 610 609 608 607 606 605 604 603 602 601 600 599 598 597 596 595 594 593 592 591 590 589 588 587 586 585 584 583 582 581 580 579 578 577 576 575 574 573 572 571 570 569 568 567 566 565 564 563 562 561 560 559 558 557 556 555 554 553 552 551 550 549 548 547 546 545 544 543 542 541 540 539 538 537 536 535 534 533 532 531 530 529 528 527 526 525 524 523 522 521 520 519 518 517 516 515 514 513 512 511 510 509 508 507 506 505 504 503 502 501 500 499 498 497 496 495 494 493 492 491 490 489 488 487 486 485 484 483 482 481 480 479 478 477 476 475 474 473 472 471 470 469 468 467 466 465 464 463 462 461 460 459 458 457 456 455 454 453 452 451 450 449 448 447 446 445 444 443 442 441 440 439 438 437 436 435 434 433 432 431 430 429 428 427 426 425 424 423 422 421 420 419 418 417 416 415 414 413 412 411 410 409 408 407 406 405 404 403 402 401 400 399 398 397 396 395 394 393 392 391 390 389 388 387 386 385 384 383 382 381 380 379 378 377 376 375 374 373 372 371 370 369 368 367 366 365 364 363 362 361 360 359 358 357 356 355 354 353 352 351 350 349 348 347 346 345 344 343 342 341 340 339 338 337 336 335 334 333 332 331 330 329 328 327 326 325 324 323 322 321 320 319 318 317 316 315 314 313 312 311 310 309 308 307 306 305 304 303 302 301 300 299 298 297 296 295 294 293 292 291 290 289 288 287 286 285 284 283 282 281 280 279 278 277 276 275 274 273 272 271 270 269 268 267 266 265 264 263 262 261 260 259 258 257 256 255 254 253 252 251 250 249 248 247 246 245 244 243 242 241 240 239 238 237 236 235 234 233 232 231 230 229 228 227 226 225 224 223 222 221 220 219 218 217 216 215 214 213 212 211 210 209 208 207 206 205 204 203 202 201 200 199 198 197 196 195 194 193 192 191 190 189 188 187 186 185 184 183 182 181 180 179 178 177 176 175 174 173 172 171 170 169 168 167 166 165 164 163 162 161 160 159 158 157 156 155 154 153 152 151 150 149 148 147 146 145 144 143 142 141 140 139 138 137 136 135 134 133 132 131 130 129 128 127 126 125 124 123 122 121 120 119 118 117 116 115 114 113 112 111 110 109 108 107 106 105 104 103 102 101 100 99 98 97 96 95 94 93 92 91 90 89 88 87 86 85 84 83 82 81 80 79 78 77 76 75 74 73 72 71 70 69 68 67 66 65 64 63 62 61 60 59 58 57 56 55 54 53 52 51 50 49 48 47 46 45 44 43 42 41 40 39 38 37 36 35 34 33 32 31 30 29 28 27 26 25 24 23 22 21 20 19 18 17 16 15 14 13 12 11 10 9 8 7 6 5 4 3 2"
        }
      }
    },
    "array-front-insert": {
      "64": {
        "totals": {
          "solves": 1,
          "lifetimes": 82,
          "asked": 18,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 64,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 64,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 1,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m",
          "closeAsked": "18",
          "closeProbes": "1",
          "topGroups": "1",
          "childrenRead": "82",
          "reached": "19"
        }
      },
      "256": {
        "totals": {
          "solves": 1,
          "lifetimes": 274,
          "asked": 18,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 256,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 256,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 1,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m",
          "closeAsked": "18",
          "closeProbes": "1",
          "topGroups": "1",
          "childrenRead": "274",
          "reached": "19"
        }
      },
      "1024": {
        "totals": {
          "solves": 1,
          "lifetimes": 1042,
          "asked": 18,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 1024,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 1024,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 1,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m",
          "closeAsked": "18",
          "closeProbes": "1",
          "topGroups": "1",
          "childrenRead": "1042",
          "reached": "19"
        }
      }
    },
    "context-change": {
      "64": {
        "totals": {
          "solves": 1,
          "lifetimes": 66,
          "asked": 2,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 64,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 64,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m",
          "closeAsked": "2",
          "closeProbes": "0",
          "topGroups": "0",
          "childrenRead": "65",
          "reached": "2"
        }
      },
      "256": {
        "totals": {
          "solves": 1,
          "lifetimes": 258,
          "asked": 2,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 256,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 256,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m",
          "closeAsked": "2",
          "closeProbes": "0",
          "topGroups": "0",
          "childrenRead": "257",
          "reached": "2"
        }
      },
      "1024": {
        "totals": {
          "solves": 1,
          "lifetimes": 1026,
          "asked": 2,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 1024,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 1024,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m",
          "closeAsked": "2",
          "closeProbes": "0",
          "topGroups": "0",
          "childrenRead": "1025",
          "reached": "2"
        }
      }
    },
    "subtree-reset": {
      "64": {
        "totals": {
          "solves": 2,
          "lifetimes": 147,
          "asked": 19,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 128,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 64,
            "noTree": 1,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2 3m",
          "closeAsked": "18 1",
          "closeProbes": "1 0",
          "topGroups": "1 0",
          "childrenRead": "81 65",
          "reached": "18 18"
        }
      },
      "256": {
        "totals": {
          "solves": 2,
          "lifetimes": 531,
          "asked": 19,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 512,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 256,
            "noTree": 1,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2 3m",
          "closeAsked": "18 1",
          "closeProbes": "1 0",
          "topGroups": "1 0",
          "childrenRead": "273 257",
          "reached": "18 18"
        }
      },
      "1024": {
        "totals": {
          "solves": 2,
          "lifetimes": 2067,
          "asked": 19,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 2048,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 1024,
            "noTree": 1,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2 3m",
          "closeAsked": "18 1",
          "closeProbes": "1 0",
          "topGroups": "1 0",
          "childrenRead": "1041 1025",
          "reached": "18 18"
        }
      }
    },
    "batch-write": {
      "64": {
        "totals": {
          "solves": 64,
          "lifetimes": 4160,
          "asked": 128,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 4032,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 4032,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m 3m 4m 5m 6m 7m 8m 9m 10m 11m 12m 13m 14m 15m 16m 17m 18m 19m 20m 21m 22m 23m 24m 25m 26m 27m 28m 29m 30m 31m 32m 33m 34m 35m 36m 37m 38m 39m 40m 41m 42m 43m 44m 45m 46m 47m 48m 49m 50m 51m 52m 53m 54m 55m 56m 57m 58m 59m 60m 61m 62m 63m 64m 65m",
          "closeAsked": "2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2",
          "closeProbes": "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0",
          "topGroups": "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0",
          "childrenRead": "64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64 64",
          "reached": "2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2"
        }
      },
      "256": {
        "totals": {
          "solves": 256,
          "lifetimes": 65792,
          "asked": 512,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 65280,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 65280,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m 3m 4m 5m 6m 7m 8m 9m 10m 11m 12m 13m 14m 15m 16m 17m 18m 19m 20m 21m 22m 23m 24m 25m 26m 27m 28m 29m 30m 31m 32m 33m 34m 35m 36m 37m 38m 39m 40m 41m 42m 43m 44m 45m 46m 47m 48m 49m 50m 51m 52m 53m 54m 55m 56m 57m 58m 59m 60m 61m 62m 63m 64m 65m 66m 67m 68m 69m 70m 71m 72m 73m 74m 75m 76m 77m 78m 79m 80m 81m 82m 83m 84m 85m 86m 87m 88m 89m 90m 91m 92m 93m 94m 95m 96m 97m 98m 99m 100m 101m 102m 103m 104m 105m 106m 107m 108m 109m 110m 111m 112m 113m 114m 115m 116m 117m 118m 119m 120m 121m 122m 123m 124m 125m 126m 127m 128m 129m 130m 131m 132m 133m 134m 135m 136m 137m 138m 139m 140m 141m 142m 143m 144m 145m 146m 147m 148m 149m 150m 151m 152m 153m 154m 155m 156m 157m 158m 159m 160m 161m 162m 163m 164m 165m 166m 167m 168m 169m 170m 171m 172m 173m 174m 175m 176m 177m 178m 179m 180m 181m 182m 183m 184m 185m 186m 187m 188m 189m 190m 191m 192m 193m 194m 195m 196m 197m 198m 199m 200m 201m 202m 203m 204m 205m 206m 207m 208m 209m 210m 211m 212m 213m 214m 215m 216m 217m 218m 219m 220m 221m 222m 223m 224m 225m 226m 227m 228m 229m 230m 231m 232m 233m 234m 235m 236m 237m 238m 239m 240m 241m 242m 243m 244m 245m 246m 247m 248m 249m 250m 251m 252m 253m 254m 255m 256m 257m",
          "closeAsked": "2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2",
          "closeProbes": "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0",
          "topGroups": "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0",
          "childrenRead": "256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256 256",
          "reached": "2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2"
        }
      },
      "1024": {
        "totals": {
          "solves": 1024,
          "lifetimes": 1049600,
          "asked": 2048,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 1047552,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 1047552,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m 3m 4m 5m 6m 7m 8m 9m 10m 11m 12m 13m 14m 15m 16m 17m 18m 19m 20m 21m 22m 23m 24m 25m 26m 27m 28m 29m 30m 31m 32m 33m 34m 35m 36m 37m 38m 39m 40m 41m 42m 43m 44m 45m 46m 47m 48m 49m 50m 51m 52m 53m 54m 55m 56m 57m 58m 59m 60m 61m 62m 63m 64m 65m 66m 67m 68m 69m 70m 71m 72m 73m 74m 75m 76m 77m 78m 79m 80m 81m 82m 83m 84m 85m 86m 87m 88m 89m 90m 91m 92m 93m 94m 95m 96m 97m 98m 99m 100m 101m 102m 103m 104m 105m 106m 107m 108m 109m 110m 111m 112m 113m 114m 115m 116m 117m 118m 119m 120m 121m 122m 123m 124m 125m 126m 127m 128m 129m 130m 131m 132m 133m 134m 135m 136m 137m 138m 139m 140m 141m 142m 143m 144m 145m 146m 147m 148m 149m 150m 151m 152m 153m 154m 155m 156m 157m 158m 159m 160m 161m 162m 163m 164m 165m 166m 167m 168m 169m 170m 171m 172m 173m 174m 175m 176m 177m 178m 179m 180m 181m 182m 183m 184m 185m 186m 187m 188m 189m 190m 191m 192m 193m 194m 195m 196m 197m 198m 199m 200m 201m 202m 203m 204m 205m 206m 207m 208m 209m 210m 211m 212m 213m 214m 215m 216m 217m 218m 219m 220m 221m 222m 223m 224m 225m 226m 227m 228m 229m 230m 231m 232m 233m 234m 235m 236m 237m 238m 239m 240m 241m 242m 243m 244m 245m 246m 247m 248m 249m 250m 251m 252m 253m 254m 255m 256m 257m 258m 259m 260m 261m 262m 263m 264m 265m 266m 267m 268m 269m 270m 271m 272m 273m 274m 275m 276m 277m 278m 279m 280m 281m 282m 283m 284m 285m 286m 287m 288m 289m 290m 291m 292m 293m 294m 295m 296m 297m 298m 299m 300m 301m 302m 303m 304m 305m 306m 307m 308m 309m 310m 311m 312m 313m 314m 315m 316m 317m 318m 319m 320m 321m 322m 323m 324m 325m 326m 327m 328m 329m 330m 331m 332m 333m 334m 335m 336m 337m 338m 339m 340m 341m 342m 343m 344m 345m 346m 347m 348m 349m 350m 351m 352m 353m 354m 355m 356m 357m 358m 359m 360m 361m 362m 363m 364m 365m 366m 367m 368m 369m 370m 371m 372m 373m 374m 375m 376m 377m 378m 379m 380m 381m 382m 383m 384m 385m 386m 387m 388m 389m 390m 391m 392m 393m 394m 395m 396m 397m 398m 399m 400m 401m 402m 403m 404m 405m 406m 407m 408m 409m 410m 411m 412m 413m 414m 415m 416m 417m 418m 419m 420m 421m 422m 423m 424m 425m 426m 427m 428m 429m 430m 431m 432m 433m 434m 435m 436m 437m 438m 439m 440m 441m 442m 443m 444m 445m 446m 447m 448m 449m 450m 451m 452m 453m 454m 455m 456m 457m 458m 459m 460m 461m 462m 463m 464m 465m 466m 467m 468m 469m 470m 471m 472m 473m 474m 475m 476m 477m 478m 479m 480m 481m 482m 483m 484m 485m 486m 487m 488m 489m 490m 491m 492m 493m 494m 495m 496m 497m 498m 499m 500m 501m 502m 503m 504m 505m 506m 507m 508m 509m 510m 511m 512m 513m 514m 515m 516m 517m 518m 519m 520m 521m 522m 523m 524m 525m 526m 527m 528m 529m 530m 531m 532m 533m 534m 535m 536m 537m 538m 539m 540m 541m 542m 543m 544m 545m 546m 547m 548m 549m 550m 551m 552m 553m 554m 555m 556m 557m 558m 559m 560m 561m 562m 563m 564m 565m 566m 567m 568m 569m 570m 571m 572m 573m 574m 575m 576m 577m 578m 579m 580m 581m 582m 583m 584m 585m 586m 587m 588m 589m 590m 591m 592m 593m 594m 595m 596m 597m 598m 599m 600m 601m 602m 603m 604m 605m 606m 607m 608m 609m 610m 611m 612m 613m 614m 615m 616m 617m 618m 619m 620m 621m 622m 623m 624m 625m 626m 627m 628m 629m 630m 631m 632m 633m 634m 635m 636m 637m 638m 639m 640m 641m 642m 643m 644m 645m 646m 647m 648m 649m 650m 651m 652m 653m 654m 655m 656m 657m 658m 659m 660m 661m 662m 663m 664m 665m 666m 667m 668m 669m 670m 671m 672m 673m 674m 675m 676m 677m 678m 679m 680m 681m 682m 683m 684m 685m 686m 687m 688m 689m 690m 691m 692m 693m 694m 695m 696m 697m 698m 699m 700m 701m 702m 703m 704m 705m 706m 707m 708m 709m 710m 711m 712m 713m 714m 715m 716m 717m 718m 719m 720m 721m 722m 723m 724m 725m 726m 727m 728m 729m 730m 731m 732m 733m 734m 735m 736m 737m 738m 739m 740m 741m 742m 743m 744m 745m 746m 747m 748m 749m 750m 751m 752m 753m 754m 755m 756m 757m 758m 759m 760m 761m 762m 763m 764m 765m 766m 767m 768m 769m 770m 771m 772m 773m 774m 775m 776m 777m 778m 779m 780m 781m 782m 783m 784m 785m 786m 787m 788m 789m 790m 791m 792m 793m 794m 795m 796m 797m 798m 799m 800m 801m 802m 803m 804m 805m 806m 807m 808m 809m 810m 811m 812m 813m 814m 815m 816m 817m 818m 819m 820m 821m 822m 823m 824m 825m 826m 827m 828m 829m 830m 831m 832m 833m 834m 835m 836m 837m 838m 839m 840m 841m 842m 843m 844m 845m 846m 847m 848m 849m 850m 851m 852m 853m 854m 855m 856m 857m 858m 859m 860m 861m 862m 863m 864m 865m 866m 867m 868m 869m 870m 871m 872m 873m 874m 875m 876m 877m 878m 879m 880m 881m 882m 883m 884m 885m 886m 887m 888m 889m 890m 891m 892m 893m 894m 895m 896m 897m 898m 899m 900m 901m 902m 903m 904m 905m 906m 907m 908m 909m 910m 911m 912m 913m 914m 915m 916m 917m 918m 919m 920m 921m 922m 923m 924m 925m 926m 927m 928m 929m 930m 931m 932m 933m 934m 935m 936m 937m 938m 939m 940m 941m 942m 943m 944m 945m 946m 947m 948m 949m 950m 951m 952m 953m 954m 955m 956m 957m 958m 959m 960m 961m 962m 963m 964m 965m 966m 967m 968m 969m 970m 971m 972m 973m 974m 975m 976m 977m 978m 979m 980m 981m 982m 983m 984m 985m 986m 987m 988m 989m 990m 991m 992m 993m 994m 995m 996m 997m 998m 999m 1000m 1001m 1002m 1003m 1004m 1005m 1006m 1007m 1008m 1009m 1010m 1011m 1012m 1013m 1014m 1015m 1016m 1017m 1018m 1019m 1020m 1021m 1022m 1023m 1024m 1025m",
          "closeAsked": "2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2",
          "closeProbes": "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0",
          "topGroups": "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0",
          "childrenRead": "1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024 1024",
          "reached": "2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2"
        }
      }
    },
    "commit": {
      "64": {
        "totals": {
          "solves": 1,
          "lifetimes": 65,
          "asked": 2,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 63,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 63,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m",
          "closeAsked": "2",
          "closeProbes": "0",
          "topGroups": "0",
          "childrenRead": "64",
          "reached": "2"
        }
      },
      "256": {
        "totals": {
          "solves": 1,
          "lifetimes": 257,
          "asked": 2,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 255,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 255,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m",
          "closeAsked": "2",
          "closeProbes": "0",
          "topGroups": "0",
          "childrenRead": "256",
          "reached": "2"
        }
      },
      "1024": {
        "totals": {
          "solves": 1,
          "lifetimes": 1025,
          "asked": 2,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 1023,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 1023,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m",
          "closeAsked": "2",
          "closeProbes": "0",
          "topGroups": "0",
          "childrenRead": "1024",
          "reached": "2"
        }
      }
    },
    "delivery": {
      "64": {
        "totals": {
          "solves": 1,
          "lifetimes": 82,
          "asked": 2,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 80,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 80,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m",
          "closeAsked": "2",
          "closeProbes": "0",
          "topGroups": "0",
          "childrenRead": "81",
          "reached": "2"
        }
      },
      "256": {
        "totals": {
          "solves": 1,
          "lifetimes": 274,
          "asked": 2,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 272,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 272,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m",
          "closeAsked": "2",
          "closeProbes": "0",
          "topGroups": "0",
          "childrenRead": "273",
          "reached": "2"
        }
      },
      "1024": {
        "totals": {
          "solves": 1,
          "lifetimes": 1042,
          "asked": 2,
          "departedBy": {
            "no-hold": 0,
            "a": 0,
            "b": 0,
            "c": 0
          },
          "differences": [],
          "kept": {
            "same": 0,
            "equal": 1040,
            "differ": []
          },
          "lemma": {
            "checked": 0,
            "exceptions": []
          },
          "unreached": {
            "checked": 1040,
            "noTree": 0,
            "exceptions": []
          },
          "lookups": {
            "walk": 0,
            "after": {},
            "exceptions": []
          },
          "w": []
        },
        "perSolve": {
          "solves": "2m",
          "closeAsked": "2",
          "closeProbes": "0",
          "topGroups": "0",
          "childrenRead": "1041",
          "reached": "2"
        }
      }
    }
  },
  "cases": {
    "s3b": [
      {
        "label": "1 insert(0, \"a\") solve 1",
        "departedBy": {
          "no-hold": 0,
          "a": 0,
          "b": 0,
          "c": 0
        },
        "departures": [],
        "differences": []
      },
      {
        "label": "2 push(\"c\") solve 1",
        "departedBy": {
          "no-hold": 0,
          "a": 0,
          "b": 0,
          "c": 0
        },
        "departures": [],
        "differences": []
      },
      {
        "label": "3 remove(0) solve 1",
        "departedBy": {
          "no-hold": 0,
          "a": 1,
          "b": 0,
          "c": 0
        },
        "departures": [
          "#3 /list/0 [a b]"
        ],
        "differences": []
      },
      {
        "label": "4 /list/0 <- \"z\" solve 1",
        "departedBy": {
          "no-hold": 0,
          "a": 0,
          "b": 0,
          "c": 0
        },
        "departures": [],
        "differences": []
      }
    ],
    "S6": [
      {
        "label": "1 /list <- [{\"v\":\"b\"},{\"v\":\"a\"}] solve 1",
        "departedBy": {
          "no-hold": 0,
          "a": 0,
          "b": 0,
          "c": 0
        },
        "departures": [],
        "differences": []
      },
      {
        "label": "2 /list remove(0) then push solve 1",
        "departedBy": {
          "no-hold": 0,
          "a": 2,
          "b": 0,
          "c": 0
        },
        "departures": [
          "#2 /list/0 [a b]",
          "#3 /list/0/v [a c]"
        ],
        "differences": []
      },
      {
        "label": "2 /list remove(0) then push solve 2",
        "departedBy": {
          "no-hold": 0,
          "a": 0,
          "b": 0,
          "c": 0
        },
        "departures": [],
        "differences": []
      }
    ],
    "s2c": [
      {
        "label": "1 /on <- true solve 1",
        "departedBy": {
          "no-hold": 0,
          "a": 0,
          "b": 1,
          "c": 0
        },
        "departures": [
          "#3 /c/k [b]"
        ],
        "differences": []
      },
      {
        "label": "2 /on <- false solve 1",
        "departedBy": {
          "no-hold": 0,
          "a": 0,
          "b": 0,
          "c": 0
        },
        "departures": [],
        "differences": []
      },
      {
        "label": "3 /c/k <- \"b\" when mounted solve 1",
        "departedBy": {
          "no-hold": 0,
          "a": 0,
          "b": 0,
          "c": 0
        },
        "departures": [],
        "differences": []
      },
      {
        "label": "4 /on <- true solve 1",
        "departedBy": {
          "no-hold": 0,
          "a": 0,
          "b": 1,
          "c": 0
        },
        "departures": [
          "#4 /c/k [b]"
        ],
        "differences": []
      },
      {
        "label": "5 /c <- {\"k\":\"c\",\"q\":1} solve 1",
        "departedBy": {
          "no-hold": 0,
          "a": 0,
          "b": 0,
          "c": 0
        },
        "departures": [],
        "differences": []
      },
      {
        "label": "6 /on <- false solve 1",
        "departedBy": {
          "no-hold": 0,
          "a": 0,
          "b": 0,
          "c": 0
        },
        "departures": [],
        "differences": []
      }
    ],
    "R1": [
      {
        "label": "1 /depth <- 3 solve 1",
        "departedBy": {
          "no-hold": 0,
          "a": 0,
          "b": 0,
          "c": 0
        },
        "departures": [],
        "differences": []
      },
      {
        "label": "2 /depth <- 1 solve 1",
        "departedBy": {
          "no-hold": 0,
          "a": 1,
          "b": 0,
          "c": 1
        },
        "departures": [
          "#7 /node/next/next [a b]",
          "#8 /node/next/next/level [c]"
        ],
        "differences": []
      },
      {
        "label": "3 /depth <- 3 solve 1",
        "departedBy": {
          "no-hold": 0,
          "a": 0,
          "b": 0,
          "c": 0
        },
        "departures": [],
        "differences": []
      },
      {
        "label": "4 /other <- 1 solve 1",
        "departedBy": {
          "no-hold": 0,
          "a": 1,
          "b": 0,
          "c": 1
        },
        "departures": [
          "#13 /node/next/next/next [a b]",
          "#14 /node/next/next/next/level [c]"
        ],
        "differences": []
      }
    ]
  },
  "lookups": {
    "6": [
      {
        "label": "1 /m <- [\"b\"] solve 1",
        "lookups": {
          "walk": 1,
          "after": {
            "readInstanceAtPointer": 1,
            "anonymous in readViewSnapshot.ts": 5
          },
          "exceptions": []
        }
      },
      {
        "label": "2 /k <- 1 solve 1",
        "lookups": {
          "walk": 1,
          "after": {
            "readInstanceAtPointer": 1,
            "anonymous in readViewSnapshot.ts": 5
          },
          "exceptions": []
        }
      },
      {
        "label": "3 /m <- {\"0\":\"c\"} solve 1",
        "lookups": {
          "walk": 1,
          "after": {
            "readInstanceAtPointer": 1,
            "anonymous in readViewSnapshot.ts": 4
          },
          "exceptions": []
        }
      },
      {
        "label": "4 /k <- 0 solve 1",
        "lookups": {
          "walk": 1,
          "after": {
            "readInstanceAtPointer": 1,
            "anonymous in readViewSnapshot.ts": 4
          },
          "exceptions": []
        }
      }
    ],
    "5c": [
      {
        "label": "1 /other <- 1 solve 1",
        "lookups": {
          "walk": 0,
          "after": {
            "anonymous in readViewSnapshot.ts": 11
          },
          "exceptions": []
        }
      },
      {
        "label": "2 /other <- 2 solve 1",
        "lookups": {
          "walk": 1,
          "after": {
            "readInstanceAtPointer": 1,
            "anonymous in readViewSnapshot.ts": 11
          },
          "exceptions": []
        }
      }
    ]
  },
  "scenes": {
    "X7": {
      "w": [],
      "solves": [
        {
          "label": "load solve 1",
          "layouts": 1,
          "reRecorded": [
            []
          ],
          "reservedNew": [
            [
              "",
              "/\"a\"",
              "/\"a\"/\"k\"",
              "/\"x\""
            ]
          ],
          "gates": [
            []
          ],
          "departedPointers": [],
          "journalDeparted": [],
          "journalDepartedSizes": "product end 0 frozen end 0"
        },
        {
          "label": "1 /a/k <- \"b\" solve 1",
          "layouts": 1,
          "reRecorded": [
            [
              "#2"
            ]
          ],
          "reservedNew": [
            []
          ],
          "gates": [
            []
          ],
          "asked": {
            "departedBy": {
              "no-hold": 0,
              "a": 0,
              "b": 0,
              "c": 0
            },
            "departures": [],
            "differences": [],
            "kept": {
              "same": 0,
              "equal": 1,
              "differ": []
            },
            "lemma": {
              "checked": 0,
              "exceptions": []
            },
            "unreached": {
              "checked": 1,
              "exceptions": []
            },
            "lookups": {
              "walk": 0,
              "after": {
                "anonymous in readViewSnapshot.ts": 4
              },
              "exceptions": []
            }
          },
          "departedPointers": [],
          "journalDeparted": [],
          "journalDepartedSizes": "product end 0 frozen end 0"
        },
        {
          "label": "2 /a resetSubtree() solve 1",
          "layouts": 1,
          "reRecorded": [
            [
              "#2",
              "#1"
            ]
          ],
          "reservedNew": [
            []
          ],
          "gates": [
            []
          ],
          "asked": {
            "departedBy": {
              "no-hold": 0,
              "a": 0,
              "b": 0,
              "c": 0
            },
            "departures": [],
            "differences": [],
            "kept": {
              "same": 0,
              "equal": 1,
              "differ": []
            },
            "lemma": {
              "checked": 0,
              "exceptions": []
            },
            "unreached": "no P tree",
            "lookups": {
              "walk": 0,
              "after": {
                "anonymous in readViewSnapshot.ts": 4
              },
              "exceptions": []
            }
          },
          "departedPointers": [],
          "journalDeparted": [],
          "journalDepartedSizes": "product end 0 frozen end 0"
        },
        {
          "label": "3 /x <- 1 solve 1",
          "layouts": 1,
          "reRecorded": [
            [
              "#3"
            ]
          ],
          "reservedNew": [
            []
          ],
          "gates": [
            []
          ],
          "asked": {
            "departedBy": {
              "no-hold": 0,
              "a": 0,
              "b": 0,
              "c": 0
            },
            "departures": [],
            "differences": [],
            "kept": {
              "same": 0,
              "equal": 1,
              "differ": []
            },
            "lemma": {
              "checked": 0,
              "exceptions": []
            },
            "unreached": {
              "checked": 1,
              "exceptions": []
            },
            "lookups": {
              "walk": 0,
              "after": {
                "anonymous in readViewSnapshot.ts": 4
              },
              "exceptions": []
            }
          },
          "departedPointers": [],
          "journalDeparted": [],
          "journalDepartedSizes": "product end 0 frozen end 0"
        }
      ]
    },
    "X8": {
      "w": [],
      "solves": [
        {
          "label": "load solve 1",
          "layouts": 1,
          "reRecorded": [
            []
          ],
          "reservedNew": [
            [
              "",
              "/\"u\"",
              "/\"u\"/0",
              "/\"u\"/1",
              "/\"x\""
            ]
          ],
          "gates": [
            []
          ],
          "departedPointers": [],
          "journalDeparted": [],
          "journalDepartedSizes": "product end 0 frozen end 0"
        },
        {
          "label": "1 /u <- \"s\" then /u <- [\"c\"] in one batch solve 1",
          "layouts": 1,
          "reRecorded": [
            [
              "#1"
            ]
          ],
          "reservedNew": [
            []
          ],
          "gates": [
            []
          ],
          "asked": {
            "departedBy": {
              "no-hold": 0,
              "a": 0,
              "b": 2,
              "c": 0
            },
            "departures": [
              "#2 /u/0 [b]",
              "#3 /u/1 [b]"
            ],
            "differences": [],
            "kept": {
              "same": 0,
              "equal": 1,
              "differ": []
            },
            "lemma": {
              "checked": 0,
              "exceptions": []
            },
            "unreached": {
              "checked": 1,
              "exceptions": []
            },
            "lookups": {
              "walk": 0,
              "after": {
                "anonymous in readViewSnapshot.ts": 3
              },
              "exceptions": []
            }
          },
          "departedPointers": [
            "#2 /u/0",
            "#3 /u/1"
          ],
          "journalDeparted": [
            "/u/0",
            "/u/1"
          ],
          "journalDepartedSizes": "product end 2 frozen end 2"
        },
        {
          "label": "1 /u <- \"s\" then /u <- [\"c\"] in one batch solve 2",
          "layouts": 1,
          "reRecorded": [
            [
              "#1"
            ]
          ],
          "reservedNew": [
            [
              "/\"u\"/0"
            ]
          ],
          "gates": [
            []
          ],
          "asked": {
            "departedBy": {
              "no-hold": 0,
              "a": 0,
              "b": 0,
              "c": 0
            },
            "departures": [],
            "differences": [],
            "kept": {
              "same": 0,
              "equal": 1,
              "differ": []
            },
            "lemma": {
              "checked": 0,
              "exceptions": []
            },
            "unreached": {
              "checked": 1,
              "exceptions": []
            },
            "lookups": {
              "walk": 1,
              "after": {
                "readInstanceAtPointer": 1,
                "anonymous in readViewSnapshot.ts": 4
              },
              "exceptions": []
            }
          },
          "departedPointers": [],
          "journalDeparted": [],
          "journalDepartedSizes": "product end 0 frozen end 0"
        },
        {
          "label": "2 /x <- 1 solve 1",
          "layouts": 1,
          "reRecorded": [
            [
              "#4"
            ]
          ],
          "reservedNew": [
            []
          ],
          "gates": [
            []
          ],
          "asked": {
            "departedBy": {
              "no-hold": 0,
              "a": 0,
              "b": 0,
              "c": 0
            },
            "departures": [],
            "differences": [],
            "kept": {
              "same": 0,
              "equal": 1,
              "differ": []
            },
            "lemma": {
              "checked": 0,
              "exceptions": []
            },
            "unreached": {
              "checked": 1,
              "exceptions": []
            },
            "lookups": {
              "walk": 0,
              "after": {
                "anonymous in readViewSnapshot.ts": 4
              },
              "exceptions": []
            }
          },
          "departedPointers": [],
          "journalDeparted": [],
          "journalDepartedSizes": "product end 0 frozen end 0"
        }
      ]
    },
    "X9": {
      "w": [],
      "solves": [
        {
          "label": "load solve 1",
          "layouts": 2,
          "reRecorded": [
            [],
            [
              "slot undefined",
              "slot undefined"
            ]
          ],
          "reservedNew": [
            [
              "",
              "/\"n\"",
              "/\"grows\"",
              "/\"shrinks\""
            ],
            [
              "/\"grows\"/0",
              "/\"shrinks\"/0",
              "/\"shrinks\"/1",
              "/\"shrinks\"/2"
            ]
          ],
          "gates": [
            [],
            []
          ],
          "departedPointers": [],
          "journalDeparted": [],
          "journalDepartedSizes": "product end 0 frozen end 0"
        },
        {
          "label": "1 /n <- 2 solve 1",
          "layouts": 2,
          "reRecorded": [
            [
              "#1",
              "#3",
              "#2",
              "#5",
              "#6",
              "#7",
              "#4"
            ],
            [
              "#2"
            ]
          ],
          "reservedNew": [
            [],
            [
              "/\"grows\"/1",
              "/\"grows\"/2"
            ]
          ],
          "gates": [
            [],
            []
          ],
          "asked": {
            "departedBy": {
              "no-hold": 0,
              "a": 2,
              "b": 0,
              "c": 0
            },
            "departures": [
              "#6 /shrinks/1 [a b]",
              "#7 /shrinks/2 [a b]"
            ],
            "differences": [],
            "kept": {
              "same": 0,
              "equal": 0,
              "differ": []
            },
            "lemma": {
              "checked": 0,
              "exceptions": []
            },
            "unreached": {
              "checked": 0,
              "exceptions": []
            },
            "lookups": {
              "walk": 2,
              "after": {
                "readInstanceAtPointer": 2,
                "anonymous in readViewSnapshot.ts": 10
              },
              "exceptions": []
            }
          },
          "departedPointers": [
            "#6 /shrinks/1",
            "#7 /shrinks/2"
          ],
          "journalDeparted": [
            "/shrinks/1",
            "/shrinks/2"
          ],
          "journalDepartedSizes": "product end 2 frozen end 2"
        },
        {
          "label": "2 /n <- 0 solve 1",
          "layouts": 2,
          "reRecorded": [
            [
              "#1",
              "#8",
              "#9",
              "#2",
              "#4"
            ],
            [
              "#4"
            ]
          ],
          "reservedNew": [
            [],
            [
              "/\"shrinks\"/1",
              "/\"shrinks\"/2"
            ]
          ],
          "gates": [
            [],
            []
          ],
          "asked": {
            "departedBy": {
              "no-hold": 0,
              "a": 2,
              "b": 0,
              "c": 0
            },
            "departures": [
              "#8 /grows/1 [a b]",
              "#9 /grows/2 [a b]"
            ],
            "differences": [],
            "kept": {
              "same": 0,
              "equal": 0,
              "differ": []
            },
            "lemma": {
              "checked": 0,
              "exceptions": []
            },
            "unreached": {
              "checked": 0,
              "exceptions": []
            },
            "lookups": {
              "walk": 2,
              "after": {
                "readInstanceAtPointer": 2,
                "anonymous in readViewSnapshot.ts": 10
              },
              "exceptions": []
            }
          },
          "departedPointers": [
            "#8 /grows/1",
            "#9 /grows/2"
          ],
          "journalDeparted": [
            "/grows/1",
            "/grows/2"
          ],
          "journalDepartedSizes": "product end 2 frozen end 2"
        }
      ]
    },
    "X5": {
      "w": [],
      "solves": [
        {
          "label": "load solve 1",
          "layouts": 1,
          "reRecorded": [
            []
          ],
          "reservedNew": [
            [
              "",
              "/\"on\"",
              "/\"a\"",
              "/\"b\"",
              "/\"g\"",
              "/\"g\"/\"k\""
            ]
          ],
          "gates": [
            [
              "[\"active\",\"#/properties/g/controls/active\",\"/g\",null]=false"
            ]
          ],
          "departedPointers": [],
          "journalDeparted": [],
          "journalDepartedSizes": "product end 0 frozen end 0"
        },
        {
          "label": "1 /on <- true solve 1",
          "layouts": 1,
          "reRecorded": [
            [
              "#1",
              "#2",
              "#3",
              "slot /\"g\"/\"k\"",
              "slot /\"g\""
            ]
          ],
          "reservedNew": [
            []
          ],
          "gates": [
            [
              "[\"active\",\"#/properties/g/controls/active\",\"/g\",null]=false"
            ]
          ],
          "asked": {
            "departedBy": {
              "no-hold": 0,
              "a": 0,
              "b": 0,
              "c": 0
            },
            "departures": [],
            "differences": [],
            "kept": {
              "same": 0,
              "equal": 0,
              "differ": []
            },
            "lemma": {
              "checked": 0,
              "exceptions": []
            },
            "unreached": {
              "checked": 0,
              "exceptions": []
            },
            "lookups": {
              "walk": 2,
              "after": {
                "readInstanceAtPointer": 2,
                "anonymous in readViewSnapshot.ts": 6
              },
              "exceptions": []
            }
          },
          "departedPointers": [],
          "journalDeparted": [],
          "journalDepartedSizes": "product end 0 frozen end 0"
        },
        {
          "label": "2 /on <- false solve 1",
          "layouts": 1,
          "reRecorded": [
            [
              "#1",
              "#2",
              "#3",
              "slot /\"g\"/\"k\"",
              "slot /\"g\""
            ]
          ],
          "reservedNew": [
            []
          ],
          "gates": [
            [
              "[\"active\",\"#/properties/g/controls/active\",\"/g\",null]=false"
            ]
          ],
          "asked": {
            "departedBy": {
              "no-hold": 0,
              "a": 0,
              "b": 0,
              "c": 0
            },
            "departures": [],
            "differences": [],
            "kept": {
              "same": 0,
              "equal": 0,
              "differ": []
            },
            "lemma": {
              "checked": 0,
              "exceptions": []
            },
            "unreached": {
              "checked": 0,
              "exceptions": []
            },
            "lookups": {
              "walk": 2,
              "after": {
                "readInstanceAtPointer": 2,
                "anonymous in readViewSnapshot.ts": 6
              },
              "exceptions": []
            }
          },
          "departedPointers": [],
          "journalDeparted": [],
          "journalDepartedSizes": "product end 0 frozen end 0"
        }
      ]
    },
    "X6d3": {
      "w": [],
      "solves": [
        {
          "label": "load solve 1",
          "layouts": 3,
          "reRecorded": [
            [],
            [
              "slot undefined",
              "slot undefined",
              "slot undefined",
              "slot /\"node\"",
              "slot undefined",
              "slot undefined",
              "slot undefined",
              "slot undefined"
            ],
            [
              "slot undefined",
              "slot undefined",
              "slot undefined",
              "slot undefined",
              "slot undefined",
              "slot /\"node\"",
              "slot undefined",
              "slot undefined",
              "slot undefined",
              "slot undefined"
            ]
          ],
          "reservedNew": [
            [
              "",
              "/\"depth\"",
              "/\"other\"",
              "/\"on\"",
              "/\"x\"",
              "/\"y\"",
              "/\"node\"",
              "/\"node\"/\"level\"",
              "/\"node\"/\"next\"",
              "/\"node\"/\"next\"/\"level\"",
              "/\"node\"/\"next\"/\"next\""
            ],
            [
              "/\"node\"/\"next\"/\"next\"/\"level\"",
              "/\"node\"/\"next\"/\"next\"/\"next\""
            ],
            [
              "/\"node\"/\"next\"/\"next\"/\"next\"/\"level\"",
              "/\"node\"/\"next\"/\"next\"/\"next\"/\"next\""
            ]
          ],
          "gates": [
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=true"
            ],
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next\",null]=true"
            ],
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next/next\",null]=false"
            ]
          ],
          "departedPointers": [],
          "journalDeparted": [],
          "journalDepartedSizes": "product end 0 frozen end 0"
        },
        {
          "label": "1 /depth <- 1 solve 1",
          "layouts": 1,
          "reRecorded": [
            [
              "#1",
              "#2",
              "#4",
              "#5",
              "#7",
              "#9",
              "#10",
              "#8",
              "#6"
            ]
          ],
          "reservedNew": [
            []
          ],
          "gates": [
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next\",null]=undefined",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next/next\",null]=undefined",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=false"
            ]
          ],
          "asked": {
            "departedBy": {
              "no-hold": 0,
              "a": 1,
              "b": 0,
              "c": 3
            },
            "departures": [
              "#10 /node/next/next [a b]",
              "#11 /node/next/next/level [c]",
              "#12 /node/next/next/next [c]",
              "#13 /node/next/next/next/level [c]"
            ],
            "differences": [],
            "kept": {
              "same": 0,
              "equal": 1,
              "differ": []
            },
            "lemma": {
              "checked": 0,
              "exceptions": []
            },
            "unreached": {
              "checked": 1,
              "exceptions": []
            },
            "lookups": {
              "walk": 0,
              "after": {
                "anonymous in readViewSnapshot.ts": 15
              },
              "exceptions": []
            }
          },
          "departedPointers": [
            "#10 /node/next/next",
            "#11 /node/next/next/level",
            "#12 /node/next/next/next",
            "#13 /node/next/next/next/level"
          ],
          "journalDeparted": [
            "/node/next/next",
            "/node/next/next/level",
            "/node/next/next/next",
            "/node/next/next/next/level"
          ],
          "journalDepartedSizes": "product end 4 frozen end 4"
        },
        {
          "label": "2 /depth <- 3 solve 1",
          "layouts": 3,
          "reRecorded": [
            [
              "#1",
              "#7",
              "#9",
              "slot /\"node\"/\"next\"/\"next\"",
              "#8",
              "#6"
            ],
            [
              "slot /\"node\"/\"next\"/\"next\"",
              "#8",
              "#6"
            ],
            [
              "slot /\"node\"/\"next\"/\"next\"/\"next\"",
              "slot /\"node\"/\"next\"/\"next\"",
              "#8",
              "#6"
            ]
          ],
          "reservedNew": [
            [],
            [
              "/\"node\"/\"next\"/\"next\"/\"level\"",
              "/\"node\"/\"next\"/\"next\"/\"next\""
            ],
            [
              "/\"node\"/\"next\"/\"next\"/\"next\"/\"level\"",
              "/\"node\"/\"next\"/\"next\"/\"next\"/\"next\""
            ]
          ],
          "gates": [
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=true"
            ],
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next\",null]=true"
            ],
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next/next\",null]=false"
            ]
          ],
          "asked": {
            "departedBy": {
              "no-hold": 0,
              "a": 0,
              "b": 0,
              "c": 0
            },
            "departures": [],
            "differences": [],
            "kept": {
              "same": 0,
              "equal": 1,
              "differ": []
            },
            "lemma": {
              "checked": 0,
              "exceptions": []
            },
            "unreached": {
              "checked": 1,
              "exceptions": []
            },
            "lookups": {
              "walk": 7,
              "after": {
                "readInstanceAtPointer": 5,
                "anonymous in readViewSnapshot.ts": 15
              },
              "exceptions": []
            }
          },
          "departedPointers": [],
          "journalDeparted": [],
          "journalDepartedSizes": "product end 0 frozen end 0"
        },
        {
          "label": "3 /other <- 1 solve 1",
          "layouts": 1,
          "reRecorded": [
            [
              "#2",
              "#7",
              "#9",
              "#15",
              "#8",
              "#6",
              "#16"
            ]
          ],
          "reservedNew": [
            []
          ],
          "gates": [
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next\",null]=undefined",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next/next\",null]=undefined",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=true"
            ]
          ],
          "asked": {
            "departedBy": {
              "no-hold": 0,
              "a": 1,
              "b": 0,
              "c": 1
            },
            "departures": [
              "#17 /node/next/next/next [a b]",
              "#18 /node/next/next/next/level [c]"
            ],
            "differences": [],
            "kept": {
              "same": 0,
              "equal": 2,
              "differ": []
            },
            "lemma": {
              "checked": 0,
              "exceptions": []
            },
            "unreached": {
              "checked": 2,
              "exceptions": []
            },
            "lookups": {
              "walk": 0,
              "after": {
                "anonymous in readViewSnapshot.ts": 15
              },
              "exceptions": []
            }
          },
          "departedPointers": [
            "#17 /node/next/next/next",
            "#18 /node/next/next/next/level"
          ],
          "journalDeparted": [
            "/node/next/next/next",
            "/node/next/next/next/level"
          ],
          "journalDepartedSizes": "product end 2 frozen end 2"
        }
      ]
    },
    "X6d4": {
      "w": [],
      "solves": [
        {
          "label": "load solve 1",
          "layouts": 4,
          "reRecorded": [
            [],
            [
              "slot undefined",
              "slot undefined",
              "slot undefined",
              "slot /\"node\"",
              "slot undefined",
              "slot undefined",
              "slot undefined",
              "slot undefined"
            ],
            [
              "slot undefined",
              "slot undefined",
              "slot undefined",
              "slot undefined",
              "slot undefined",
              "slot /\"node\"",
              "slot undefined",
              "slot undefined",
              "slot undefined",
              "slot undefined"
            ],
            [
              "slot undefined",
              "slot undefined",
              "slot undefined",
              "slot undefined",
              "slot undefined",
              "slot undefined",
              "slot undefined",
              "slot /\"node\"",
              "slot undefined",
              "slot undefined",
              "slot undefined",
              "slot undefined"
            ]
          ],
          "reservedNew": [
            [
              "",
              "/\"depth\"",
              "/\"other\"",
              "/\"on\"",
              "/\"x\"",
              "/\"y\"",
              "/\"node\"",
              "/\"node\"/\"level\"",
              "/\"node\"/\"next\"",
              "/\"node\"/\"next\"/\"level\"",
              "/\"node\"/\"next\"/\"next\""
            ],
            [
              "/\"node\"/\"next\"/\"next\"/\"level\"",
              "/\"node\"/\"next\"/\"next\"/\"next\""
            ],
            [
              "/\"node\"/\"next\"/\"next\"/\"next\"/\"level\"",
              "/\"node\"/\"next\"/\"next\"/\"next\"/\"next\""
            ],
            [
              "/\"node\"/\"next\"/\"next\"/\"next\"/\"next\"/\"level\"",
              "/\"node\"/\"next\"/\"next\"/\"next\"/\"next\"/\"next\""
            ]
          ],
          "gates": [
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=true"
            ],
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next\",null]=true"
            ],
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next/next\",null]=true"
            ],
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next/next/next\",null]=false"
            ]
          ],
          "departedPointers": [],
          "journalDeparted": [],
          "journalDepartedSizes": "product end 0 frozen end 0"
        },
        {
          "label": "1 /depth <- 1 solve 1",
          "layouts": 1,
          "reRecorded": [
            [
              "#1",
              "#2",
              "#4",
              "#5",
              "#7",
              "#9",
              "#10",
              "#8",
              "#6"
            ]
          ],
          "reservedNew": [
            []
          ],
          "gates": [
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next\",null]=undefined",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next/next\",null]=undefined",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next/next/next\",null]=undefined",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=false"
            ]
          ],
          "asked": {
            "departedBy": {
              "no-hold": 0,
              "a": 1,
              "b": 0,
              "c": 5
            },
            "departures": [
              "#10 /node/next/next [a b]",
              "#11 /node/next/next/level [c]",
              "#12 /node/next/next/next [c]",
              "#13 /node/next/next/next/level [c]",
              "#14 /node/next/next/next/next [c]",
              "#15 /node/next/next/next/next/level [c]"
            ],
            "differences": [],
            "kept": {
              "same": 0,
              "equal": 1,
              "differ": []
            },
            "lemma": {
              "checked": 0,
              "exceptions": []
            },
            "unreached": {
              "checked": 1,
              "exceptions": []
            },
            "lookups": {
              "walk": 0,
              "after": {
                "anonymous in readViewSnapshot.ts": 17
              },
              "exceptions": []
            }
          },
          "departedPointers": [
            "#10 /node/next/next",
            "#11 /node/next/next/level",
            "#12 /node/next/next/next",
            "#13 /node/next/next/next/level",
            "#14 /node/next/next/next/next",
            "#15 /node/next/next/next/next/level"
          ],
          "journalDeparted": [
            "/node/next/next",
            "/node/next/next/level",
            "/node/next/next/next",
            "/node/next/next/next/level",
            "/node/next/next/next/next",
            "/node/next/next/next/next/level"
          ],
          "journalDepartedSizes": "product end 6 frozen end 6"
        },
        {
          "label": "2 /depth <- 4 solve 1",
          "layouts": 4,
          "reRecorded": [
            [
              "#1",
              "#7",
              "#9",
              "slot /\"node\"/\"next\"/\"next\"",
              "#8",
              "#6"
            ],
            [
              "slot /\"node\"/\"next\"/\"next\"",
              "#8",
              "#6"
            ],
            [
              "slot /\"node\"/\"next\"/\"next\"/\"next\"",
              "slot /\"node\"/\"next\"/\"next\"",
              "#8",
              "#6"
            ],
            [
              "slot /\"node\"/\"next\"/\"next\"/\"next\"/\"next\"",
              "slot /\"node\"/\"next\"/\"next\"/\"next\"",
              "slot /\"node\"/\"next\"/\"next\"",
              "#8",
              "#6"
            ]
          ],
          "reservedNew": [
            [],
            [
              "/\"node\"/\"next\"/\"next\"/\"level\"",
              "/\"node\"/\"next\"/\"next\"/\"next\""
            ],
            [
              "/\"node\"/\"next\"/\"next\"/\"next\"/\"level\"",
              "/\"node\"/\"next\"/\"next\"/\"next\"/\"next\""
            ],
            [
              "/\"node\"/\"next\"/\"next\"/\"next\"/\"next\"/\"level\"",
              "/\"node\"/\"next\"/\"next\"/\"next\"/\"next\"/\"next\""
            ]
          ],
          "gates": [
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=true"
            ],
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next\",null]=true"
            ],
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next/next\",null]=true"
            ],
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next/next/next\",null]=false"
            ]
          ],
          "asked": {
            "departedBy": {
              "no-hold": 0,
              "a": 0,
              "b": 0,
              "c": 0
            },
            "departures": [],
            "differences": [],
            "kept": {
              "same": 0,
              "equal": 1,
              "differ": []
            },
            "lemma": {
              "checked": 0,
              "exceptions": []
            },
            "unreached": {
              "checked": 1,
              "exceptions": []
            },
            "lookups": {
              "walk": 10,
              "after": {
                "readInstanceAtPointer": 7,
                "anonymous in readViewSnapshot.ts": 17
              },
              "exceptions": []
            }
          },
          "departedPointers": [],
          "journalDeparted": [],
          "journalDepartedSizes": "product end 0 frozen end 0"
        },
        {
          "label": "3 /other <- 1 solve 1",
          "layouts": 1,
          "reRecorded": [
            [
              "#2",
              "#7",
              "#9",
              "#17",
              "#8",
              "#6",
              "#18"
            ]
          ],
          "reservedNew": [
            []
          ],
          "gates": [
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next\",null]=undefined",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next/next\",null]=undefined",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next/next/next\",null]=undefined",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=true"
            ]
          ],
          "asked": {
            "departedBy": {
              "no-hold": 0,
              "a": 1,
              "b": 0,
              "c": 3
            },
            "departures": [
              "#19 /node/next/next/next [a b]",
              "#20 /node/next/next/next/level [c]",
              "#21 /node/next/next/next/next [c]",
              "#22 /node/next/next/next/next/level [c]"
            ],
            "differences": [],
            "kept": {
              "same": 0,
              "equal": 2,
              "differ": []
            },
            "lemma": {
              "checked": 0,
              "exceptions": []
            },
            "unreached": {
              "checked": 2,
              "exceptions": []
            },
            "lookups": {
              "walk": 0,
              "after": {
                "anonymous in readViewSnapshot.ts": 17
              },
              "exceptions": []
            }
          },
          "departedPointers": [
            "#19 /node/next/next/next",
            "#20 /node/next/next/next/level",
            "#21 /node/next/next/next/next",
            "#22 /node/next/next/next/next/level"
          ],
          "journalDeparted": [
            "/node/next/next/next",
            "/node/next/next/next/level",
            "/node/next/next/next/next",
            "/node/next/next/next/next/level"
          ],
          "journalDepartedSizes": "product end 4 frozen end 4"
        }
      ]
    },
    "X6failed": {
      "w": [],
      "solves": [
        {
          "label": "load solve 1",
          "layouts": 2,
          "reRecorded": [
            [],
            [
              "slot undefined",
              "slot undefined",
              "slot undefined",
              "slot /\"node\"",
              "slot undefined",
              "slot undefined",
              "slot undefined",
              "slot undefined"
            ]
          ],
          "reservedNew": [
            [
              "",
              "/\"depth\"",
              "/\"other\"",
              "/\"on\"",
              "/\"x\"",
              "/\"y\"",
              "/\"node\"",
              "/\"node\"/\"level\"",
              "/\"node\"/\"next\"",
              "/\"node\"/\"next\"/\"level\"",
              "/\"node\"/\"next\"/\"next\""
            ],
            [
              "/\"node\"/\"next\"/\"next\"/\"level\"",
              "/\"node\"/\"next\"/\"next\"/\"next\""
            ]
          ],
          "gates": [
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=true"
            ],
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next\",null]=false"
            ]
          ],
          "departedPointers": [],
          "journalDeparted": [],
          "journalDepartedSizes": "product end 0 frozen end 0"
        },
        {
          "label": "1 /depth <- 3 solve 1",
          "layouts": 1,
          "reRecorded": [
            [
              "#1",
              "#2",
              "#4",
              "#5",
              "#7",
              "#9",
              "#10",
              "#8",
              "#6",
              "#11"
            ]
          ],
          "reservedNew": [
            []
          ],
          "gates": [
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next/next\",null]=undefined",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=true"
            ]
          ],
          "asked": {
            "departedBy": {
              "no-hold": 0,
              "a": 0,
              "b": 0,
              "c": 0
            },
            "departures": [],
            "differences": [],
            "kept": {
              "same": 0,
              "equal": 1,
              "differ": []
            },
            "lemma": {
              "checked": 0,
              "exceptions": []
            },
            "unreached": {
              "checked": 1,
              "exceptions": []
            },
            "lookups": {
              "walk": 1,
              "after": {
                "readInstanceAtPointer": 1,
                "anonymous in readViewSnapshot.ts": 13
              },
              "exceptions": []
            }
          },
          "departedPointers": [],
          "journalDeparted": [],
          "journalDepartedSizes": "product end 0 frozen end 0"
        },
        {
          "label": "2 /on <- true solve 1",
          "layouts": 1,
          "reRecorded": [
            [
              "#3",
              "#7",
              "#9",
              "#8",
              "#6"
            ]
          ],
          "reservedNew": [
            []
          ],
          "gates": [
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=true"
            ]
          ],
          "asked": {
            "departedBy": {
              "no-hold": 0,
              "a": 0,
              "b": 0,
              "c": 0
            },
            "departures": [],
            "differences": [],
            "kept": {
              "same": 0,
              "equal": 1,
              "differ": []
            },
            "lemma": {
              "checked": 0,
              "exceptions": []
            },
            "unreached": {
              "checked": 1,
              "exceptions": []
            },
            "lookups": {
              "walk": 1,
              "after": {
                "readInstanceAtPointer": 1,
                "anonymous in readViewSnapshot.ts": 13
              },
              "exceptions": []
            }
          },
          "departedPointers": [],
          "journalDeparted": [],
          "journalDepartedSizes": "product end 0 frozen end 0"
        },
        {
          "label": "3 /on <- false and /depth <- 1 in one batch solve 1",
          "layouts": 1,
          "reRecorded": [
            [
              "#3",
              "#7",
              "#9",
              "#8",
              "#6"
            ]
          ],
          "reservedNew": [
            []
          ],
          "gates": [
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=undefined",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=undefined",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=true"
            ]
          ],
          "departedPointers": [],
          "journalDeparted": [],
          "journalDepartedSizes": "product end 0 frozen end 0"
        },
        {
          "label": "3 /on <- false and /depth <- 1 in one batch solve 2",
          "layouts": 1,
          "reRecorded": [
            [
              "#1",
              "#8",
              "#6"
            ]
          ],
          "reservedNew": [
            []
          ],
          "gates": [
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=false"
            ]
          ],
          "asked": {
            "departedBy": {
              "no-hold": 0,
              "a": 1,
              "b": 0,
              "c": 1
            },
            "departures": [
              "#10 /node/next/next [a b]",
              "#11 /node/next/next/level [c]"
            ],
            "differences": [],
            "kept": {
              "same": 0,
              "equal": 3,
              "differ": []
            },
            "lemma": {
              "checked": 0,
              "exceptions": []
            },
            "unreached": {
              "checked": 3,
              "exceptions": []
            },
            "lookups": {
              "walk": 0,
              "after": {
                "anonymous in readViewSnapshot.ts": 13
              },
              "exceptions": []
            }
          },
          "departedPointers": [
            "#10 /node/next/next",
            "#11 /node/next/next/level"
          ],
          "journalDeparted": [
            "/node/next/next",
            "/node/next/next/level"
          ],
          "journalDepartedSizes": "product end 2 frozen end 2"
        },
        {
          "label": "4 /other <- 1 solve 1",
          "layouts": 1,
          "reRecorded": [
            [
              "#2",
              "#7",
              "#9",
              "slot /\"node\"/\"next\"/\"next\"",
              "#8",
              "#6"
            ]
          ],
          "reservedNew": [
            []
          ],
          "gates": [
            [
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next\",null]=true",
              "[\"active\",\"#/$defs/node/properties/next/controls/active\",\"/node/next/next\",null]=false"
            ]
          ],
          "asked": {
            "departedBy": {
              "no-hold": 0,
              "a": 0,
              "b": 0,
              "c": 0
            },
            "departures": [],
            "differences": [],
            "kept": {
              "same": 0,
              "equal": 2,
              "differ": []
            },
            "lemma": {
              "checked": 0,
              "exceptions": []
            },
            "unreached": {
              "checked": 2,
              "exceptions": []
            },
            "lookups": {
              "walk": 1,
              "after": {
                "readInstanceAtPointer": 1,
                "anonymous in readViewSnapshot.ts": 13
              },
              "exceptions": []
            }
          },
          "departedPointers": [],
          "journalDeparted": [],
          "journalDepartedSizes": "product end 0 frozen end 0"
        }
      ]
    }
  },
  "routes": [
    "load 0",
    "/o <- { a: 1 } and /o/a <- 2 in one batch 0",
    "/o/a <- 3 0",
    "/o <- { a: 4 } 0"
  ],
  "fresh": {
    "X11": {
      "w": [],
      "solves": [
        "load solve 1: live true [/box/on /\"box\"/\"on\" live true, /box/extra /\"box\"/\"extra\" live false]; readings /box /box/on",
        "1 /box/on <- true solve 1: live true [/box/on /\"box\"/\"on\" live true, /box/extra /\"box\"/\"extra\" live true]; readings /box /box/extra /box/on",
        "2 /u <- 1 solve 1: live true [/box/on /\"box\"/\"on\" live true, /box/extra /\"box\"/\"extra\" live true]; readings /box /box/extra /box/on"
      ],
      "fresh": [
        "{\"box\":{\"on\":false}} -> load solve 1: live true [/box/on /\"box\"/\"on\" live true, /box/extra /\"box\"/\"extra\" live false]; readings /box /box/on",
        "{\"box\":{\"on\":true}} -> load solve 1: live true [/box/on /\"box\"/\"on\" live true, /box/extra /\"box\"/\"extra\" live true]; readings /box /box/extra /box/on",
        "{\"u\":1,\"box\":{\"on\":true}} -> load solve 1: live true [/box/on /\"box\"/\"on\" live true, /box/extra /\"box\"/\"extra\" live true]; readings /box /box/extra /box/on"
      ]
    },
    "X3": {
      "w": [],
      "solves": [
        "load solve 1: live true [/c/k /\"c\"/\"k\" live true]; readings /c /c/k",
        "1 /on <- true solve 1: live true []; readings /c",
        "2 /x <- 1 solve 1: live true []; readings /c",
        "3 /x <- 2 solve 1: live true []; readings /c",
        "4 /on <- false solve 1: live true [/c/k /\"c\"/\"k\" live true]; readings /c /c/k"
      ],
      "fresh": [
        "{\"on\":false,\"x\":0,\"c\":{\"k\":\"a\"}} -> load solve 1: live true [/c/k /\"c\"/\"k\" live true]; readings /c /c/k",
        "{\"on\":true,\"x\":0,\"c\":{\"k\":\"a\"}} -> load solve 1: live true []; readings /c",
        "{\"on\":true,\"x\":1,\"c\":{\"k\":\"a\"}} -> load solve 1: live true []; readings /c",
        "{\"on\":true,\"x\":2,\"c\":{\"k\":\"a\"}} -> load solve 1: live true []; readings /c",
        "{\"on\":false,\"x\":2,\"c\":{\"k\":\"a\"}} -> load solve 1: live true [/c/k /\"c\"/\"k\" live true]; readings /c /c/k"
      ]
    }
  }
};
