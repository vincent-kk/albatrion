// Facts of the designer's section 6 scenes 1 and 3 to 6 on the present code (6d0b16593), read from a run of designerScenes.test.ts.

/** Observed facts by scene. */
export const DESIGNER_FACTS: Readonly<Record<string, unknown>> = {
  "1": {
    "solves": {
      "load solve 1": [
        "derived advance at #2",
        "/d register value 1 error false"
      ],
      "1 /a <- 5 option 4 solve 1": [
        "derived advance at #2",
        " reading value,localOutput,output; register false; journal computed",
        "/a reading value,localOutput,output; register false; journal computed",
        "/d reading same, derived advance; register true; journal computed,registerTargets",
        "/d register value 1 error false"
      ],
      "2 /a <- 6 option 4 solve 1": [
        "derived advance at #2",
        " reading value,localOutput,output; register false; journal computed",
        "/a reading value,localOutput,output; register false; journal computed",
        "/d reading same, derived advance; register true; journal computed,registerTargets",
        "/d register value 1 error false"
      ]
    },
    "thrown": []
  },
  "3": {
    "solves": {
      "load solve 1": [
        "derived advance at #2",
        "derived advance at #3",
        "/d register value 2 error false",
        "/e register value 3 error false"
      ],
      "1 /a <- 0 solve 1": [
        " reading value,localOutput,output; register false; journal computed",
        "/a reading value,localOutput,output; register false; journal computed",
        "/d register value 2 error true",
        "/e register value 3 error false"
      ],
      "2 /a <- 1 solve 1": [
        " reading value,localOutput,output; register false; journal computed",
        "/a reading value,localOutput,output; register false; journal computed",
        "/d register value 2 error true",
        "/e register value 3 error false"
      ],
      "3 /a <- 3 solve 1": [
        "derived advance at #2",
        "derived advance at #3",
        " reading value,localOutput,output; register false; journal computed",
        "/a reading value,localOutput,output; register false; journal computed",
        "/d reading value,localOutput,output, derived advance; register true; journal computed,registerTargets",
        "/e reading value,localOutput,output, derived advance; register true; journal computed,registerTargets",
        "/d register value 3 error false",
        "/e register value 4 error false"
      ]
    },
    "thrown": [
      "/a <- 0 threw Derive expression failed at #/properties/d/controls/derived",
      "/a <- 1 threw Derive expression failed at #/properties/d/controls/derived"
    ]
  },
  "5": {
    "solves": {
      "load solve 1": [
        "/f instancesBySlot 3",
        "/f live true",
        "/f in computed true",
        "/f frames live"
      ],
      "1 /on <- false solve 1": [
        " reading value,localOutput,output; register false; journal computed",
        "/on reading value,localOutput,output; register false; journal computed",
        "/f instancesBySlot 3",
        "/f live false",
        "/f in computed true",
        "/f frames not live"
      ],
      "2 /u <- \"x\" solve 1": [
        " reading value,localOutput,output; register false; journal computed",
        "/u reading value,localOutput,output; register false; journal computed",
        "/f instancesBySlot 4",
        "/f live false",
        "/f in computed true",
        "/f frames not live"
      ],
      "3 /u <- \"y\" solve 1": [
        " reading value,localOutput,output; register false; journal computed",
        "/u reading value,localOutput,output; register false; journal computed",
        "/f instancesBySlot 5",
        "/f live false",
        "/f in computed true",
        "/f frames not live"
      ]
    },
    "thrown": []
  },
  "4": {
    "solves": 250,
    "lines": []
  },
  "6": []
};
