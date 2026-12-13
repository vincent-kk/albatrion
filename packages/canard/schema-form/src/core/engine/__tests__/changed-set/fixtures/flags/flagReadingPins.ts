// Scenes X1 to X7, readings F6 to F8 and the proof review scenes P1 to P4 of design-flags-as-readers.md, and the rebuilt object scene of decisions.md (flags), read from a run of flagReadings.test.ts.
// D140: restated by measurement with flags as equations; each scene's flag calls equal the reference interpreter's (flagProperties P3).

/** Observed facts by scene. */
export const FLAG_READING_FACTS: Readonly<Record<string, unknown>> = {
  "X1 gated sibling": {
    "reads": [
      "load solve 1 f(1) t(1)",
      "1 /g <- 2 solve 1 f(2) t(2)",
      "2 /on <- false solve 1 f(undefined) t(undefined)",
      "3 /on <- true solve 1 f(2) t(2)"
    ],
    "changes": [
      "1 /g <- 2 solve 1 flag read 1 -> 2 (/h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false}) twin called with 2",
      "2 /on <- false solve 1 flag read 2 -> undefined (/h flags {\"visible\":false,\"readOnly\":false,\"disabled\":false}) twin called with undefined",
      "3 /on <- true solve 1 flag read undefined -> 2 (/h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false}) twin called with 2"
    ],
    "refutations": []
  },
  "X1 not live sibling": {
    "reads": [
      "load solve 1 f(undefined) t(undefined)",
      "1 /on <- true solve 1 f(1) t(1)",
      "2 /g <- 3 solve 1 f(3) t(3)",
      "3 /on <- false solve 1 f(undefined) t(undefined)"
    ],
    "changes": [
      "1 /on <- true solve 1 flag read undefined -> 1 (/h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false}) twin called with 1",
      "2 /g <- 3 solve 1 flag read 1 -> 3 (/h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false}) twin called with 3",
      "3 /on <- false solve 1 flag read 3 -> undefined (/h flags {\"visible\":false,\"readOnly\":false,\"disabled\":false}) twin called with undefined"
    ],
    "refutations": []
  },
  "X1 virtual group": {
    "reads": [
      "load solve 1 f(undefined) t(undefined)",
      "1 /a <- \"z\" solve 1 none",
      "2 /b <- \"\" solve 1 none",
      "3 /a <- undefined solve 1 none"
    ],
    "changes": [
      "1 /a <- \"z\" solve 1 flag not called",
      "2 /b <- \"\" solve 1 flag not called",
      "3 /a <- undefined solve 1 flag not called"
    ],
    "refutations": [
      "1 /a <- \"z\" solve 1 flag not called",
      "2 /b <- \"\" solve 1 flag not called",
      "3 /a <- undefined solve 1 flag not called"
    ]
  },
  "X1 trimmed array tail": {
    "reads": [
      "load solve 1 f(\"c\") t(\"c\")",
      "1 /list/2 <- null solve 1 f(undefined) t(undefined)",
      "2 /list/1 <- null solve 1 none",
      "3 /list/2 <- \"c\" solve 1 f(\"c\") t(\"c\")"
    ],
    "changes": [
      "1 /list/2 <- null solve 1 flag read \"c\" -> undefined (/h flags {\"visible\":false,\"readOnly\":false,\"disabled\":false}) twin called with undefined",
      "2 /list/1 <- null solve 1 flag not called",
      "3 /list/2 <- \"c\" solve 1 flag read undefined -> \"c\" (/h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false}) twin called with \"c\""
    ],
    "refutations": [
      "2 /list/1 <- null solve 1 flag not called"
    ]
  },
  "X1 item by index after a front insert": {
    "reads": [
      "load solve 1 f(\"a\") t(\"a\")",
      "1 /list insert(0, \"z\") solve 1 f(\"z\") t(\"z\")",
      "2 /list remove(0) solve 1 f(\"a\") t(\"a\")"
    ],
    "changes": [
      "1 /list insert(0, \"z\") solve 1 flag read \"a\" -> \"z\" (/h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false}) twin called with \"z\"",
      "2 /list remove(0) solve 1 flag read \"z\" -> \"a\" (/h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false}) twin called with \"a\""
    ],
    "refutations": []
  },
  "X1 host itself under a derived": {
    "reads": [
      "load solve 1 f(1) t(1)",
      "1 /a <- 2 solve 1 f(2) t(2)",
      "2 /a <- 0 solve 1 f(undefined) t(undefined)",
      "3 /a <- 3 solve 1 f(3) t(3)"
    ],
    "changes": [
      "1 /a <- 2 solve 1 flag read 1 -> 2 (/h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false}) twin called with 2",
      "2 /a <- 0 solve 1 flag read 2 -> undefined (/h flags {\"visible\":false,\"readOnly\":false,\"disabled\":false}) twin called with undefined",
      "3 /a <- 3 solve 1 flag read undefined -> 3 (/h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false}) twin called with 3"
    ],
    "refutations": []
  },
  "X1 object whose child a later gate removes": {
    "reads": [
      "load solve 1 f({\"x\":\"x\",\"y\":\"y\"}) t({\"x\":\"x\",\"y\":\"y\"})",
      "1 /on <- false solve 1 f({\"y\":\"y\"}) t({\"y\":\"y\"})",
      "2 /on <- true solve 1 f({\"x\":\"x\",\"y\":\"y\"}) t({\"x\":\"x\",\"y\":\"y\"})"
    ],
    "changes": [
      "1 /on <- false solve 1 flag read {\"x\":\"x\",\"y\":\"y\"} -> {\"y\":\"y\"} (/h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false}) twin called with {\"y\":\"y\"}",
      "2 /on <- true solve 1 flag read {\"y\":\"y\"} -> {\"x\":\"x\",\"y\":\"y\"} (/h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false}) twin called with {\"x\":\"x\",\"y\":\"y\"}"
    ],
    "refutations": []
  },
  "X1 context": {
    "reads": [
      "load solve 1 f(1) t(1)",
      "1 context v 2 solve 1 f(2) t(2)",
      "2 context v 2 solve 1 f(2) t(2)",
      "3 /u <- \"w\" solve 1 none",
      "4 context v undefined solve 1 f(undefined) t(undefined)"
    ],
    "changes": [
      "1 context v 2 solve 1 flag read 1 -> 2 (/h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false}) twin called with 2",
      "3 /u <- \"w\" solve 1 flag not called",
      "4 context v undefined solve 1 flag read 2 -> undefined (/h flags {\"visible\":false,\"readOnly\":false,\"disabled\":false}) twin called with undefined"
    ],
    "refutations": [
      "3 /u <- \"w\" solve 1 flag not called"
    ]
  },
  "X2 flag inside a gated allOf of its own field": {
    "keys": [
      "load solve 1 none | calls none",
      "1 /on <- true solve 1 none | calls none",
      "2 /k <- \"j\" solve 1 none | calls none",
      "3 /on <- false solve 1 none | calls none"
    ],
    "steps": [
      "load | /h active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}",
      "1 /on <- true | /h active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}",
      "2 /k <- \"j\" | /h active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}",
      "3 /on <- false | /h active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}"
    ],
    "changes": [],
    "unnamed": []
  },
  "X2 flag inside a gated allOf of the parent": {
    "keys": [
      "load solve 1 none | calls none",
      "1 /on <- true solve 1 /h #/allOf/0/then/properties/h/controls/visible | calls \"k\"",
      "2 /k <- \"\" solve 1 /h #/allOf/0/then/properties/h/controls/visible | calls undefined",
      "3 /on <- false solve 1 none | calls none"
    ],
    "steps": [
      "load | /h active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}",
      "1 /on <- true | /h active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}",
      "2 /k <- \"\" | /h active true visible false readOnly false disabled false | diagnostics {\"status\":\"stable\"}",
      "3 /on <- false | /h active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}"
    ],
    "changes": [
      "1 /on <- true solve 1 +/h #/allOf/0/then/properties/h/controls/visible consumer /h named by computed,registerTargets | journal computed [ /h /k /on] registerTargets [/h] entered [] departed [] moved []",
      "3 /on <- false solve 1 -/h #/allOf/0/then/properties/h/controls/visible consumer /h named by computed,registerTargets | journal computed [ /h /k /on] registerTargets [/h] entered [] departed [] moved []"
    ],
    "unnamed": []
  },
  "X2 parent replaced by a scalar": {
    "keys": [
      "load solve 1 /p/c #/properties/p/properties/c/controls/visible | calls \"c\"",
      "1 /p <- \"scalar\" solve 1 none | calls none",
      "2 /p <- {\"c\":\"d\"} solve 1 /p/c #/properties/p/properties/c/controls/visible | calls \"d\""
    ],
    "steps": [
      "load | diagnostics {\"status\":\"stable\"}",
      "1 /p <- \"scalar\" | diagnostics {\"status\":\"stable\"}",
      "2 /p <- {\"c\":\"d\"} | diagnostics {\"status\":\"stable\"}"
    ],
    "changes": [
      "1 /p <- \"scalar\" solve 1 -/p/c #/properties/p/properties/c/controls/visible consumer /p/c named by computed,registerTargets,departed | journal computed [ /p /p/c] registerTargets [/p/c] entered [] departed [/p/c] moved []",
      "2 /p <- {\"c\":\"d\"} solve 1 +/p/c #/properties/p/properties/c/controls/visible consumer /p/c named by computed,registerTargets,entered | journal computed [ /p /p/c] registerTargets [/p/c] entered [/p/c] departed [] moved []"
    ],
    "unnamed": []
  },
  "X2 array item added": {
    "keys": [
      "load solve 1 /list/0 #/properties/list/items/controls/visible | calls \"n\"",
      "1 /list push(\"b\") solve 1 /list/1 #/properties/list/items/controls/visible | calls \"n\"",
      "2 /list remove(0) solve 1 /list/0 #/properties/list/items/controls/visible | calls \"n\""
    ],
    "steps": [
      "load | diagnostics {\"status\":\"stable\"}",
      "1 /list push(\"b\") | diagnostics {\"status\":\"stable\"}",
      "2 /list remove(0) | diagnostics {\"status\":\"stable\"}"
    ],
    "changes": [
      "1 /list push(\"b\") solve 1 +/list/1 #/properties/list/items/controls/visible consumer /list/1 named by computed,registerTargets,entered | journal computed [ /list /list/0 /list/1] registerTargets [/list/1] entered [/list/1] departed [] moved []",
      "1 /list push(\"b\") solve 1 -/list/0 #/properties/list/items/controls/visible consumer /list/0 named by computed | journal computed [ /list /list/0 /list/1] registerTargets [/list/1] entered [/list/1] departed [] moved []",
      "2 /list remove(0) solve 1 +/list/0 #/properties/list/items/controls/visible consumer /list/0 named by computed,departed,moved | journal computed [ /list /list/0] registerTargets [] entered [] departed [/list/0] moved [/list/0]",
      "2 /list remove(0) solve 1 -/list/1 #/properties/list/items/controls/visible consumer /list/1 named by none | journal computed [ /list /list/0] registerTargets [] entered [] departed [/list/0] moved [/list/0]"
    ],
    "unnamed": [
      "2 /list remove(0) solve 1 -/list/1 #/properties/list/items/controls/visible consumer /list/1 named by none | journal computed [ /list /list/0] registerTargets [] entered [] departed [/list/0] moved [/list/0]"
    ]
  },
  "X3": {
    "compared": 22,
    "differences": []
  },
  "X4": {
    "solves": [
      "load solve 1 solved /h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls lt(0) evaluations #/properties/x/controls/derived at /x; #/properties/y/controls/derived at /y; #/properties/h/controls/visible at /h",
      "1 /on <- true solve 1 budget /h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls none evaluations #/properties/x/controls/derived at /x; #/properties/y/controls/derived at /y",
      "2 /u <- \"a\" solve 1 budget /h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls none evaluations #/properties/x/controls/derived at /x; #/properties/y/controls/derived at /y",
      "3 /on <- false solve 1 solved /h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls none evaluations #/properties/h/controls/visible at /h"
    ],
    "steps": [
      "load | /h active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}",
      "1 /on <- true | /h active true visible true readOnly false disabled false | diagnostics {\"status\":\"degraded\",\"cause\":\"budget\",\"commit\":2,\"exceededBudget\":\"solve\"}",
      "2 /u <- \"a\" | /h active true visible true readOnly false disabled false | diagnostics {\"status\":\"degraded\",\"cause\":\"budget\",\"commit\":3,\"exceededBudget\":\"solve\"}",
      "3 /on <- false | /h active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}"
    ],
    "thrown": [
      "/on <- true threw Settlement budget exceeded at /on",
      "/u <- \"a\" threw Settlement budget exceeded at /u"
    ]
  },
  "X5": {
    "solves": [
      "load solve 1 solved /h flags {\"visible\":false,\"readOnly\":false,\"disabled\":false} calls f(undefined) evaluations #/properties/list/controls/derived at /list; #/properties/h/controls/visible at /h",
      "1 /n <- 1 solve 1 solved /h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls f(3) evaluations #/properties/list/controls/derived at /list; #/properties/h/controls/visible at /h",
      "2 /n <- 0 solve 1 solved /h flags {\"visible\":false,\"readOnly\":false,\"disabled\":false} calls f(undefined) evaluations #/properties/list/controls/derived at /list; #/properties/h/controls/visible at /h"
    ],
    "layouts": [
      "load solve 1 1 layouts: [1] /n 0, /list undefined, /list/2 undefined",
      "1 /n <- 1 solve 1 2 layouts: [1] /n 1, /list [1,2,3], /list/2 3 [2] /n 1, /list [1,2,3], /list/2 3",
      "2 /n <- 0 solve 1 1 layouts: [1] /n 0, /list undefined, /list/2 undefined"
    ]
  },
  "X6": {
    "solves": [
      "load solve 1 solved /h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls boom(undefined) evaluations #/properties/h/controls/visible at /h",
      "1 /a <- \"x\" solve 1 solved /h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls boom(\"x\") evaluations #/properties/h/controls/visible at /h error State key expression failed at #/properties/h/controls/visible",
      "1 /a <- \"x\" solve 2 solved /h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls boom(\"x\") evaluations #/properties/h/controls/visible at /h error State key expression failed at #/properties/h/controls/visible",
      "2 /u <- \"y\" solve 1 solved /h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls boom(\"x\") evaluations #/properties/h/controls/visible at /h error State key expression failed at #/properties/h/controls/visible",
      "3 /a <- \"ok\" solve 1 solved /h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls boom(\"ok\") evaluations #/properties/h/controls/visible at /h",
      "3 /a <- \"ok\" solve 2 solved /h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls none evaluations none"
    ],
    "steps": [
      "load | /h active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}",
      "1 /a <- \"x\" | /h active true visible true readOnly false disabled false | diagnostics {\"status\":\"degraded\",\"cause\":\"expression\",\"commit\":2}",
      "2 /u <- \"y\" | /h active true visible true readOnly false disabled false | diagnostics {\"status\":\"degraded\",\"cause\":\"expression\",\"commit\":3}",
      "3 /a <- \"ok\" | /h active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}"
    ],
    "thrown": [
      "/a <- \"x\" threw State key expression failed at #/properties/h/controls/visible",
      "/u <- \"y\" threw State key expression failed at #/properties/h/controls/visible"
    ]
  },
  "X7": {
    "calls": [
      "load solve 1 0,1,2"
    ],
    "keys": [
      "load solve 1 / #/controls/fields/0/controls/visible; /a #/properties/a/controls/visible; /m #/properties/m/controls/visible"
    ],
    "evaluations": [
      "load solve 1 #/controls/fields/0/controls/visible at /; #/properties/a/controls/visible at /a; #/properties/m/controls/visible at /m"
    ]
  },
  "F6": [
    "load solve 1 /list/0 instance 3 flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} f calls \"a\"",
    "1 /list remove(0) and insert(0, {\"v\":\"a\"}) in one batch solve 1 /list/0 instance undefined flags undefined f calls none",
    "1 /list remove(0) and insert(0, {\"v\":\"a\"}) in one batch solve 2 /list/0 instance 5 flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} f calls \"a\"",
    "3 /u <- \"w\" solve 1 /list/0 instance 5 flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} f calls none"
  ],
  "F7": [
    "load solve 1 #/properties/g/controls/active at /g; #/properties/h/controls/visible at /h; #/properties/t/controls/active at /t",
    "1 /g <- 2 solve 1 #/properties/h/controls/visible at /h; #/properties/t/controls/active at /t",
    "2 /on <- false solve 1 #/properties/g/controls/active at #2; #/properties/h/controls/visible at /h; #/properties/t/controls/active at /t",
    "3 /on <- true solve 1 #/properties/g/controls/active at /g; #/properties/h/controls/visible at /h; #/properties/t/controls/active at /t"
  ],
  "F8": {
    "forms": 181,
    "withStringFlag": []
  },
  "P1 flag": {
    "solves": [
      "load solve 1 solved /x flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls none evaluations #/properties/x/oneOf/1/controls/active at /x",
      "1 /on <- false solve 1 solved /x flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls none evaluations #/properties/x/oneOf/1/controls/active at /x"
    ],
    "layouts": [
      "load solve 1 1 layouts",
      "1 /on <- false solve 1 1 layouts"
    ],
    "steps": [
      "load | /x active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}",
      "1 /on <- false | /x active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}"
    ],
    "values": [
      "load value {\"on\":true,\"x\":\"a\"} output {\"on\":true,\"x\":\"a\"}",
      "1 /on <- false value {\"on\":false,\"x\":\"a\"} output {\"on\":false,\"x\":\"a\"}"
    ],
    "thrown": [],
    "freshThrown": [],
    "freshSolves": [
      "load solve 1 solved /x flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls none evaluations #/properties/x/oneOf/1/controls/active at /x"
    ],
    "final": "/x active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"} | value {\"on\":false,\"x\":\"a\"} output {\"on\":false,\"x\":\"a\"}",
    "fresh": "/x active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"} | value {\"on\":false,\"x\":\"a\"} output {\"on\":false,\"x\":\"a\"}"
  },
  "P1 twin gate in oneOf[0]": {
    "solves": [
      "load solve 1 solved /x flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls t(0) evaluations #/properties/x/oneOf/0/controls/active at /x; #/properties/x/oneOf/1/controls/active at /x",
      "1 /on <- false solve 1 solved /x flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls none evaluations #/properties/x/oneOf/1/controls/active at /x"
    ],
    "layouts": [
      "load solve 1 1 layouts",
      "1 /on <- false solve 1 1 layouts"
    ],
    "steps": [
      "load | /x active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}",
      "1 /on <- false | /x active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}"
    ],
    "values": [
      "load value {\"on\":true,\"x\":\"a\"} output {\"on\":true,\"x\":\"a\"}",
      "1 /on <- false value {\"on\":false,\"x\":\"a\"} output {\"on\":false,\"x\":\"a\"}"
    ],
    "thrown": [],
    "freshThrown": [],
    "freshSolves": [
      "load solve 1 solved /x flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls t(0) evaluations #/properties/x/oneOf/0/controls/active at /x; #/properties/x/oneOf/1/controls/active at /x"
    ],
    "final": "/x active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"} | value {\"on\":false,\"x\":\"a\"} output {\"on\":false,\"x\":\"a\"}",
    "fresh": "/x active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"} | value {\"on\":false,\"x\":\"a\"} output {\"on\":false,\"x\":\"a\"}"
  },
  "P1 formula in oneOf[0]": {
    "solves": [
      "load solve 1 solved /x flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls none evaluations #/properties/x/oneOf/1/controls/active at /x",
      "1 /on <- false solve 1 solved /x flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls none evaluations #/properties/x/oneOf/1/controls/active at /x"
    ],
    "layouts": [
      "load solve 1 1 layouts",
      "1 /on <- false solve 1 1 layouts"
    ],
    "steps": [
      "load | /x active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}",
      "1 /on <- false | /x active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}"
    ],
    "values": [
      "load value {\"on\":true,\"x\":\"a\"} output {\"on\":true,\"x\":\"a\"}",
      "1 /on <- false value {\"on\":false,\"x\":\"a\"} output {\"on\":false,\"x\":\"a\"}"
    ],
    "thrown": [],
    "freshThrown": [],
    "freshSolves": [
      "load solve 1 solved /x flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls none evaluations #/properties/x/oneOf/1/controls/active at /x"
    ],
    "final": "/x active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"} | value {\"on\":false,\"x\":\"a\"} output {\"on\":false,\"x\":\"a\"}",
    "fresh": "/x active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"} | value {\"on\":false,\"x\":\"a\"} output {\"on\":false,\"x\":\"a\"}"
  },
  "P2 flag": {
    "solves": [
      "load solve 1 solved /f flags {\"visible\":false,\"readOnly\":false,\"disabled\":false} /x flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls none evaluations #/properties/f/controls/visible at /f; #/properties/x/oneOf/1/controls/active at /x"
    ],
    "layouts": [
      "load solve 1 1 layouts"
    ],
    "steps": [
      "load | /f active true visible false readOnly false disabled false | /x active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}"
    ],
    "values": [
      "load value {\"on\":true} output {\"on\":true}"
    ],
    "thrown": [],
    "freshThrown": [],
    "freshSolves": [
      "load solve 1 solved /f flags {\"visible\":false,\"readOnly\":false,\"disabled\":false} /x flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls none evaluations #/properties/f/controls/visible at /f; #/properties/x/oneOf/1/controls/active at /x"
    ],
    "final": "/f active true visible false readOnly false disabled false | /x active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"} | value {\"on\":true} output {\"on\":true}",
    "fresh": "/f active true visible false readOnly false disabled false | /x active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"} | value {\"on\":true} output {\"on\":true}"
  },
  "P2 gate": {
    "solves": [
      "load solve 1 solved /f flags none /x flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls none evaluations #/properties/f/controls/active at #2; #/properties/x/oneOf/1/controls/active at /x"
    ],
    "layouts": [
      "load solve 1 1 layouts"
    ],
    "steps": [
      "load | /f not mounted | /x active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}"
    ],
    "values": [
      "load value {\"on\":true} output {\"on\":true}"
    ],
    "thrown": [],
    "freshThrown": [],
    "freshSolves": [
      "load solve 1 solved /f flags none /x flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls none evaluations #/properties/f/controls/active at #2; #/properties/x/oneOf/1/controls/active at /x"
    ],
    "final": "/f not mounted | /x active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"} | value {\"on\":true} output {\"on\":true}",
    "fresh": "/f not mounted | /x active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"} | value {\"on\":true} output {\"on\":true}"
  },
  "P2 formula": {
    "solves": [
      "load solve 1 solved /f flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} /x flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls none evaluations #/properties/f/controls/derived at /f; #/properties/x/oneOf/1/controls/active at /x"
    ],
    "layouts": [
      "load solve 1 1 layouts"
    ],
    "steps": [
      "load | /f active true visible true readOnly false disabled false | /x active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}"
    ],
    "values": [
      "load value {\"on\":true,\"f\":false} output {\"on\":true,\"f\":false}"
    ],
    "thrown": [],
    "freshThrown": [],
    "freshSolves": [
      "load solve 1 solved /f flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} /x flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls none evaluations #/properties/f/controls/derived at /f; #/properties/x/oneOf/1/controls/active at /x"
    ],
    "final": "/f active true visible true readOnly false disabled false | /x active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"} | value {\"on\":true,\"f\":false} output {\"on\":true,\"f\":false}",
    "fresh": "/f active true visible true readOnly false disabled false | /x active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"} | value {\"on\":true,\"f\":false} output {\"on\":true,\"f\":false}"
  },
  "P3 root fields flag": {
    "solves": [
      "load solve 1 solved /c flags none calls none evaluations #/properties/arr/controls/derived at /arr; #/properties/c/controls/active at #3"
    ],
    "layouts": [
      "load solve 1 2 layouts: [1] /arr [\"x\"], /arr/0 \"x\" [2] /arr [\"x\"], /arr/0 \"x\""
    ],
    "steps": [
      "load | /c not mounted | diagnostics {\"status\":\"stable\"}"
    ],
    "values": [
      "load value {\"arr\":[\"x\"]} output {\"arr\":[\"x\"]}"
    ],
    "thrown": [],
    "freshThrown": [],
    "freshSolves": [
      "load solve 1 solved /c flags none calls none evaluations #/properties/arr/controls/derived at /arr; #/properties/c/controls/active at #3"
    ],
    "final": "/c not mounted | diagnostics {\"status\":\"stable\"} | value {\"arr\":[\"x\"]} output {\"arr\":[\"x\"]}",
    "fresh": "/c not mounted | diagnostics {\"status\":\"stable\"} | value {\"arr\":[\"x\"]} output {\"arr\":[\"x\"]}"
  },
  "P3 gate under c": {
    "solves": [
      "load solve 1 solved /c flags none /c/d flags none calls none evaluations #/properties/arr/controls/derived at /arr; #/properties/c/controls/active at #3"
    ],
    "layouts": [
      "load solve 1 2 layouts: [1] /arr [\"x\"], /arr/0 \"x\" [2] /arr [\"x\"], /arr/0 \"x\""
    ],
    "steps": [
      "load | /c not mounted | /c/d not mounted | diagnostics {\"status\":\"stable\"}"
    ],
    "values": [
      "load value {\"arr\":[\"x\"]} output {\"arr\":[\"x\"]}"
    ],
    "thrown": [],
    "freshThrown": [],
    "freshSolves": [
      "load solve 1 solved /c flags none /c/d flags none calls none evaluations #/properties/arr/controls/derived at /arr; #/properties/c/controls/active at #3"
    ],
    "final": "/c not mounted | /c/d not mounted | diagnostics {\"status\":\"stable\"} | value {\"arr\":[\"x\"]} output {\"arr\":[\"x\"]}",
    "fresh": "/c not mounted | /c/d not mounted | diagnostics {\"status\":\"stable\"} | value {\"arr\":[\"x\"]} output {\"arr\":[\"x\"]}"
  },
  "P4 a loop exhausted at load": {
    "solves": [
      "load solve 1 budget /c flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} /d flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} /e flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls none evaluations #/properties/x/controls/derived at /x; #/properties/y/controls/derived at /y"
    ],
    "layouts": [
      "load solve 1 1 layouts"
    ],
    "steps": [
      "load | /c active true visible true readOnly false disabled false | /d active true visible true readOnly false disabled false | /e active true visible true readOnly false disabled false | diagnostics {\"status\":\"degraded\",\"cause\":\"budget\",\"commit\":1,\"exceededBudget\":\"solve\"}"
    ],
    "values": [
      "load value {\"on\":true,\"x\":127,\"y\":128} output {\"on\":true,\"x\":127,\"y\":128}"
    ],
    "thrown": [
      "load threw Settlement budget exceeded at "
    ],
    "freshThrown": [
      "load threw State key expression failed at #/properties/e/controls/visible"
    ],
    "freshSolves": [
      "load solve 1 solved /c flags {\"visible\":false,\"readOnly\":false,\"disabled\":false} /d flags {\"visible\":true,\"readOnly\":true,\"disabled\":false} /e flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls big(127) evaluations #/properties/x/controls/derived at /x; #/properties/y/controls/derived at /y; #/properties/c/controls/visible at /c; #/properties/d/controls/readOnly at /d; #/properties/e/controls/visible at /e error State key expression failed at #/properties/e/controls/visible"
    ],
    "final": "/c active true visible true readOnly false disabled false | /d active true visible true readOnly false disabled false | /e active true visible true readOnly false disabled false | diagnostics {\"status\":\"degraded\",\"cause\":\"budget\",\"commit\":1,\"exceededBudget\":\"solve\"} | value {\"on\":true,\"x\":127,\"y\":128} output {\"on\":true,\"x\":127,\"y\":128}",
    "fresh": "/c active true visible false readOnly false disabled false | /d active true visible true readOnly true disabled false | /e active true visible true readOnly false disabled false | diagnostics {\"status\":\"degraded\",\"cause\":\"expression\",\"commit\":1} | value {\"on\":true,\"x\":127,\"y\":128} output {\"on\":true,\"x\":127,\"y\":128}"
  },
  "P4 a loop that does not diverge at load": {
    "solves": [
      "load solve 1 solved /c flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls none evaluations #/properties/a/controls/derived at /a; #/properties/b/controls/derived at /b; #/properties/c/controls/visible at /c"
    ],
    "layouts": [
      "load solve 1 1 layouts"
    ],
    "steps": [
      "load | /c active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}"
    ],
    "values": [
      "load value {\"a\":0,\"b\":0} output {\"a\":0,\"b\":0}"
    ],
    "thrown": [],
    "freshThrown": [],
    "freshSolves": [
      "load solve 1 solved /c flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls none evaluations #/properties/a/controls/derived at /a; #/properties/b/controls/derived at /b; #/properties/c/controls/visible at /c"
    ],
    "final": "/c active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"} | value {\"a\":0,\"b\":0} output {\"a\":0,\"b\":0}",
    "fresh": "/c active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"} | value {\"a\":0,\"b\":0} output {\"a\":0,\"b\":0}"
  },
  "rebuilt object": {
    "solves": [
      "load solve 1 solved /h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} /i flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls f({\"k\":1}) k({\"k\":2}) evaluations #/properties/d/controls/derived at /d; #/properties/h/controls/visible at /h; #/properties/i/controls/visible at /i",
      "1 /s <- \"a\" solve 1 solved /h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} /i flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls f({\"k\":1}) k({\"k\":2}) evaluations #/properties/d/controls/derived at /d; #/properties/h/controls/visible at /h; #/properties/i/controls/visible at /i",
      "2 /s <- \"b\" solve 1 solved /h flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} /i flags {\"visible\":true,\"readOnly\":false,\"disabled\":false} calls f({\"k\":1}) evaluations #/properties/d/controls/derived at /d; #/properties/h/controls/visible at /h"
    ],
    "steps": [
      "load | /d active true visible true readOnly false disabled false | /h active true visible true readOnly false disabled false | /i active true visible true readOnly false disabled false | /o active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}",
      "1 /s <- \"a\" | /d active true visible true readOnly false disabled false | /h active true visible true readOnly false disabled false | /i active true visible true readOnly false disabled false | /o active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}",
      "2 /s <- \"b\" | /d active true visible true readOnly false disabled false | /h active true visible true readOnly false disabled false | /i active true visible true readOnly false disabled false | /o active true visible true readOnly false disabled false | diagnostics {\"status\":\"stable\"}"
    ],
    "values": [
      "load value {\"d\":{\"k\":1},\"o\":{\"k\":2}} output {\"d\":{\"k\":1},\"o\":{\"k\":2}}",
      "1 /s <- \"a\" value {\"s\":\"a\",\"d\":{\"k\":1},\"o\":{\"k\":2}} output {\"s\":\"a\",\"d\":{\"k\":1},\"o\":{\"k\":2}}",
      "2 /s <- \"b\" value {\"s\":\"b\",\"d\":{\"k\":1},\"o\":{\"k\":2}} output {\"s\":\"b\",\"d\":{\"k\":1},\"o\":{\"k\":2}}"
    ],
    "events": [
      "/s <- \"a\":",
      "/s <- \"b\":"
    ]
  }
};
