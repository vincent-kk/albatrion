// Facts of scenes N1 to N9 on the present code (544b08ba1), read from a run of viewScenes.test.ts.
// A model value is written as JSON, `undefined` spelled out; a reading as `#instance parent p output o localOutput l`.

/** Facts by scene label, each by `<step> solve <n>`; N2 counts the not live frames per scene and pointer. */
export const PRESENT_FACTS: Readonly<Record<string, unknown>> = {
  "N1": {
    "load solve 1": {
      "readings": {
        "/box": "#2 parent 0 output {\"a\":\"a\",\"b\":\"b\"} localOutput {\"a\":\"a\",\"b\":\"b\"}",
        "/box/a": "#3 parent 2 output \"a\" localOutput \"a\"",
        "/box/b": "#4 parent 2 output \"b\" localOutput \"b\""
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created ",
        "created /k",
        "created /box",
        "created /box/a",
        "created /box/b"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/box",
        "/box/a",
        "/box/b"
      ]
    },
    "1 /k <- 1 solve 1": {
      "readings": {
        "/box": "#2 parent 0 output undefined localOutput undefined",
        "/box/a": "absent",
        "/box/b": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/box/a",
        "/box/b"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/box",
        "/box/a",
        "/box/b"
      ]
    },
    "2 /k <- 0 solve 1": {
      "readings": {
        "/box": "#2 parent 0 output {\"a\":\"a\",\"b\":\"b\"} localOutput {\"a\":\"a\",\"b\":\"b\"}",
        "/box/a": "#5 parent 2 output \"a\" localOutput \"a\"",
        "/box/b": "#6 parent 2 output \"b\" localOutput \"b\""
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created /box/a",
        "created /box/b"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/box",
        "/box/a",
        "/box/b"
      ]
    }
  },
  "N2": {
    "facts x7 the gate on the defaulted child /p/z": 2,
    "scene 2 middle property gated off and on /o/b": 1
  },
  "N3": {
    "load solve 1": {
      "readings": {
        "/d": "#2 parent 0 output {\"p\":1,\"q\":2,\"x\":101} localOutput {\"p\":1,\"q\":2,\"x\":101}",
        "/d/p": "#3 parent 2 output 1 localOutput 1",
        "/d/q": "#4 parent 2 output 2 localOutput 2",
        "/d/x": "#5 parent 2 output 101 localOutput 101"
      },
      "derivedAdvance": [
        "/d value {\"p\":1,\"q\":2}",
        "/d/x value 101"
      ],
      "lineageAdvances": [
        "created ",
        "created /src",
        "created /d",
        "created /d/p",
        "created /d/q",
        "created /d/x"
      ],
      "overwrittenFrames": [
        "/d/p",
        "/d/q",
        "/d/x"
      ],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/d",
        "/d/p",
        "/d/q",
        "/d/x"
      ]
    },
    "1 /src <- 5 solve 1": {
      "readings": {
        "/d": "#2 parent 0 output {\"p\":5,\"q\":6,\"x\":105} localOutput {\"p\":5,\"q\":6,\"x\":105}",
        "/d/p": "#3 parent 2 output 5 localOutput 5",
        "/d/q": "#4 parent 2 output 6 localOutput 6",
        "/d/x": "#5 parent 2 output 105 localOutput 105"
      },
      "derivedAdvance": [
        "/d value {\"p\":5,\"q\":6}",
        "/d/x value 105"
      ],
      "lineageAdvances": [],
      "overwrittenFrames": [
        "/d/p",
        "/d/q",
        "/d/x"
      ],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/d",
        "/d/p",
        "/d/q",
        "/d/x"
      ]
    }
  },
  "N4": {
    "load solve 1": {
      "readings": {
        "/d": "#2 parent 0 output {\"p\":1,\"q\":2,\"x\":101} localOutput {\"p\":1,\"q\":2,\"x\":101}",
        "/d/p": "#3 parent 2 output 1 localOutput 1",
        "/d/q": "#4 parent 2 output 2 localOutput 2",
        "/d/x": "#5 parent 2 output 101 localOutput 101"
      },
      "derivedAdvance": [
        "/d value {\"p\":1,\"q\":2}",
        "/d/x value 101"
      ],
      "lineageAdvances": [
        "created ",
        "created /src",
        "created /d",
        "created /d/p",
        "created /d/q",
        "created /d/x"
      ],
      "overwrittenFrames": [
        "/d/p",
        "/d/q",
        "/d/x"
      ],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/d",
        "/d/p",
        "/d/q",
        "/d/x"
      ]
    },
    "1 /src <- 5 option 4 solve 1": {
      "readings": {
        "/d": "#2 parent 0 output {\"p\":1,\"q\":2,\"x\":101} localOutput {\"p\":1,\"q\":2,\"x\":101}",
        "/d/p": "#3 parent 2 output 1 localOutput 1",
        "/d/q": "#4 parent 2 output 2 localOutput 2",
        "/d/x": "#5 parent 2 output 101 localOutput 101"
      },
      "derivedAdvance": [
        "/d key {\"declaration\":\"#/properties/d/controls/derived\",\"inputs\":[5]}"
      ],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/d",
        "/d/p",
        "/d/q",
        "/d/x"
      ]
    },
    "2 /src <- 6 option 4 solve 1": {
      "readings": {
        "/d": "#2 parent 0 output {\"p\":1,\"q\":2,\"x\":101} localOutput {\"p\":1,\"q\":2,\"x\":101}",
        "/d/p": "#3 parent 2 output 1 localOutput 1",
        "/d/q": "#4 parent 2 output 2 localOutput 2",
        "/d/x": "#5 parent 2 output 101 localOutput 101"
      },
      "derivedAdvance": [
        "/d key {\"declaration\":\"#/properties/d/controls/derived\",\"inputs\":[6]}"
      ],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/d",
        "/d/p",
        "/d/q",
        "/d/x"
      ]
    }
  },
  "N5": {
    "load solve 1": {
      "readings": {
        "/g1": "#3 parent 0 output 2 localOutput 2",
        "/g2": "#4 parent 0 output 3 localOutput 3"
      },
      "derivedAdvance": [
        "/g1 value 2",
        "/g2 value 3"
      ],
      "lineageAdvances": [
        "created ",
        "created /on",
        "created /src",
        "created /g1",
        "created /g2"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/g1",
        "/g2"
      ]
    },
    "1 /on <- false solve 1": {
      "readings": {
        "/g1": "absent",
        "/g2": "absent"
      },
      "derivedAdvance": [
        "/g1 key undefined",
        "/g2 key undefined"
      ],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/g1",
        "/g2"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/g1",
        "/g2"
      ]
    }
  },
  "N6": {
    "load solve 1": {
      "readings": {
        "/a": "#1 parent 0 output \"a\" localOutput \"a\"",
        "/b": "#2 parent 0 output \"b\" localOutput \"b\"",
        "/c": "#3 parent 0 output \"c\" localOutput \"c\"",
        "/list/0": "#5 parent 4 output \"x\" localOutput \"x\"",
        "/list/1": "#6 parent 4 output \"y\" localOutput \"y\"",
        "/list/2": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created ",
        "created /a",
        "created /b",
        "created /c",
        "created /list",
        "created /list/0",
        "created /list/1",
        "created /copyA",
        "created /copyC",
        "created /u"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [
        "#/properties/a/controls/injectTo at /a",
        "#/properties/c/controls/injectTo at /c"
      ],
      "resets": [
        "#/properties/b/controls/resetInteraction at /b",
        "#/properties/list/items/controls/resetInteraction at /list/0",
        "#/properties/list/items/controls/resetInteraction at /list/1"
      ],
      "computedAtStart": [
        "/a",
        "/b",
        "/c",
        "/list/0",
        "/list/1"
      ]
    },
    "load solve 2": {
      "readings": {
        "/a": "#1 parent 0 output \"a\" localOutput \"a\"",
        "/b": "#2 parent 0 output \"b\" localOutput \"b\"",
        "/c": "#3 parent 0 output \"c\" localOutput \"c\"",
        "/list/0": "#5 parent 4 output \"x\" localOutput \"x\"",
        "/list/1": "#6 parent 4 output \"y\" localOutput \"y\"",
        "/list/2": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [
        "#/properties/a/controls/injectTo at /a",
        "#/properties/c/controls/injectTo at /c"
      ],
      "resets": [
        "#/properties/b/controls/resetInteraction at /b",
        "#/properties/list/items/controls/resetInteraction at /list/0",
        "#/properties/list/items/controls/resetInteraction at /list/1"
      ],
      "computedAtStart": []
    },
    "1 /u <- \"unrelated\" solve 1": {
      "readings": {
        "/a": "#1 parent 0 output \"a\" localOutput \"a\"",
        "/b": "#2 parent 0 output \"b\" localOutput \"b\"",
        "/c": "#3 parent 0 output \"c\" localOutput \"c\"",
        "/list/0": "#5 parent 4 output \"x\" localOutput \"x\"",
        "/list/1": "#6 parent 4 output \"y\" localOutput \"y\"",
        "/list/2": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [
        "#/properties/a/controls/injectTo at /a",
        "#/properties/c/controls/injectTo at /c"
      ],
      "resets": [
        "#/properties/b/controls/resetInteraction at /b",
        "#/properties/list/items/controls/resetInteraction at /list/0",
        "#/properties/list/items/controls/resetInteraction at /list/1"
      ],
      "computedAtStart": []
    },
    "2 /list insert(0, \"w\") solve 1": {
      "readings": {
        "/a": "#1 parent 0 output \"a\" localOutput \"a\"",
        "/b": "#2 parent 0 output \"b\" localOutput \"b\"",
        "/c": "#3 parent 0 output \"c\" localOutput \"c\"",
        "/list/0": "#10 parent 4 output \"w\" localOutput \"w\"",
        "/list/1": "#5 parent 4 output \"x\" localOutput \"x\"",
        "/list/2": "#6 parent 4 output \"y\" localOutput \"y\""
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created /list/0"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [
        "#/properties/a/controls/injectTo at /a",
        "#/properties/c/controls/injectTo at /c"
      ],
      "resets": [
        "#/properties/b/controls/resetInteraction at /b",
        "#/properties/list/items/controls/resetInteraction at /list/0",
        "#/properties/list/items/controls/resetInteraction at /list/1",
        "#/properties/list/items/controls/resetInteraction at /list/2"
      ],
      "computedAtStart": [
        "/list/0",
        "/list/1",
        "/list/2"
      ]
    }
  },
  "N7": {
    "load solve 1": {
      "readings": {
        "/host": "#2 parent 0 output {\"k\":\"a\"} localOutput {\"k\":\"a\"}",
        "/host/k": "#3 parent 2 output \"a\" localOutput \"a\"",
        "/u": "#4 parent 0 output undefined localOutput undefined"
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created ",
        "created /on",
        "created /host",
        "created /host/k",
        "created /u"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/host",
        "/host/k",
        "/u"
      ]
    },
    "1 /on <- true solve 1": {
      "readings": {
        "/host": "#2 parent 0 output {\"k\":\"a\"} localOutput {\"k\":\"a\"} terminal",
        "/host/k": "absent",
        "/u": "#4 parent 0 output undefined localOutput undefined"
      },
      "derivedAdvance": [],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/host",
        "/host/k"
      ]
    },
    "2 /u <- \"unrelated\" solve 1": {
      "readings": {
        "/host": "#2 parent 0 output {\"k\":\"a\"} localOutput {\"k\":\"a\"}",
        "/host/k": "absent",
        "/u": "#4 parent 0 output \"unrelated\" localOutput \"unrelated\""
      },
      "derivedAdvance": [],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/host",
        "/host/k",
        "/u"
      ]
    }
  },
  "N8": {
    "load solve 1": {
      "readings": {
        "/list": "#1 parent 0 output [\"a\",null,null,\"b\"] localOutput [\"a\",null,null,\"b\"]",
        "/list/1": "#3 parent 1 output null localOutput null",
        "/list/2": "#4 parent 1 output null localOutput null",
        "/list/3": "#5 parent 1 output \"b\" localOutput \"b\""
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created ",
        "created /list",
        "created /list/0",
        "created /list/1",
        "created /list/2",
        "created /list/3",
        "created /list/4",
        "created /list/5"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/list",
        "/list/1",
        "/list/2",
        "/list/3"
      ]
    },
    "1 /list/3 <- undefined solve 1": {
      "readings": {
        "/list": "#1 parent 0 output [\"a\"] localOutput [\"a\"]",
        "/list/1": "#3 parent 1 output undefined localOutput undefined",
        "/list/2": "#4 parent 1 output undefined localOutput undefined",
        "/list/3": "#5 parent 1 output undefined localOutput undefined"
      },
      "derivedAdvance": [],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/list",
        "/list/1",
        "/list/2",
        "/list/3"
      ]
    }
  },
  "N9": {
    "load solve 1": {
      "readings": {
        "/host": "#1 parent 0 output undefined localOutput undefined",
        "/host/x": "#2 parent 1 output undefined localOutput undefined"
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created ",
        "created /host",
        "created /host/x"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/host",
        "/host/x"
      ]
    },
    "1 /host/x <- \"v\" solve 1": {
      "readings": {
        "/host": "#1 parent 0 output {\"x\":\"v\"} localOutput {\"x\":\"v\"}",
        "/host/x": "#2 parent 1 output \"v\" localOutput \"v\""
      },
      "derivedAdvance": [],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/host",
        "/host/x"
      ]
    },
    "2 /host/x <- \"\" solve 1": {
      "readings": {
        "/host": "#1 parent 0 output undefined localOutput undefined",
        "/host/x": "#2 parent 1 output undefined localOutput undefined"
      },
      "derivedAdvance": [],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/host",
        "/host/x"
      ]
    }
  }
};
