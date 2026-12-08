// Facts of the code check's findings, read from a run of reviewFindings.test.ts. H1 and M4 are those of the
// view that publishes the held reading whenever every member is equal; the others do not depend on it.
// M6 is empty: no scene of K, N1 to N9 or the two unions makes the walk take two frames at one slot.

/** Facts by finding label. */
export const FINDING_FACTS: Readonly<Record<string, unknown>> = {
  "H1": {
    "scene": {
      "departure": {
        "same": 8,
        "newEqual": 3,
        "changed": 0
      },
      "departure.reportingDeclaration": {
        "same": 8,
        "newEqual": 3,
        "changed": 0
      },
      "effectiveSchema": {
        "same": 11,
        "newEqual": 0,
        "changed": 0
      },
      "flags": {
        "same": 8,
        "newEqual": 3,
        "changed": 0
      },
      "settings": {
        "same": 8,
        "newEqual": 3,
        "changed": 0
      }
    },
    "K": {
      "departure": {
        "same": 8799,
        "newEqual": 594,
        "changed": 0
      },
      "departure.reportingDeclaration": {
        "same": 8799,
        "newEqual": 594,
        "changed": 0
      },
      "effectiveSchema": {
        "same": 9372,
        "newEqual": 0,
        "changed": 21
      },
      "flags": {
        "same": 8799,
        "newEqual": 593,
        "changed": 1
      },
      "settings": {
        "same": 8799,
        "newEqual": 579,
        "changed": 15
      },
      "settings.default": {
        "same": 4032,
        "newEqual": 69,
        "changed": 6
      }
    }
  },
  "M1": [
    "scale loop-discovery 2 operation solve 1 enters /list/0 at frame 5 of 70; first allocation 5, publication 0, flag host -",
    "scale array-front-insert 2 operation solve 1 enters /list/0 at frame 2 of 83; first allocation 2, publication 0, flag host -",
    "scale subtree-reset 2 operation solve 1 enters /scope at frame 1 of 82; first allocation -, publication 0, flag host -",
    "facts s2c branch closes to terminal and reopens 1 /on <- true solve 1 departs 1 at frame close of 3; first allocation -, publication 0, flag host -",
    "facts s2c branch closes to terminal and reopens 2 /on <- false solve 1 enters /c/k at frame 3 of 4; first allocation 3, publication 0, flag host -",
    "facts s2c branch closes to terminal and reopens 4 /on <- true solve 1 departs 1 at frame close of 3; first allocation -, publication 0, flag host -",
    "facts s2c branch closes to terminal and reopens 6 /on <- false solve 1 enters /c/k at frame 3 of 4; first allocation 3, publication 0, flag host -",
    "facts s3b insert at the head of a list 1 insert(0, \"a\") solve 1 enters /list/0 at frame 2 of 4; first allocation 2, publication 0, flag host -",
    "facts s3b insert at the head of a list 2 push(\"c\") solve 1 enters /list/2 at frame 4 of 5; first allocation 4, publication 0, flag host -",
    "facts s3b insert at the head of a list 3 remove(0) solve 1 changes rank /list/0 at frame 2 of 4; first allocation -, publication 0, flag host -",
    "facts x7 the gate on the defaulted child 1 /p/x <- 1 solve 1 enters /p/z at frame 3 of 4; first allocation 3, publication 0, flag host -",
    "facts x7 the gate on the defaulted child 2 /p/x <- 0 solve 1 departs 1 at frame close of 4; first allocation -, publication 0, flag host -",
    "facts x7 the gate on the defaulted child 3 /p/x <- 1 solve 1 enters /p/z at frame 3 of 4; first allocation 3, publication 0, flag host -",
    "scene 2 middle property gated off and on 1 /on <- false solve 1 departs 1 at frame close of 6; first allocation -, publication 0, flag host -",
    "scene 2 middle property gated off and on 2 /on <- true solve 1 enters /o/b at frame 4 of 6; first allocation 4, publication 0, flag host -",
    "scene 2 list after insert(0) 1 insert(0, 0) solve 1 enters /list/0 at frame 2 of 6; first allocation 2, publication 0, flag host -",
    "scene 3 subtree reset 2 /scope resetSubtree() solve 1 enters /scope at frame 1 of 5; first allocation -, publication 0, flag host -"
  ],
  "M3": {
    "slot": "/\"o\"/\"b\"",
    "answers": [
      "load solve 1 after its view get 4 readSource -",
      "install #4 returns true",
      "install #- returns true",
      "load after the operation get - readSource -",
      "1 /o/a <- 5 solve 1 ended, the preceding Solve's bindings get - readSource -",
      "1 /o/a <- 5 solve 1 after its view get 5 readSource -",
      "install #5 returns true",
      "install #- returns true",
      "1 /o/a <- 5 after the operation get - readSource -",
      "2 /o/a <- 6 solve 1 ended, the preceding Solve's bindings get - readSource -",
      "2 /o/a <- 6 solve 1 after its view get 6 readSource -",
      "install #6 returns true",
      "install #- returns true",
      "2 /o/a <- 6 after the operation get - readSource -"
    ]
  },
  "M4": [
    "load solve 1 /a kept false context true",
    "load solve 1 /c kept false context true",
    "load solve 2 /a kept true context true",
    "load solve 2 /c kept true context true",
    "1 /u <- \"unrelated\" solve 1 /a kept true context true",
    "1 /u <- \"unrelated\" solve 1 /c kept true context true",
    "2 /list insert(0, \"w\") solve 1 /a kept true context true",
    "2 /list insert(0, \"w\") solve 1 /c kept true context true"
  ],
  // D140: the view no longer calls flags, whose output reads could compute a field late.
  "M5": {
    "solves": 250,
    "inside the view": 1957
  },
  "M6": []
};
