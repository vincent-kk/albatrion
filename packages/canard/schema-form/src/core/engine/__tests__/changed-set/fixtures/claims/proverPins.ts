// Facts of the prover's section 8 scenes and their variants on the present code (6d0b16593), read from a run of proverScenes.test.ts.

/** Observed facts by scene. */
export const PROVER_FACTS: Readonly<Record<string, unknown>> = {
  "1": {
    "load solve 1": {
      "layouts": 1,
      "readings": {
        "/on": "#1 parent 0 output true localOutput true",
        "/a": "#2 parent 0 output \"x\" localOutput \"x\"",
        "/d": "#3 parent 0 output \"x\" localOutput \"x\""
      },
      "derivedAdvance": [
        "/d value \"x\""
      ],
      "lineageAdvances": [
        "created ",
        "created /on",
        "created /a",
        "created /d"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/on",
        "/a",
        "/d"
      ],
      "registerTargetsAtStart": [
        "/d"
      ],
      "evaluations": [
        "/d changed true isFormula true"
      ],
      "replays": [],
      "detail": [
        "/on frame live true canAllocate true overwritten false",
        "/a frame live true canAllocate true overwritten false",
        "/d register isFormula true value \"x\" error false",
        "/d settings.derived \"#/allOf/0/properties/d/controls/derived\"",
        "/d frame live true canAllocate true overwritten false",
        "sameComputation #/allOf/0/properties/d/controls/derived false; previous none; result keys -",
        "loadTypes ,/on,/a,/d",
        "journal.entered ,/on,/a,/d"
      ]
    },
    "1 /on <- false solve 1": {
      "layouts": 1,
      "readings": {
        "/on": "#1 parent 0 output false localOutput false",
        "/a": "#2 parent 0 output \"x\" localOutput \"x\"",
        "/d": "#3 parent 0 output \"x\" localOutput \"x\""
      },
      "derivedAdvance": [
        "/d key undefined"
      ],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/on",
        "/a",
        "/d"
      ],
      "registerTargetsAtStart": [
        "/d"
      ],
      "evaluations": [
        "/d changed false isFormula none"
      ],
      "replays": [],
      "detail": [
        "/on new reading; content value,localOutput,output; identity only types,rank,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/on frame live true canAllocate true overwritten false",
        "/a reading kept",
        "/a frame live true canAllocate true overwritten false",
        "/d new reading; content selectedDeclarationIds,settings; identity only types,rank,flags,injectDeclarations,context,departure",
        "/d frame live true canAllocate true overwritten false"
      ]
    }
  },
  "2": {
    "load solve 1": {
      "layouts": 1,
      "readings": {
        "/a": "#1 parent 0 output 1 localOutput 1",
        "/d": "#2 parent 0 output 1 localOutput 1",
        "/b": "#3 parent 0 output 0 localOutput 0"
      },
      "derivedAdvance": [
        "/d key {\"declaration\":\"#/properties/d/controls/derived\",\"inputs\":[1]}"
      ],
      "lineageAdvances": [
        "created ",
        "created /a",
        "created /d",
        "created /b"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/a",
        "/d",
        "/b"
      ],
      "registerTargetsAtStart": [
        "/d"
      ],
      "evaluations": [
        "/d changed true isFormula false"
      ],
      "replays": [],
      "detail": [
        "/a frame live true canAllocate true overwritten false",
        "/d register isFormula false value 1 error false",
        "/d settings.derived \"#/properties/d/controls/derived\"",
        "/d frame live true canAllocate true overwritten false",
        "/b frame live true canAllocate true overwritten false",
        "sameComputation #/properties/d/controls/derived false; previous none; result keys -",
        "loadTypes ,/a,/d,/b",
        "journal.entered ,/a,/d,/b"
      ]
    },
    "1 /b <- 1 solve 1": {
      "layouts": 1,
      "readings": {
        "/a": "#1 parent 0 output 1 localOutput 1",
        "/d": "#2 parent 0 output 1 localOutput 1",
        "/b": "#3 parent 0 output 1 localOutput 1"
      },
      "derivedAdvance": [],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/b"
      ],
      "registerTargetsAtStart": [],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/a reading kept",
        "/a frame live true canAllocate true overwritten false",
        "/d register isFormula false value 1 error false",
        "/d settings.derived \"#/properties/d/controls/derived\"",
        "/d reading kept",
        "/d frame live true canAllocate true overwritten false",
        "/b new reading; content value,localOutput,output; identity only types,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/b frame live true canAllocate true overwritten false"
      ]
    }
  },
  "3": {
    "load solve 1": {
      "layouts": 1,
      "readings": {
        "/flip": "#1 parent 0 output false localOutput false",
        "/d": "#2 parent 0 output {\"a\":1,\"b\":2} localOutput {\"a\":1,\"b\":2}",
        "/d/a": "#3 parent 2 output 1 localOutput 1",
        "/d/b": "#4 parent 2 output 2 localOutput 2"
      },
      "derivedAdvance": [
        "/d value {\"a\":1,\"b\":2}"
      ],
      "lineageAdvances": [
        "created ",
        "created /flip",
        "created /d",
        "created /d/a",
        "created /d/b"
      ],
      "overwrittenFrames": [
        "/d/a",
        "/d/b"
      ],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/flip",
        "/d",
        "/d/a",
        "/d/b"
      ],
      "registerTargetsAtStart": [
        "/d"
      ],
      "evaluations": [
        "/d changed true isFormula true"
      ],
      "replays": [],
      "detail": [
        "/flip frame live true canAllocate true overwritten false",
        "/d register isFormula true value {\"a\":1,\"b\":2} error false",
        "/d settings.derived \"#/properties/d/controls/derived\"",
        "/d value keys a,b",
        "/d frame live true canAllocate true overwritten false",
        "/d/a frame live true canAllocate true overwritten true",
        "/d/b frame live true canAllocate true overwritten true",
        "sameComputation #/properties/d/controls/derived false; previous none; result keys a,b",
        "loadTypes ,/flip,/d,/d/a,/d/b",
        "journal.entered ,/flip,/d,/d/a,/d/b"
      ]
    },
    "1 /flip <- true solve 1": {
      "layouts": 1,
      "readings": {
        "/flip": "#1 parent 0 output true localOutput true",
        "/d": "#2 parent 0 output {\"a\":1,\"b\":2} localOutput {\"a\":1,\"b\":2}",
        "/d/a": "#3 parent 2 output 1 localOutput 1",
        "/d/b": "#4 parent 2 output 2 localOutput 2"
      },
      "derivedAdvance": [
        "/d value {\"a\":1,\"b\":2}"
      ],
      "lineageAdvances": [],
      "overwrittenFrames": [
        "/d/a",
        "/d/b"
      ],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/flip",
        "/d",
        "/d/a",
        "/d/b"
      ],
      "registerTargetsAtStart": [
        "/d"
      ],
      "evaluations": [
        "/d changed true isFormula true"
      ],
      "replays": [],
      "detail": [
        "/flip new reading; content value,localOutput,output; identity only types,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/flip frame live true canAllocate true overwritten false",
        "/d register isFormula true value {\"a\":1,\"b\":2} error false",
        "/d settings.derived \"#/properties/d/controls/derived\"",
        "/d value keys a,b",
        "/d new reading; content -; identity only types,selectedDeclarationIds,settings,value,localOutput,flags,output,injectDeclarations,context,departure",
        "/d frame live true canAllocate true overwritten false",
        "/d/a reading kept",
        "/d/a frame live true canAllocate true overwritten true",
        "/d/b reading kept",
        "/d/b frame live true canAllocate true overwritten true",
        "sameComputation #/properties/d/controls/derived false; previous none; result keys a,b"
      ]
    }
  },
  "4": {
    "load solve 1": {
      "layouts": 2,
      "readings": {
        "/n": "#1 parent 0 output 0 localOutput 0",
        "/x": "#2 parent 0 output 0 localOutput 0",
        "/y": "#3 parent 0 output 0 localOutput 0",
        "/list": "#4 parent 0 output [1] localOutput [1]",
        "/list/1": "absent",
        "/list/2": "absent"
      },
      "derivedAdvance": [
        "/x value 0",
        "/y value 0",
        "/list value [1]"
      ],
      "lineageAdvances": [
        "created ",
        "created /n",
        "created /x",
        "created /y",
        "created /list",
        "created /list/0"
      ],
      "overwrittenFrames": [
        "/list/0"
      ],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/n",
        "/x",
        "/y",
        "/list"
      ],
      "registerTargetsAtStart": [
        "/x",
        "/y",
        "/list"
      ],
      "evaluations": [
        "/x changed true isFormula true",
        "/y changed true isFormula true",
        "/x changed true isFormula true",
        "/y changed false isFormula true",
        "/x changed false isFormula true",
        "/y changed false isFormula true",
        "/list changed true isFormula true",
        "/list changed true isFormula true"
      ],
      "replays": [
        "/x,/y replayed false"
      ],
      "detail": [
        "/n frame live true canAllocate true overwritten false",
        "/x register isFormula true value 0 error false",
        "/x settings.derived \"#/properties/x/controls/derived\"",
        "/x frame live true canAllocate true overwritten false",
        "/y register isFormula true value 0 error false",
        "/y settings.derived \"#/properties/y/controls/derived\"",
        "/y frame live true canAllocate true overwritten false",
        "/list register isFormula true value [1] error false",
        "/list settings.derived \"#/properties/list/controls/derived\"",
        "/list frame live true canAllocate true overwritten false",
        "/list/1 lifetimes none",
        "/list/2 lifetimes none",
        "sameComputation #/properties/x/controls/derived false; previous none; result keys -",
        "sameComputation #/properties/y/controls/derived false; previous none; result keys -",
        "sameComputation #/properties/x/controls/derived false; previous keys -; result keys -",
        "sameComputation #/properties/y/controls/derived true; previous keys -; result keys -",
        "sameComputation #/properties/x/controls/derived true; previous keys -; result keys -",
        "sameComputation #/properties/y/controls/derived true; previous keys -; result keys -",
        "sameComputation #/properties/list/controls/derived false; previous none; result keys -",
        "sameComputation #/properties/list/controls/derived false; previous none; result keys -",
        "loadTypes ,/n,/x,/y,/list,/list/0",
        "journal.entered ,/n,/x,/y,/list,/list/0"
      ]
    },
    "1 /n <- 2 solve 1": {
      "layouts": 2,
      "readings": {
        "/n": "#1 parent 0 output 2 localOutput 2",
        "/x": "#2 parent 0 output 0 localOutput 0",
        "/y": "#3 parent 0 output 0 localOutput 0",
        "/list": "#4 parent 0 output [1,2,3] localOutput [1,2,3]",
        "/list/1": "#6 parent 4 output 2 localOutput 2",
        "/list/2": "#7 parent 4 output 3 localOutput 3"
      },
      "derivedAdvance": [
        "/y key {\"declaration\":\"#/properties/y/controls/derived\",\"inputs\":[0,2]}",
        "/list value [1,2,3]"
      ],
      "lineageAdvances": [
        "created /list/1",
        "created /list/2"
      ],
      "overwrittenFrames": [
        "/list/0",
        "/list/1",
        "/list/2"
      ],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/n",
        "/x",
        "/y",
        "/list",
        "/list/1",
        "/list/2"
      ],
      "registerTargetsAtStart": [
        "/x",
        "/y",
        "/list"
      ],
      "evaluations": [
        "/x changed true isFormula false",
        "/y changed true isFormula true",
        "/x changed false isFormula false",
        "/y changed false isFormula true",
        "/list changed true isFormula true",
        "/list changed true isFormula true"
      ],
      "replays": [
        "/x,/y replayed false",
        "/x,/y replayed false"
      ],
      "detail": [
        "/n new reading; content value,localOutput,output; identity only types,rank,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/n frame live true canAllocate true overwritten false",
        "/x register isFormula false value 0 error false",
        "/x settings.derived \"#/properties/x/controls/derived\"",
        "/x reading kept",
        "/x frame live true canAllocate true overwritten false",
        "/y register isFormula true value 0 error false",
        "/y settings.derived \"#/properties/y/controls/derived\"",
        "/y reading kept",
        "/y frame live true canAllocate true overwritten false",
        "/list register isFormula true value [1,2,3] error false",
        "/list settings.derived \"#/properties/list/controls/derived\"",
        "/list new reading; content value,localOutput,output; identity only types,rank,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/list frame live true canAllocate true overwritten false",
        "/list/1 frame live true canAllocate true overwritten true",
        "/list/2 frame live true canAllocate true overwritten true",
        "sameComputation #/properties/x/controls/derived false; previous none; result keys -",
        "sameComputation #/properties/x/controls/derived false; previous keys -; result keys -",
        "sameComputation #/properties/y/controls/derived false; previous none; result keys -",
        "sameComputation #/properties/x/controls/derived true; previous keys -; result keys -",
        "sameComputation #/properties/x/controls/derived true; previous keys -; result keys -",
        "sameComputation #/properties/y/controls/derived true; previous keys -; result keys -",
        "sameComputation #/properties/list/controls/derived false; previous none; result keys -",
        "sameComputation #/properties/list/controls/derived false; previous none; result keys -",
        "journal.entered /list/1,/list/2"
      ]
    },
    "2 /n <- 0 solve 1": {
      "layouts": 1,
      "readings": {
        "/n": "#1 parent 0 output 0 localOutput 0",
        "/x": "#2 parent 0 output 0 localOutput 0",
        "/y": "#3 parent 0 output 0 localOutput 0",
        "/list": "#4 parent 0 output [1] localOutput [1]",
        "/list/1": "absent",
        "/list/2": "absent"
      },
      "derivedAdvance": [
        "/y key {\"declaration\":\"#/properties/y/controls/derived\",\"inputs\":[0,0]}",
        "/list value [1]"
      ],
      "lineageAdvances": [],
      "overwrittenFrames": [
        "/list/0",
        "/list/1",
        "/list/2"
      ],
      "notLiveFrames": [
        "/list/1",
        "/list/2"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/n",
        "/x",
        "/y",
        "/list",
        "/list/1",
        "/list/2"
      ],
      "registerTargetsAtStart": [
        "/x",
        "/y",
        "/list"
      ],
      "evaluations": [
        "/x changed true isFormula false",
        "/y changed true isFormula true",
        "/x changed false isFormula false",
        "/y changed false isFormula true",
        "/list changed true isFormula true"
      ],
      "replays": [
        "/x,/y replayed false"
      ],
      "detail": [
        "/n new reading; content value,localOutput,output; identity only types,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/n frame live true canAllocate true overwritten false",
        "/x register isFormula false value 0 error false",
        "/x settings.derived \"#/properties/x/controls/derived\"",
        "/x reading kept",
        "/x frame live true canAllocate true overwritten false",
        "/y register isFormula true value 0 error false",
        "/y settings.derived \"#/properties/y/controls/derived\"",
        "/y reading kept",
        "/y frame live true canAllocate true overwritten false",
        "/list register isFormula true value [1] error false",
        "/list settings.derived \"#/properties/list/controls/derived\"",
        "/list new reading; content value,localOutput,output; identity only types,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/list frame live true canAllocate true overwritten false",
        "/list/1 lifetimes none",
        "/list/1 frame live false canAllocate true overwritten true",
        "/list/2 lifetimes none",
        "/list/2 frame live false canAllocate true overwritten true",
        "sameComputation #/properties/x/controls/derived false; previous none; result keys -",
        "sameComputation #/properties/x/controls/derived true; previous keys -; result keys -",
        "sameComputation #/properties/y/controls/derived false; previous none; result keys -",
        "sameComputation #/properties/x/controls/derived true; previous keys -; result keys -",
        "sameComputation #/properties/x/controls/derived true; previous keys -; result keys -",
        "sameComputation #/properties/y/controls/derived true; previous keys -; result keys -",
        "sameComputation #/properties/list/controls/derived false; previous none; result keys -",
        "departed #6 at /list/1",
        "departed #7 at /list/2",
        "journal.departed /list/1,/list/2"
      ]
    }
  },
  "5": {
    "load solve 1": {
      "layouts": 1,
      "readings": {
        "/node": "#3 parent 0 output undefined localOutput undefined",
        "/node/tag": "#4 parent 3 output undefined localOutput undefined",
        "/node/next": "absent",
        "/node/next/tag": "absent",
        "/node/next/next": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created ",
        "created /on",
        "created /other",
        "created /node",
        "created /node/tag",
        "created /node/next"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/node/next",
        "/node/next/tag",
        "/node/next/next"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/node",
        "/node/tag",
        "/node/next",
        "/node/next/tag",
        "/node/next/next"
      ],
      "registerTargetsAtStart": [
        "/node",
        "/node/tag",
        "/node/next",
        "/node/next/tag",
        "/node/next/next"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/node value keys ",
        "/node frame live true canAllocate true overwritten false",
        "/node/tag frame live true canAllocate true overwritten false",
        "/node/next lifetimes none",
        "/node/next frame live false canAllocate true overwritten false",
        "/node/next/tag lifetimes none",
        "/node/next/tag frame live false canAllocate false overwritten false",
        "/node/next/next lifetimes none",
        "/node/next/next frame live false canAllocate false overwritten false",
        "loadTypes ,/on,/other,/node,/node/tag,/node/next,/node/next/tag,/node/next/next",
        "journal.entered ,/on,/other,/node,/node/tag"
      ]
    },
    "1 /node/tag <- \"x\" solve 1": {
      "layouts": 1,
      "readings": {
        "/node": "#3 parent 0 output {\"tag\":\"x\"} localOutput {\"tag\":\"x\"}",
        "/node/tag": "#4 parent 3 output \"x\" localOutput \"x\"",
        "/node/next": "#6 parent 3 output undefined localOutput undefined",
        "/node/next/tag": "#7 parent 6 output undefined localOutput undefined",
        "/node/next/next": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created /node/next",
        "created /node/next/tag",
        "created /node/next/next"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/node/next/next"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/node",
        "/node/tag",
        "/node/next",
        "/node/next/tag",
        "/node/next/next"
      ],
      "registerTargetsAtStart": [
        "/node/next",
        "/node/next/tag",
        "/node/next/next"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/node value keys tag",
        "/node new reading; content value,localOutput,output; identity only types,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/node frame live true canAllocate true overwritten false",
        "/node/tag new reading; content value,localOutput,output; identity only types,rank,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/node/tag frame live true canAllocate true overwritten false",
        "/node/next value keys ",
        "/node/next frame live true canAllocate true overwritten false",
        "/node/next/tag frame live true canAllocate true overwritten false",
        "/node/next/next lifetimes none",
        "/node/next/next frame live false canAllocate true overwritten false",
        "journal.entered /node/next,/node/next/tag"
      ]
    },
    "2 /other <- 1 solve 1": {
      "layouts": 1,
      "readings": {
        "/node": "#3 parent 0 output {\"tag\":\"x\"} localOutput {\"tag\":\"x\"}",
        "/node/tag": "#4 parent 3 output \"x\" localOutput \"x\"",
        "/node/next": "#6 parent 3 output undefined localOutput undefined",
        "/node/next/tag": "#7 parent 6 output undefined localOutput undefined",
        "/node/next/next": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created /node/next/next"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/node/next/next"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/node",
        "/node/tag",
        "/node/next",
        "/node/next/tag",
        "/node/next/next"
      ],
      "registerTargetsAtStart": [],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/node value keys tag",
        "/node new reading; content -; identity only types,selectedDeclarationIds,settings,value,localOutput,flags,output,injectDeclarations,context,departure",
        "/node frame live true canAllocate true overwritten false",
        "/node/tag reading kept",
        "/node/tag frame live true canAllocate true overwritten false",
        "/node/next value keys ",
        "/node/next new reading; content -; identity only types,rank,selectedDeclarationIds,settings,value,flags,injectDeclarations,context,departure",
        "/node/next frame live true canAllocate true overwritten false",
        "/node/next/tag reading kept",
        "/node/next/tag frame live true canAllocate true overwritten false",
        "/node/next/next lifetimes none",
        "/node/next/next frame live false canAllocate true overwritten false"
      ]
    }
  },
  "6": {
    "load solve 1": {
      "layouts": 1,
      "readings": {
        "/m": "#2 parent 0 output {\"0\":\"a\"} localOutput {\"0\":\"a\"}",
        "/m/0": "#3 parent 2 output \"a\" localOutput \"a\""
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created ",
        "created /k",
        "created /m",
        "created /m/0"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/m",
        "/m/0"
      ],
      "registerTargetsAtStart": [
        "/m/0"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/m value keys 0",
        "/m frame live true canAllocate true overwritten false",
        "/m/0 frame live true canAllocate true overwritten false",
        "loadTypes ,/k,/m,/m/0",
        "journal.entered ,/k,/m,/m/0"
      ]
    },
    "1 /m <- [\"b\"] solve 1": {
      "layouts": 1,
      "readings": {
        "/m": "#2 parent 0 output [\"b\"] localOutput [\"b\"]",
        "/m/0": "#4 parent 2 output \"b\" localOutput \"b\""
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created /m/0"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/m/0"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/m",
        "/m/0"
      ],
      "registerTargetsAtStart": [
        "/m/0"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/m new reading; content isArrayBranch,layoutSource,value,localOutput,output; identity only types,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/m frame live true canAllocate true overwritten false",
        "/m/0 frame live false canAllocate true overwritten false",
        "/m/0 frame live true canAllocate true overwritten false",
        "departed #3 at /m/0",
        "journal.entered /m/0",
        "journal.departed /m/0"
      ]
    },
    "2 /k <- 1 solve 1": {
      "layouts": 1,
      "readings": {
        "/m": "#2 parent 0 output [\"b\"] localOutput [\"b\"]",
        "/m/0": "#4 parent 2 output \"b\" localOutput \"b\""
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created /m/0"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/m/0"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/m",
        "/m/0"
      ],
      "registerTargetsAtStart": [
        "/m/0"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/m new reading; content -; identity only types,layoutSource,selectedDeclarationIds,settings,value,localOutput,flags,output,injectDeclarations,context,departure",
        "/m frame live true canAllocate true overwritten false",
        "/m/0 reading kept",
        "/m/0 frame live false canAllocate true overwritten false",
        "/m/0 frame live true canAllocate true overwritten false"
      ]
    },
    "3 /m <- {\"0\":\"c\"} solve 1": {
      "layouts": 1,
      "readings": {
        "/m": "#2 parent 0 output undefined localOutput undefined",
        "/m/0": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created /m/0"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/m/0"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/m",
        "/m/0"
      ],
      "registerTargetsAtStart": [
        "/m/0"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/m value keys ",
        "/m new reading; content layoutSource,value,localOutput,output; identity only types,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/m frame live true canAllocate true overwritten false",
        "/m/0 lifetimes none",
        "/m/0 frame live false canAllocate true overwritten false",
        "departed #4 at /m/0",
        "journal.departed /m/0"
      ]
    },
    "4 /k <- 0 solve 1": {
      "layouts": 1,
      "readings": {
        "/m": "#2 parent 0 output {\"0\":\"c\"} localOutput {\"0\":\"c\"}",
        "/m/0": "#7 parent 2 output \"c\" localOutput \"c\""
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created /m/0"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/m",
        "/m/0"
      ],
      "registerTargetsAtStart": [
        "/m/0"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/m value keys 0",
        "/m new reading; content value,localOutput,output; identity only types,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/m frame live true canAllocate true overwritten false",
        "/m/0 frame live true canAllocate true overwritten false",
        "journal.entered /m/0"
      ]
    }
  },
  "7": {
    "load solve 1": {
      "layouts": 1,
      "readings": {
        "/before": "#2 parent 0 output \"b\" localOutput \"b\"",
        "/host": "#3 parent 0 output {\"k\":\"a\"} localOutput {\"k\":\"a\"} terminal",
        "/host/k": "absent",
        "/after": "#4 parent 0 output \"c\" localOutput \"c\""
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created ",
        "created /on",
        "created /before",
        "created /host",
        "created /after"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/before",
        "/host",
        "/host/k",
        "/after"
      ],
      "registerTargetsAtStart": [
        "/host"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/before frame live true canAllocate true overwritten false",
        "/host value keys k",
        "/host frame live true canAllocate true overwritten false",
        "/host/k lifetimes none",
        "/after frame live true canAllocate true overwritten false",
        "loadTypes ,/on,/before,/host,/after",
        "journal.entered ,/on,/before,/host,/after"
      ]
    },
    "1 /on <- false solve 1": {
      "layouts": 1,
      "readings": {
        "/before": "#2 parent 0 output \"b\" localOutput \"b\"",
        "/host": "#3 parent 0 output {\"k\":\"a\"} localOutput {\"k\":\"a\"}",
        "/host/k": "#5 parent 3 output \"a\" localOutput \"a\"",
        "/after": "#4 parent 0 output \"c\" localOutput \"c\""
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created /host/k"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/host",
        "/host/k"
      ],
      "registerTargetsAtStart": [
        "/host"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/before reading kept",
        "/before frame live true canAllocate true overwritten false",
        "/host value keys k",
        "/host new reading; content effectiveSchema,hasChildLayout,selectedDeclarationIds,context,strategy; identity only types,settings,value,localOutput,flags,output,injectDeclarations,departure",
        "/host frame live true canAllocate true overwritten false",
        "/host/k frame live true canAllocate true overwritten false",
        "/after reading kept",
        "/after frame live true canAllocate true overwritten false",
        "loadTypes /host,/host/k,/after",
        "journal.entered /host/k",
        "journal.moved /after"
      ]
    },
    "2 /on <- true solve 1": {
      "layouts": 1,
      "readings": {
        "/before": "#2 parent 0 output \"b\" localOutput \"b\"",
        "/host": "#3 parent 0 output {\"k\":\"a\"} localOutput {\"k\":\"a\"} terminal",
        "/host/k": "absent",
        "/after": "#4 parent 0 output \"c\" localOutput \"c\""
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
      ],
      "registerTargetsAtStart": [
        "/host"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/before reading kept",
        "/before frame live true canAllocate true overwritten false",
        "/host value keys k",
        "/host new reading; content terminalSource,effectiveSchema,selectedDeclarationIds,context,strategy; identity only types,settings,value,localOutput,flags,output,injectDeclarations,departure",
        "/host frame live true canAllocate true overwritten false",
        "/host/k lifetimes none",
        "/after reading kept",
        "/after frame live true canAllocate true overwritten false",
        "departed #5 at /host/k",
        "journal.departed /host/k",
        "journal.moved /after"
      ]
    }
  },
  "8": {
    "load solve 1": {
      "layouts": 1,
      "readings": {
        "/box": "absent",
        "/box/a": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created ",
        "created /on",
        "created /k",
        "created /box",
        "created /box/a"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/box",
        "/box/a"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/box",
        "/box/a"
      ],
      "registerTargetsAtStart": [
        "/box",
        "/box/a"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/box lifetimes none",
        "/box frame live false canAllocate true overwritten false",
        "/box/a lifetimes none",
        "/box/a frame live false canAllocate true overwritten false",
        "loadTypes ,/on,/k,/box,/box/a",
        "journal.entered ,/on,/k"
      ]
    },
    "1 /k <- 1 solve 1": {
      "layouts": 1,
      "readings": {
        "/box": "absent",
        "/box/a": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created /box",
        "created /box/a"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/box",
        "/box/a"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/box",
        "/box/a"
      ],
      "registerTargetsAtStart": [
        "/box",
        "/box/a"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/box lifetimes none",
        "/box frame live false canAllocate true overwritten false",
        "/box/a lifetimes none",
        "/box/a frame live false canAllocate true overwritten false"
      ]
    },
    "2 /k <- 0 solve 1": {
      "layouts": 1,
      "readings": {
        "/box": "absent",
        "/box/a": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created /box",
        "created /box/a"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/box",
        "/box/a"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/box",
        "/box/a"
      ],
      "registerTargetsAtStart": [],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/box lifetimes none",
        "/box frame live false canAllocate true overwritten false",
        "/box/a lifetimes none",
        "/box/a frame live false canAllocate true overwritten false"
      ]
    },
    "3 /on <- true, then /k <- 1 in one batch solve 1": {
      "layouts": 1,
      "readings": {
        "/box": "#9 parent 0 output undefined localOutput undefined",
        "/box/a": "#10 parent 9 output undefined localOutput undefined"
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created /box",
        "created /box/a"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/box",
        "/box/a"
      ],
      "registerTargetsAtStart": [
        "/box",
        "/box/a"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/box value keys ",
        "/box frame live true canAllocate true overwritten false",
        "/box/a frame live true canAllocate true overwritten false",
        "journal.entered /box,/box/a"
      ]
    },
    "3 /on <- true, then /k <- 1 in one batch solve 2": {
      "layouts": 1,
      "readings": {
        "/box": "#9 parent 0 output undefined localOutput undefined",
        "/box/a": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/box/a"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/box",
        "/box/a"
      ],
      "registerTargetsAtStart": [
        "/box"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/box new reading; content effectiveSchema,types,selectedDeclarationIds,value,context; identity only settings,flags,injectDeclarations,departure",
        "/box frame live true canAllocate true overwritten false",
        "/box/a lifetimes none",
        "/box/a frame live false canAllocate true overwritten false",
        "departed #10 at /box/a",
        "journal.departed /box/a"
      ]
    }
  },
  "2b": {
    "load solve 1": {
      "layouts": 1,
      "readings": {
        "/a": "#1 parent 0 output 1 localOutput 1",
        "/d": "#2 parent 0 output 1 localOutput 1",
        "/b": "#3 parent 0 output 0 localOutput 0"
      },
      "derivedAdvance": [
        "/d value 1"
      ],
      "lineageAdvances": [
        "created ",
        "created /a",
        "created /d",
        "created /b"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/a",
        "/d",
        "/b"
      ],
      "registerTargetsAtStart": [
        "/d"
      ],
      "evaluations": [
        "/d changed true isFormula true"
      ],
      "replays": [],
      "detail": [
        "/a frame live true canAllocate true overwritten false",
        "/d register isFormula true value 1 error false",
        "/d settings.derived \"#/properties/d/controls/derived\"",
        "/d frame live true canAllocate true overwritten false",
        "/b frame live true canAllocate true overwritten false",
        "sameComputation #/properties/d/controls/derived false; previous none; result keys -",
        "loadTypes ,/a,/d,/b",
        "journal.entered ,/a,/d,/b"
      ]
    },
    "1 /b <- 1 solve 1": {
      "layouts": 1,
      "readings": {
        "/a": "#1 parent 0 output 1 localOutput 1",
        "/d": "#2 parent 0 output 1 localOutput 1",
        "/b": "#3 parent 0 output 1 localOutput 1"
      },
      "derivedAdvance": [],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/d",
        "/b"
      ],
      "registerTargetsAtStart": [
        "/d"
      ],
      "evaluations": [
        "/d changed true isFormula false"
      ],
      "replays": [],
      "detail": [
        "/a reading kept",
        "/a frame live true canAllocate true overwritten false",
        "/d register isFormula false value 1 error false",
        "/d settings.derived \"#/properties/d/controls/derived\"",
        "/d reading kept",
        "/d frame live true canAllocate true overwritten false",
        "/b new reading; content value,localOutput,output; identity only types,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/b frame live true canAllocate true overwritten false",
        "sameComputation #/properties/d/controls/derived false; previous none; result keys -",
        "sameComputation #/properties/d/controls/derived false; previous keys -; result keys -"
      ]
    }
  },
  "2c": {
    "load solve 1": {
      "layouts": 1,
      "readings": {
        "/a": "#1 parent 0 output 1 localOutput 1",
        "/d": "#2 parent 0 output 1 localOutput 1",
        "/b": "#3 parent 0 output 0 localOutput 0"
      },
      "derivedAdvance": [
        "/d key {\"declaration\":\"#/properties/d/controls/derived\",\"inputs\":[1]}"
      ],
      "lineageAdvances": [
        "created ",
        "created /a",
        "created /d",
        "created /b"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/a",
        "/d",
        "/b"
      ],
      "registerTargetsAtStart": [
        "/d"
      ],
      "evaluations": [
        "/d changed true isFormula false"
      ],
      "replays": [],
      "detail": [
        "/a frame live true canAllocate true overwritten false",
        "/d register isFormula false value 1 error false",
        "/d settings.derived \"#/properties/d/controls/derived\"",
        "/d frame live true canAllocate true overwritten false",
        "/b frame live true canAllocate true overwritten false",
        "sameComputation #/properties/d/controls/derived false; previous none; result keys -",
        "loadTypes ,/a,/d,/b",
        "journal.entered ,/a,/d,/b"
      ]
    },
    "1 /a <- 2 solve 1": {
      "layouts": 1,
      "readings": {
        "/a": "#1 parent 0 output 2 localOutput 2",
        "/d": "#2 parent 0 output 2 localOutput 2",
        "/b": "#3 parent 0 output 0 localOutput 0"
      },
      "derivedAdvance": [
        "/d value 2"
      ],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/a",
        "/d"
      ],
      "registerTargetsAtStart": [
        "/d"
      ],
      "evaluations": [
        "/d changed true isFormula true"
      ],
      "replays": [],
      "detail": [
        "/a new reading; content value,localOutput,output; identity only types,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/a frame live true canAllocate true overwritten false",
        "/d register isFormula true value 2 error false",
        "/d settings.derived \"#/properties/d/controls/derived\"",
        "/d new reading; content value,localOutput,output; identity only types,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/d frame live true canAllocate true overwritten false",
        "/b reading kept",
        "/b frame live true canAllocate true overwritten false",
        "sameComputation #/properties/d/controls/derived false; previous none; result keys -"
      ]
    },
    "2 /b <- 1 solve 1": {
      "layouts": 1,
      "readings": {
        "/a": "#1 parent 0 output 2 localOutput 2",
        "/d": "#2 parent 0 output 2 localOutput 2",
        "/b": "#3 parent 0 output 1 localOutput 1"
      },
      "derivedAdvance": [],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/d",
        "/b"
      ],
      "registerTargetsAtStart": [
        "/d"
      ],
      "evaluations": [
        "/d changed true isFormula false"
      ],
      "replays": [],
      "detail": [
        "/a reading kept",
        "/a frame live true canAllocate true overwritten false",
        "/d register isFormula false value 2 error false",
        "/d settings.derived \"#/properties/d/controls/derived\"",
        "/d reading kept",
        "/d frame live true canAllocate true overwritten false",
        "/b new reading; content value,localOutput,output; identity only types,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/b frame live true canAllocate true overwritten false",
        "sameComputation #/properties/d/controls/derived false; previous none; result keys -",
        "sameComputation #/properties/d/controls/derived false; previous keys -; result keys -"
      ]
    }
  },
  "4b": {
    "load solve 1": {
      "layouts": 2,
      "readings": {
        "/n": "#1 parent 0 output 0 localOutput 0",
        "/x": "#2 parent 0 output 0 localOutput 0",
        "/y": "#3 parent 0 output 0 localOutput 0",
        "/list": "#4 parent 0 output [1] localOutput [1]"
      },
      "derivedAdvance": [
        "/x value 0",
        "/y value 0",
        "/list value [1]"
      ],
      "lineageAdvances": [
        "created ",
        "created /n",
        "created /x",
        "created /y",
        "created /list",
        "created /list/0"
      ],
      "overwrittenFrames": [
        "/list/0"
      ],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/n",
        "/x",
        "/y",
        "/list"
      ],
      "registerTargetsAtStart": [
        "/x",
        "/y",
        "/list"
      ],
      "evaluations": [
        "/x changed true isFormula true",
        "/y changed true isFormula true",
        "/x changed true isFormula true",
        "/y changed false isFormula true",
        "/x changed false isFormula true",
        "/y changed false isFormula true",
        "/list changed true isFormula true",
        "/list changed true isFormula true"
      ],
      "replays": [
        "/x,/y replayed false"
      ],
      "detail": [
        "/n frame live true canAllocate true overwritten false",
        "/x register isFormula true value 0 error false",
        "/x settings.derived \"#/properties/x/controls/derived\"",
        "/x frame live true canAllocate true overwritten false",
        "/y register isFormula true value 0 error false",
        "/y settings.derived \"#/properties/y/controls/derived\"",
        "/y frame live true canAllocate true overwritten false",
        "/list register isFormula true value [1] error false",
        "/list settings.derived \"#/properties/list/controls/derived\"",
        "/list frame live true canAllocate true overwritten false",
        "sameComputation #/properties/x/controls/derived false; previous none; result keys -",
        "sameComputation #/properties/y/controls/derived false; previous none; result keys -",
        "sameComputation #/properties/x/controls/derived false; previous keys -; result keys -",
        "sameComputation #/properties/y/controls/derived true; previous keys -; result keys -",
        "sameComputation #/properties/x/controls/derived true; previous keys -; result keys -",
        "sameComputation #/properties/y/controls/derived true; previous keys -; result keys -",
        "sameComputation #/properties/list/controls/derived false; previous none; result keys -",
        "sameComputation #/properties/list/controls/derived false; previous none; result keys -",
        "loadTypes ,/n,/x,/y,/list,/list/0",
        "journal.entered ,/n,/x,/y,/list,/list/0"
      ]
    },
    "1 /n <- 2 solve 1": {
      "layouts": 2,
      "readings": {
        "/n": "#1 parent 0 output 2 localOutput 2",
        "/x": "#2 parent 0 output 0 localOutput 0",
        "/y": "#3 parent 0 output 0 localOutput 0",
        "/list": "#4 parent 0 output [1,2,3] localOutput [1,2,3]"
      },
      "derivedAdvance": [
        "/list value [1,2,3]"
      ],
      "lineageAdvances": [
        "created /list/1",
        "created /list/2"
      ],
      "overwrittenFrames": [
        "/list/0",
        "/list/1",
        "/list/2"
      ],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/n",
        "/x",
        "/y",
        "/list"
      ],
      "registerTargetsAtStart": [
        "/list"
      ],
      "evaluations": [
        "/list changed true isFormula true",
        "/list changed true isFormula true"
      ],
      "replays": [
        "/x,/y replayed true",
        "/x,/y replayed true"
      ],
      "detail": [
        "/n new reading; content value,localOutput,output; identity only types,rank,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/n frame live true canAllocate true overwritten false",
        "/x register isFormula false value 0 error false",
        "/x settings.derived \"#/properties/x/controls/derived\"",
        "/x reading kept",
        "/x frame live true canAllocate true overwritten false",
        "/y register isFormula false value 0 error false",
        "/y settings.derived \"#/properties/y/controls/derived\"",
        "/y reading kept",
        "/y frame live true canAllocate true overwritten false",
        "/list register isFormula true value [1,2,3] error false",
        "/list settings.derived \"#/properties/list/controls/derived\"",
        "/list new reading; content value,localOutput,output; identity only types,rank,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/list frame live true canAllocate true overwritten false",
        "sameComputation #/properties/list/controls/derived false; previous none; result keys -",
        "sameComputation #/properties/list/controls/derived false; previous none; result keys -",
        "journal.entered /list/1,/list/2"
      ]
    },
    "2 /n <- 0 solve 1": {
      "layouts": 1,
      "readings": {
        "/n": "#1 parent 0 output 0 localOutput 0",
        "/x": "#2 parent 0 output 0 localOutput 0",
        "/y": "#3 parent 0 output 0 localOutput 0",
        "/list": "#4 parent 0 output [1] localOutput [1]"
      },
      "derivedAdvance": [
        "/list value [1]"
      ],
      "lineageAdvances": [],
      "overwrittenFrames": [
        "/list/0",
        "/list/1",
        "/list/2"
      ],
      "notLiveFrames": [
        "/list/1",
        "/list/2"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/n",
        "/x",
        "/y",
        "/list"
      ],
      "registerTargetsAtStart": [
        "/list"
      ],
      "evaluations": [
        "/list changed true isFormula true"
      ],
      "replays": [
        "/x,/y replayed true"
      ],
      "detail": [
        "/n new reading; content value,localOutput,output; identity only types,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/n frame live true canAllocate true overwritten false",
        "/x register isFormula false value 0 error false",
        "/x settings.derived \"#/properties/x/controls/derived\"",
        "/x reading kept",
        "/x frame live true canAllocate true overwritten false",
        "/y register isFormula false value 0 error false",
        "/y settings.derived \"#/properties/y/controls/derived\"",
        "/y reading kept",
        "/y frame live true canAllocate true overwritten false",
        "/list register isFormula true value [1] error false",
        "/list settings.derived \"#/properties/list/controls/derived\"",
        "/list new reading; content value,localOutput,output; identity only types,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/list frame live true canAllocate true overwritten false",
        "sameComputation #/properties/list/controls/derived false; previous none; result keys -",
        "departed #6 at /list/1",
        "departed #7 at /list/2",
        "journal.departed /list/1,/list/2"
      ]
    }
  },
  "5b": {
    "load solve 1": {
      "layouts": 1,
      "readings": {
        "/node": "#2 parent 0 output undefined localOutput undefined",
        "/node/next": "#4 parent 2 output undefined localOutput undefined",
        "/node/next/next": "#6 parent 4 output undefined localOutput undefined",
        "/node/next/next/tag": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created ",
        "created /other",
        "created /node",
        "created /node/tag",
        "created /node/next",
        "created /node/next/tag",
        "created /node/next/next"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/node",
        "/node/next",
        "/node/next/next"
      ],
      "registerTargetsAtStart": [],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/node value keys ",
        "/node frame live true canAllocate true overwritten false",
        "/node/next value keys ",
        "/node/next frame live true canAllocate true overwritten false",
        "/node/next/next value keys ",
        "/node/next/next frame live true canAllocate true overwritten false",
        "/node/next/next/tag lifetimes none",
        "loadTypes ,/other,/node,/node/tag,/node/next,/node/next/tag,/node/next/next",
        "journal.entered ,/other,/node,/node/tag,/node/next,/node/next/tag,/node/next/next"
      ]
    },
    "1 /node/tag <- \"x\" solve 1": {
      "layouts": 1,
      "readings": {
        "/node": "#2 parent 0 output {\"tag\":\"x\"} localOutput {\"tag\":\"x\"}",
        "/node/next": "#4 parent 2 output undefined localOutput undefined",
        "/node/next/next": "#6 parent 4 output undefined localOutput undefined",
        "/node/next/next/tag": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/node",
        "/node/next",
        "/node/next/next"
      ],
      "registerTargetsAtStart": [],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/node value keys tag",
        "/node new reading; content value,localOutput,output; identity only types,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/node frame live true canAllocate true overwritten false",
        "/node/next value keys ",
        "/node/next new reading; content -; identity only types,selectedDeclarationIds,settings,value,flags,injectDeclarations,context,departure",
        "/node/next frame live true canAllocate true overwritten false",
        "/node/next/next value keys ",
        "/node/next/next new reading; content -; identity only types,rank,selectedDeclarationIds,settings,value,flags,injectDeclarations,context,departure",
        "/node/next/next frame live true canAllocate true overwritten false",
        "/node/next/next/tag lifetimes none"
      ]
    },
    "2 /other <- 1 solve 1": {
      "layouts": 1,
      "readings": {
        "/node": "#2 parent 0 output {\"tag\":\"x\"} localOutput {\"tag\":\"x\"}",
        "/node/next": "#4 parent 2 output undefined localOutput undefined",
        "/node/next/next": "#6 parent 4 output undefined localOutput undefined",
        "/node/next/next/tag": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/node",
        "/node/next",
        "/node/next/next"
      ],
      "registerTargetsAtStart": [],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/node value keys tag",
        "/node new reading; content -; identity only selectedDeclarationIds,settings,value,localOutput,flags,output,injectDeclarations,context,departure",
        "/node frame live true canAllocate true overwritten false",
        "/node/next value keys ",
        "/node/next new reading; content -; identity only selectedDeclarationIds,settings,value,flags,injectDeclarations,context,departure",
        "/node/next frame live true canAllocate true overwritten false",
        "/node/next/next value keys ",
        "/node/next/next new reading; content -; identity only types,selectedDeclarationIds,settings,value,flags,injectDeclarations,context,departure",
        "/node/next/next frame live true canAllocate true overwritten false",
        "/node/next/next/tag lifetimes none"
      ]
    },
    "3 /node <- {\"next\":{\"next\":{\"tag\":\"y\"}}} solve 1": {
      "layouts": 1,
      "readings": {
        "/node": "#2 parent 0 output {\"next\":{\"next\":{\"tag\":\"y\"}}} localOutput {\"next\":{\"next\":{\"tag\":\"y\"}}}",
        "/node/next": "#4 parent 2 output {\"next\":{\"tag\":\"y\"}} localOutput {\"next\":{\"tag\":\"y\"}}",
        "/node/next/next": "#6 parent 4 output {\"tag\":\"y\"} localOutput {\"tag\":\"y\"}",
        "/node/next/next/tag": "#7 parent 6 output \"y\" localOutput \"y\""
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created /node/next/next/tag",
        "created /node/next/next/next"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/node",
        "/node/next",
        "/node/next/next",
        "/node/next/next/tag"
      ],
      "registerTargetsAtStart": [],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/node value keys next",
        "/node new reading; content value,localOutput,output; identity only types,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/node frame live true canAllocate true overwritten false",
        "/node/next value keys next",
        "/node/next new reading; content value,localOutput,output; identity only types,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/node/next frame live true canAllocate true overwritten false",
        "/node/next/next value keys tag",
        "/node/next/next new reading; content value,localOutput,output; identity only types,rank,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/node/next/next frame live true canAllocate true overwritten false",
        "/node/next/next/tag frame live true canAllocate true overwritten false",
        "journal.entered /node/next/next/tag,/node/next/next/next"
      ]
    },
    "4 /other <- 2 solve 1": {
      "layouts": 1,
      "readings": {
        "/node": "#2 parent 0 output {\"next\":{\"next\":{\"tag\":\"y\"}}} localOutput {\"next\":{\"next\":{\"tag\":\"y\"}}}",
        "/node/next": "#4 parent 2 output {\"next\":{\"tag\":\"y\"}} localOutput {\"next\":{\"tag\":\"y\"}}",
        "/node/next/next": "#6 parent 4 output {\"tag\":\"y\"} localOutput {\"tag\":\"y\"}",
        "/node/next/next/tag": "#7 parent 6 output \"y\" localOutput \"y\""
      },
      "derivedAdvance": [],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/node",
        "/node/next",
        "/node/next/next",
        "/node/next/next/tag"
      ],
      "registerTargetsAtStart": [],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/node value keys next",
        "/node new reading; content -; identity only types,selectedDeclarationIds,settings,value,localOutput,flags,output,injectDeclarations,context,departure",
        "/node frame live true canAllocate true overwritten false",
        "/node/next value keys next",
        "/node/next new reading; content -; identity only types,selectedDeclarationIds,settings,value,localOutput,flags,output,injectDeclarations,context,departure",
        "/node/next frame live true canAllocate true overwritten false",
        "/node/next/next value keys tag",
        "/node/next/next new reading; content -; identity only types,selectedDeclarationIds,settings,value,localOutput,flags,output,injectDeclarations,context,departure",
        "/node/next/next frame live true canAllocate true overwritten false",
        "/node/next/next/tag reading kept",
        "/node/next/next/tag frame live true canAllocate true overwritten false"
      ]
    }
  },
  "5c": {
    "load solve 1": {
      "layouts": 3,
      "readings": {
        "/node": "#2 parent 0 output {\"level\":3,\"next\":{\"level\":2,\"next\":{\"level\":1,\"next\":{\"level\":0}}}} localOutput {\"level\":3,\"next\":{\"level\":2,\"next\":{\"level\":1,\"next\":{\"level\":0}}}}",
        "/node/next": "#4 parent 2 output {\"level\":2,\"next\":{\"level\":1,\"next\":{\"level\":0}}} localOutput {\"level\":2,\"next\":{\"level\":1,\"next\":{\"level\":0}}}",
        "/node/next/next": "#6 parent 4 output {\"level\":1,\"next\":{\"level\":0}} localOutput {\"level\":1,\"next\":{\"level\":0}}",
        "/node/next/next/next": "#8 parent 6 output {\"level\":0} localOutput {\"level\":0}"
      },
      "derivedAdvance": [
        "/node/level value 3",
        "/node/next/level value 2",
        "/node/next/next/level value 1",
        "/node/next/next/next/level value 0"
      ],
      "lineageAdvances": [
        "created ",
        "created /other",
        "created /node",
        "created /node/level",
        "created /node/next",
        "created /node/next/level",
        "charged /node/next",
        "created /node/next/next",
        "created /node/next/next/level",
        "charged /node/next/next",
        "created /node/next/next/next",
        "created /node/next/next/next/level",
        "created /node/next/next/next/next"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/node/next/next/next/next"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/node",
        "/node/next",
        "/node/next/next",
        "/node/next/next/next"
      ],
      "registerTargetsAtStart": [
        "/node/next",
        "/node/next/next",
        "/node/next/next/next"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/node value keys level,next",
        "/node frame live true canAllocate true overwritten false",
        "/node/next value keys level,next",
        "/node/next frame live true canAllocate true overwritten false",
        "/node/next/next value keys level,next",
        "/node/next/next frame live true canAllocate true overwritten false",
        "/node/next/next/next value keys level",
        "/node/next/next/next frame live true canAllocate true overwritten false",
        "sameComputation #/properties/node/allOf/0/properties/level/controls/derived false; previous none; result keys -",
        "sameComputation #/$defs/node/properties/level/controls/derived false; previous none; result keys -",
        "sameComputation #/properties/node/allOf/0/properties/level/controls/derived false; previous none; result keys -",
        "sameComputation #/$defs/node/properties/level/controls/derived false; previous none; result keys -",
        "sameComputation #/$defs/node/properties/level/controls/derived false; previous none; result keys -",
        "sameComputation #/properties/node/allOf/0/properties/level/controls/derived false; previous none; result keys -",
        "sameComputation #/$defs/node/properties/level/controls/derived false; previous none; result keys -",
        "sameComputation #/$defs/node/properties/level/controls/derived false; previous none; result keys -",
        "sameComputation #/$defs/node/properties/level/controls/derived false; previous none; result keys -",
        "demand /node/next/next {\"declaration\":\"#/$defs/node/properties/next/controls/active\",\"order\":[0,1,0,1,0,1],\"path\":[\"node\",\"next\",\"next\"],\"ownerSlot\":\"/\\\"node\\\"/\\\"next\\\"\",\"count\":1,\"origin\":{\"path\":[\"node\",\"next\"],\"layer\":0},\"volume\":1}",
        "demand /node/next/next/next {\"declaration\":\"#/$defs/node/properties/next/controls/active\",\"order\":[0,1,0,1,0,1,0,1],\"path\":[\"node\",\"next\",\"next\",\"next\"],\"ownerSlot\":\"/\\\"node\\\"/\\\"next\\\"/\\\"next\\\"\",\"count\":2,\"origin\":{\"path\":[\"node\",\"next\"],\"layer\":0},\"volume\":2}",
        "loadTypes ,/other,/node,/node/level,/node/next,/node/next/level,/node/next/next,/node/next/next/level,/node/next/next/next,/node/next/next/next/level,/node/next/next/next/next",
        "journal.entered ,/other,/node,/node/level,/node/next,/node/next/level,/node/next/next,/node/next/next/level,/node/next/next/next,/node/next/next/next/level"
      ]
    },
    "1 /other <- 1 solve 1": {
      "layouts": 1,
      "readings": {
        "/node": "#2 parent 0 output {\"level\":3,\"next\":{\"level\":2,\"next\":{\"level\":1}}} localOutput {\"level\":3,\"next\":{\"level\":2,\"next\":{\"level\":1}}}",
        "/node/next": "#4 parent 2 output {\"level\":2,\"next\":{\"level\":1}} localOutput {\"level\":2,\"next\":{\"level\":1}}",
        "/node/next/next": "#6 parent 4 output {\"level\":1} localOutput {\"level\":1}",
        "/node/next/next/next": "absent"
      },
      "derivedAdvance": [
        "/node/next/next/level key undefined",
        "/node/next/next/next/level key undefined"
      ],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/node/next/next/next"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/node",
        "/node/next",
        "/node/next/next",
        "/node/next/next/next"
      ],
      "registerTargetsAtStart": [
        "/node/next",
        "/node/next/next"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/node value keys level,next",
        "/node new reading; content value,localOutput,output; identity only types,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/node frame live true canAllocate true overwritten false",
        "/node/next value keys level,next",
        "/node/next new reading; content value,localOutput,output; identity only types,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/node/next frame live true canAllocate true overwritten false",
        "/node/next/next value keys level",
        "/node/next/next new reading; content value,localOutput,output; identity only types,rank,selectedDeclarationIds,settings,flags,injectDeclarations,context,departure",
        "/node/next/next frame live true canAllocate true overwritten false",
        "/node/next/next/next lifetimes none",
        "/node/next/next/next frame live false canAllocate true overwritten false",
        "sameComputation #/properties/node/allOf/0/properties/level/controls/derived false; previous none; result keys -",
        "sameComputation #/properties/node/allOf/0/properties/level/controls/derived false; previous keys -; result keys -",
        "sameComputation #/$defs/node/properties/level/controls/derived false; previous none; result keys -",
        "sameComputation #/$defs/node/properties/level/controls/derived false; previous keys -; result keys -",
        "departed #8 at /node/next/next/next",
        "departed #9 at /node/next/next/next/level",
        "journal.departed /node/next/next/next,/node/next/next/next/level"
      ]
    },
    "2 /other <- 2 solve 1": {
      "layouts": 1,
      "readings": {
        "/node": "#2 parent 0 output {\"level\":3,\"next\":{\"level\":2,\"next\":{\"level\":1}}} localOutput {\"level\":3,\"next\":{\"level\":2,\"next\":{\"level\":1}}}",
        "/node/next": "#4 parent 2 output {\"level\":2,\"next\":{\"level\":1}} localOutput {\"level\":2,\"next\":{\"level\":1}}",
        "/node/next/next": "#6 parent 4 output {\"level\":1} localOutput {\"level\":1}",
        "/node/next/next/next": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created /node/next/next/next"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/node/next/next/next"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/node",
        "/node/next",
        "/node/next/next",
        "/node/next/next/next"
      ],
      "registerTargetsAtStart": [],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/node value keys level,next",
        "/node new reading; content -; identity only selectedDeclarationIds,settings,value,localOutput,flags,output,injectDeclarations,context,departure",
        "/node frame live true canAllocate true overwritten false",
        "/node/next value keys level,next",
        "/node/next new reading; content -; identity only types,selectedDeclarationIds,settings,value,localOutput,flags,output,injectDeclarations,context,departure",
        "/node/next frame live true canAllocate true overwritten false",
        "/node/next/next value keys level",
        "/node/next/next new reading; content -; identity only types,rank,selectedDeclarationIds,settings,value,localOutput,flags,output,injectDeclarations,context,departure",
        "/node/next/next frame live true canAllocate true overwritten false",
        "/node/next/next/next lifetimes none",
        "/node/next/next/next frame live false canAllocate true overwritten false"
      ]
    }
  },
  "8b": {
    "load solve 1": {
      "layouts": 1,
      "readings": {
        "/outer": "absent",
        "/outer/box": "absent",
        "/outer/box/a": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created ",
        "created /on",
        "created /k",
        "created /outer",
        "created /outer/box",
        "created /outer/box/a"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/outer",
        "/outer/box",
        "/outer/box/a"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/outer",
        "/outer/box",
        "/outer/box/a"
      ],
      "registerTargetsAtStart": [
        "/outer",
        "/outer/box",
        "/outer/box/a"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/outer lifetimes none",
        "/outer frame live false canAllocate true overwritten false",
        "/outer/box lifetimes none",
        "/outer/box frame live false canAllocate true overwritten false",
        "/outer/box/a lifetimes none",
        "/outer/box/a frame live false canAllocate true overwritten false",
        "loadTypes ,/on,/k,/outer,/outer/box,/outer/box/a",
        "journal.entered ,/on,/k"
      ]
    },
    "1 /k <- 1 solve 1": {
      "layouts": 1,
      "readings": {
        "/outer": "absent",
        "/outer/box": "absent",
        "/outer/box/a": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created /outer",
        "created /outer/box",
        "created /outer/box/a"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/outer",
        "/outer/box",
        "/outer/box/a"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/outer",
        "/outer/box",
        "/outer/box/a"
      ],
      "registerTargetsAtStart": [
        "/outer",
        "/outer/box",
        "/outer/box/a"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/outer lifetimes none",
        "/outer frame live false canAllocate true overwritten false",
        "/outer/box lifetimes none",
        "/outer/box frame live false canAllocate true overwritten false",
        "/outer/box/a lifetimes none",
        "/outer/box/a frame live false canAllocate true overwritten false"
      ]
    },
    "2 /k <- 0 solve 1": {
      "layouts": 1,
      "readings": {
        "/outer": "absent",
        "/outer/box": "absent",
        "/outer/box/a": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created /outer",
        "created /outer/box",
        "created /outer/box/a"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/outer",
        "/outer/box",
        "/outer/box/a"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/outer",
        "/outer/box",
        "/outer/box/a"
      ],
      "registerTargetsAtStart": [],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/outer lifetimes none",
        "/outer frame live false canAllocate true overwritten false",
        "/outer/box lifetimes none",
        "/outer/box frame live false canAllocate true overwritten false",
        "/outer/box/a lifetimes none",
        "/outer/box/a frame live false canAllocate true overwritten false"
      ]
    }
  },
  "8c": {
    "load solve 1": {
      "layouts": 1,
      "readings": {
        "/outer": "#3 parent 0 output {\"box\":{\"a\":\"a\"}} localOutput {\"box\":{\"a\":\"a\"}}",
        "/outer/box": "#4 parent 3 output {\"a\":\"a\"} localOutput {\"a\":\"a\"}",
        "/outer/box/a": "#5 parent 4 output \"a\" localOutput \"a\""
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created ",
        "created /on",
        "created /k",
        "created /outer",
        "created /outer/box",
        "created /outer/box/a"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/outer",
        "/outer/box",
        "/outer/box/a"
      ],
      "registerTargetsAtStart": [
        "/outer",
        "/outer/box",
        "/outer/box/a"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/outer value keys box",
        "/outer frame live true canAllocate true overwritten false",
        "/outer/box value keys a",
        "/outer/box frame live true canAllocate true overwritten false",
        "/outer/box/a frame live true canAllocate true overwritten false",
        "loadTypes ,/on,/k,/outer,/outer/box,/outer/box/a",
        "journal.entered ,/on,/k,/outer,/outer/box,/outer/box/a"
      ]
    },
    "1 /on <- false solve 1": {
      "layouts": 1,
      "readings": {
        "/outer": "absent",
        "/outer/box": "absent",
        "/outer/box/a": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/outer",
        "/outer/box",
        "/outer/box/a"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/outer",
        "/outer/box",
        "/outer/box/a"
      ],
      "registerTargetsAtStart": [
        "/outer",
        "/outer/box",
        "/outer/box/a"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/outer lifetimes none",
        "/outer frame live false canAllocate true overwritten false",
        "/outer/box lifetimes none",
        "/outer/box frame live false canAllocate true overwritten false",
        "/outer/box/a lifetimes none",
        "/outer/box/a frame live false canAllocate true overwritten false",
        "departed #3 at /outer",
        "departed #4 at /outer/box",
        "departed #5 at /outer/box/a",
        "journal.departed /outer,/outer/box,/outer/box/a"
      ]
    },
    "2 /k <- 1 solve 1": {
      "layouts": 1,
      "readings": {
        "/outer": "absent",
        "/outer/box": "absent",
        "/outer/box/a": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created /outer",
        "created /outer/box",
        "created /outer/box/a"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/outer",
        "/outer/box",
        "/outer/box/a"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/outer",
        "/outer/box",
        "/outer/box/a"
      ],
      "registerTargetsAtStart": [],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/outer lifetimes none",
        "/outer frame live false canAllocate true overwritten false",
        "/outer/box lifetimes none",
        "/outer/box frame live false canAllocate true overwritten false",
        "/outer/box/a lifetimes none",
        "/outer/box/a frame live false canAllocate true overwritten false"
      ]
    },
    "3 /k <- 0 solve 1": {
      "layouts": 1,
      "readings": {
        "/outer": "absent",
        "/outer/box": "absent",
        "/outer/box/a": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created /outer",
        "created /outer/box",
        "created /outer/box/a"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/outer",
        "/outer/box",
        "/outer/box/a"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/outer",
        "/outer/box",
        "/outer/box/a"
      ],
      "registerTargetsAtStart": [],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/outer lifetimes none",
        "/outer frame live false canAllocate true overwritten false",
        "/outer/box lifetimes none",
        "/outer/box frame live false canAllocate true overwritten false",
        "/outer/box/a lifetimes none",
        "/outer/box/a frame live false canAllocate true overwritten false"
      ]
    }
  },
  "8d": {
    "load solve 1": {
      "layouts": 1,
      "readings": {
        "/box": "#3 parent 0 output {\"a\":\"a\"} localOutput {\"a\":\"a\"}",
        "/box/a": "#4 parent 3 output \"a\" localOutput \"a\""
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created ",
        "created /on",
        "created /k",
        "created /box",
        "created /box/a"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/box",
        "/box/a"
      ],
      "registerTargetsAtStart": [
        "/box",
        "/box/a"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/box value keys a",
        "/box frame live true canAllocate true overwritten false",
        "/box/a frame live true canAllocate true overwritten false",
        "loadTypes ,/on,/k,/box,/box/a",
        "journal.entered ,/on,/k,/box,/box/a"
      ]
    },
    "1 /on <- false solve 1": {
      "layouts": 1,
      "readings": {
        "/box": "absent",
        "/box/a": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/box",
        "/box/a"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/box",
        "/box/a"
      ],
      "registerTargetsAtStart": [
        "/box",
        "/box/a"
      ],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/box lifetimes none",
        "/box frame live false canAllocate true overwritten false",
        "/box/a lifetimes none",
        "/box/a frame live false canAllocate true overwritten false",
        "departed #3 at /box",
        "departed #4 at /box/a",
        "journal.departed /box,/box/a"
      ]
    },
    "2 /k <- 1 solve 1": {
      "layouts": 1,
      "readings": {
        "/box": "absent",
        "/box/a": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created /box",
        "created /box/a"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/box",
        "/box/a"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/box",
        "/box/a"
      ],
      "registerTargetsAtStart": [],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/box lifetimes none",
        "/box frame live false canAllocate true overwritten false",
        "/box/a lifetimes none",
        "/box/a frame live false canAllocate true overwritten false"
      ]
    },
    "3 /k <- 0 solve 1": {
      "layouts": 1,
      "readings": {
        "/box": "absent",
        "/box/a": "absent"
      },
      "derivedAdvance": [],
      "lineageAdvances": [
        "created /box",
        "created /box/a"
      ],
      "overwrittenFrames": [],
      "notLiveFrames": [
        "/box",
        "/box/a"
      ],
      "injects": [],
      "resets": [],
      "computedAtStart": [
        "/box",
        "/box/a"
      ],
      "registerTargetsAtStart": [],
      "evaluations": [],
      "replays": [],
      "detail": [
        "/box lifetimes none",
        "/box frame live false canAllocate true overwritten false",
        "/box/a lifetimes none",
        "/box/a frame live false canAllocate true overwritten false"
      ]
    }
  }
};
