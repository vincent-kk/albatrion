// The readings R1 to R8, R10 and R11 of the slice 6 rule on the present code (5192adb1f), read from a run of ruleReadings.test.ts.

/** Observed facts by reading. */
export const RULE_READING_FACTS: Readonly<Record<string, unknown>> = {
  "R1 5c": {
    "classification": [
      "held 2 changed 9 alpha 0 beta 0 flags 0 other 0"
    ],
    "demands": [
      "load solve 1 demand /node/next/next held false named true owner /node/next owner frame first true",
      "load solve 1 demand /node/next/next/next held false named true owner /node/next/next owner frame first true",
      "load solve 1 charged owner /node/next",
      "load solve 1 charged owner /node/next/next"
    ]
  },
  "R1 R1": {
    "classification": [
      "held 4 changed 31 alpha 0 beta 0 flags 0 other 0"
    ],
    "demands": [
      "load solve 1 demand /node/next/next held false named true owner /node/next owner frame first true",
      "load solve 1 charged owner /node/next",
      "3 /depth <- 3 solve 1 demand /node/next/next held false named true owner /node/next owner frame first true",
      "3 /depth <- 3 solve 1 demand /node/next/next/next held false named true owner /node/next/next owner frame first true",
      "3 /depth <- 3 solve 1 charged owner /node/next",
      "3 /depth <- 3 solve 1 charged owner /node/next/next"
    ]
  },
  "R2": {
    "solves": [
      "load solve 1 | /box named true | /box/f named true | instancesByPath /box 2 | flag evaluations #/properties/box/controls/fields/0/controls/visible at /box error false | /box/f visible true",
      "1 /a <- 1 solve 1 | /box named true | /box/f named false | instancesByPath /box 2 | flag evaluations #/properties/box/controls/fields/0/controls/visible at /box error false | /box/f visible true",
      "2 context { shown: false } solve 1 | /box named true | /box/f named false | instancesByPath /box 2 | flag evaluations #/properties/box/controls/fields/0/controls/visible at /box error false | /box/f visible false",
      "3 context { shown: true } solve 1 | /box named true | /box/f named false | instancesByPath /box 2 | flag evaluations #/properties/box/controls/fields/0/controls/visible at /box error false | /box/f visible true"
    ]
  },
  "R2b": {
    "solves": [
      "load solve 1 | /outer/box named true | /outer/box/f named true | instancesByPath /outer/box 4 | flag evaluations #/properties/outer/properties/box/controls/fields/0/controls/visible at /outer/box error false | /outer/box/f visible true",
      "1 /a <- 1 solve 1 | /outer/box named true | /outer/box/f named false | instancesByPath /outer/box 4 | flag evaluations #/properties/outer/properties/box/controls/fields/0/controls/visible at /outer/box error false | /outer/box/f visible true",
      "2 /outer/b <- 1 solve 1 | /outer/box named true | /outer/box/f named false | instancesByPath /outer/box 4 | flag evaluations #/properties/outer/properties/box/controls/fields/0/controls/visible at /outer/box error false | /outer/box/f visible true",
      "3 context { shown: false } solve 1 | /outer/box named true | /outer/box/f named false | instancesByPath /outer/box 4 | flag evaluations #/properties/outer/properties/box/controls/fields/0/controls/visible at /outer/box error false | /outer/box/f visible false",
      "4 context { shown: true } solve 1 | /outer/box named true | /outer/box/f named false | instancesByPath /outer/box 4 | flag evaluations #/properties/outer/properties/box/controls/fields/0/controls/visible at /outer/box error false | /outer/box/f visible true"
    ]
  },
  "R3": {
    "solves": [
      "load solve 1 | /g named true | occurrence live false source.instance none instancesBySlot.get 4 | frame canAllocate true binding at take none",
      "load solve 2 | /g named true | occurrence live false source.instance 4 instancesBySlot.get 4 | frame canAllocate true binding at take none",
      "load solve 3 | /g named true | occurrence live false source.instance 4 instancesBySlot.get none | frame canAllocate true binding at take none",
      "1 /k <- 2 solve 1 | /g named true | occurrence live false source.instance none instancesBySlot.get none | frame canAllocate true binding at take none"
    ]
  },
  "R4": {
    "solves": [
      "load solve 1 | /m/0 named true | occurrence live true slot /\"m\"/\"0\" source.instance none | frame live true slot /\"m\"/\"0\" binding at take none | instancesBySlot.get after 3 | live reading #3 new",
      "1 /m <- [\"b\"] solve 1 | /m/0 named true | occurrence live false slot /\"m\"/\"0\" source.instance 3 | occurrence live true slot /\"m\"/0 source.instance none | frame live false slot /\"m\"/\"0\" binding at take none | frame live true slot /\"m\"/0 binding at take none | instancesBySlot.get after none,4 | live reading #4 new",
      "2 /k <- 1 solve 1 | /m/0 named true | occurrence live false slot /\"m\"/\"0\" source.instance none | occurrence live true slot /\"m\"/0 source.instance 4 | frame live false slot /\"m\"/\"0\" binding at take none | frame live true slot /\"m\"/0 binding at take none | instancesBySlot.get after none,4 | live reading #4 kept",
      "3 /m <- {\"0\":\"c\"} solve 1 | /m/0 named true | occurrence live false slot /\"m\"/\"0\" source.instance none | frame live false slot /\"m\"/\"0\" binding at take none | instancesBySlot.get after none | live reading none",
      "4 /k <- 0 solve 1 | /m/0 named true | occurrence live true slot /\"m\"/\"0\" source.instance none | frame live true slot /\"m\"/\"0\" binding at take none | instancesBySlot.get after 7 | live reading #7 new"
    ]
  },
  "R4 shared slots": {
    "lines": []
  },
  "R5": {
    "thrown": [
      "/on <- true threw Derive expression failed at #/properties/d/controls/derived",
      "/b <- 1 threw Derive expression failed at #/properties/d/controls/derived",
      "/b <- 2 threw Derive expression failed at #/properties/d/controls/derived"
    ],
    "solves": [
      "load solve 1 | /d named true | register evaluation none | settings null | /d lifetimes none | /d frame live false canAllocate true overwritten false",
      "1 /on <- true solve 1 | /d named true | register evaluation true | settings {\"projection\":{\"omitEmpty\":true,\"omitTrailingEmpty\":false,\"propertyOrder\":[],\"trim\":false}} | /d register isFormula false value undefined error true | /d frame live true canAllocate true overwritten false",
      "2 /b <- 1 solve 1 | /d named true | register evaluation true | settings {\"projection\":{\"omitEmpty\":true,\"omitTrailingEmpty\":false,\"propertyOrder\":[],\"trim\":false}} | /d register isFormula false value undefined error true | /d reading kept | /d frame live true canAllocate true overwritten false",
      "3 /b <- 2 solve 1 | /d named true | register evaluation true | settings {\"projection\":{\"omitEmpty\":true,\"omitTrailingEmpty\":false,\"propertyOrder\":[],\"trim\":false}} | /d register isFormula false value undefined error true | /d reading kept | /d frame live true canAllocate true overwritten false"
    ]
  },
  "R6": {
    "solves": [
      "load solve 1 | loadProtection none | loadTypes ,/on,/before,/host,/after | strategyOpenings 0 | openingLoad computed - | openingLoad not computed -",
      "1 /on <- false solve 1 | loadProtection [[\"host\",\"k\"]] | loadTypes /host,/host/k,/after | strategyOpenings 1 | openingLoad computed /host/k | openingLoad not computed -",
      "1 /on <- false solve 2 | loadProtection [[\"host\",\"k\"]] | loadTypes /host/k,/after | strategyOpenings 0 | openingLoad computed /host/k | openingLoad not computed -",
      "2 /before <- \"x\" solve 1 | loadProtection none | loadTypes none | strategyOpenings 0 | openingLoad computed - | openingLoad not computed -",
      "3 /after <- \"y\" solve 1 | loadProtection none | loadTypes none | strategyOpenings 0 | openingLoad computed - | openingLoad not computed -"
    ]
  },
  "R6 K": {
    "lines": [
      "facts s2c branch closes to terminal and reopens 2 /on <- false solve 1 | loadProtection [[\"c\",\"k\"]] | loadTypes /c,/c/k | strategyOpenings 1 | openingLoad computed /c/k | openingLoad not computed -",
      "facts s2c branch closes to terminal and reopens 6 /on <- false solve 1 | loadProtection [[\"c\",\"k\"]] | loadTypes /c,/c/k | strategyOpenings 1 | openingLoad computed /c/k | openingLoad not computed -"
    ]
  },
  "R7": {
    "lines": [
      "F  load solve 1: failing false; previous none; kept -; new ,/on,/u,/x,/y",
      "F  1 /on <- true solve 1: failing true; previous present; kept /u; new ,/on,/x,/y",
      "F  2 /u <- \"a\" solve 1: failing true; previous none; kept -; new ,/on,/u,/x,/y",
      "F  3 /on <- false solve 1: failing false; previous none; kept -; new ,/on,/u,/x,/y",
      "F  4 /u <- \"b\" solve 1: failing false; previous present; kept /on,/x,/y; new ,/u",
      "F2 load solve 1: failing false; previous none; kept -; new ,/n,/k,/u,/g,/x,/y",
      "F2 1 /n <- 1 solve 1: failing true; previous present; kept /k,/u,/g; new ,/n,/x,/y",
      "F2 2 /u <- \"a\" solve 1: failing true; previous none; kept -; new ,/n,/k,/u,/g,/x,/y",
      "F2 3 /n <- 0 and /k <- 1 in one batch solve 1: failing false; previous none; kept -; new ,/n,/k,/u,/g,/x,/y",
      "F2 3 /n <- 0 and /k <- 1 in one batch solve 2: failing false; previous present; kept /n,/u,/x,/y; new ,/k",
      "F2 4 /u <- \"b\" solve 1: failing false; previous present; kept /n,/k,/x,/y; new ,/u"
    ],
    "thrown": [
      "/on <- true threw Settlement budget exceeded at /on",
      "/u <- \"a\" threw Settlement budget exceeded at /u",
      "/n <- 1 threw Settlement budget exceeded at /n",
      "/u <- \"a\" threw Settlement budget exceeded at /u"
    ]
  },
  "R8": {
    "lines": [
      "load solve 1 | previous none | preceding injects known | /z reading new | inject /z same object false",
      "load solve 2 | previous the preceding view fields | preceding injects known | /z reading kept | inject /z same object true",
      "1 /scope <- {\"x\":5} solve 1 | previous the preceding view fields | preceding injects known | /z reading kept | inject /z same object true",
      "2 /scope resetSubtree() solve 1 | previous another map | preceding injects unknown | /z reading kept | inject /z same object true",
      "3 /other <- 1 solve 1 | previous the preceding view fields | preceding injects known | /z reading kept | inject /z same object true"
    ]
  },
  "R10": {
    "lifetime": [],
    "notLive": [],
    "advanceValue": [],
    "container": [],
    "arrayLength": [],
    "all": []
  },
  "R10 control": {
    "lines": [
      "1 insert(0, 0) solve 1 whole rule: /list/3",
      "1 insert(0, 0) solve 1 lifetime: /list/3",
      "1 insert(0, 0) solve 1 arrayLength: -",
      "1 insert(0, 0) solve 1 all: -",
      "2 /list/2 <- 9 solve 1 whole rule: -",
      "2 /list/2 <- 9 solve 1 lifetime: -",
      "2 /list/2 <- 9 solve 1 arrayLength: -",
      "2 /list/2 <- 9 solve 1 all: -"
    ]
  },
  "R11a": {
    "solves": [
      "load solve 1 | transition advances - | refused frames - | with transition -",
      "1 /k <- 1 solve 1 | transition advances - | refused frames - | with transition -",
      "2 /k <- 0 solve 1 | transition advances - | refused frames - | with transition -"
    ]
  },
  "R11b": {
    "solves": [
      "load solve 1 | transition advances - | refused frames - | with transition -",
      "1 context { isNumber: true } solve 1 | transition advances - | refused frames - | with transition -",
      "2 context { isNumber: false } solve 1 | transition advances - | refused frames - | with transition -"
    ]
  }
};
