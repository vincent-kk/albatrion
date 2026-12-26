# @winglet/common-utils

[![Typescript](https://img.shields.io/badge/typescript-✔-blue.svg)]()
[![Javascript](https://img.shields.io/badge/javascript-✔-yellow.svg)]()

---

## Overview

`@winglet/common-utils` is a package that provides various utility functions useful in JavaScript/TypeScript projects.

This library offers commonly used functionalities in various areas including caching, array processing, object manipulation, Promise handling, and type checking.

---

## Installation

```bash
# Using npm
npm install @winglet/common-utils

# Using yarn
yarn add @winglet/common-utils
```

---

## Sub-path Imports

This package supports sub-path imports to enable more granular imports and optimize bundle size. You can import specific modules directly without importing the entire package:

```typescript
// Main exports
import { someUtility } from '@winglet/common-utils';
// Array utilities
import { chunk, intersection, unique } from '@winglet/common-utils/array';
// Console utilities
import { printError } from '@winglet/common-utils/console';
// Constants
import { SECOND, ARRAY_TAG } from '@winglet/common-utils/constant';
// Convert utilities
import { convertMsFromDuration } from '@winglet/common-utils/convert';
// Error classes
import { AbortError, BaseError } from '@winglet/common-utils/error';
// Filter utilities (type checking)
import {
  isArray,
  isEmpty,
  isFalsy,
  isFunction,
  isObject,
} from '@winglet/common-utils/filter';
// Function utilities
import { debounce, throttle } from '@winglet/common-utils/function';
// Hash utilities
import { Murmur3 } from '@winglet/common-utils/hash';
// Library utilities
import {
  cacheMapFactory,
  cacheWeakMapFactory,
} from '@winglet/common-utils/lib';
// Object utilities
import {
  clone,
  cloneLite,
  equals,
  merge,
  shallowClone,
} from '@winglet/common-utils/object';
// Promise utilities
import { delay, timeout, withTimeout } from '@winglet/common-utils/promise';
// Scheduler utilities
import {
  scheduleMacrotask,
  scheduleMicrotask,
} from '@winglet/common-utils/scheduler';
```

### Available Sub-paths

Based on the package.json exports configuration:

- `@winglet/common-utils` - Main exports (all utilities)
- `@winglet/common-utils/lib` - Core library utilities (cache, counter, scheduler)
- `@winglet/common-utils/error` - Error classes and utilities (BaseError, AbortError, etc.)
- `@winglet/common-utils/constant` - Common constants (time, type tags, units)
- `@winglet/common-utils/filter` - Type checking and filtering utilities (isArray, isObject, isFalsy, etc.)
- `@winglet/common-utils/array` - Array manipulation utilities (chunk, unique, difference, etc.)
- `@winglet/common-utils/console` - Console utilities (printError)
- `@winglet/common-utils/convert` - Type conversion utilities (convertMsFromDuration)
- `@winglet/common-utils/function` - Function utilities (debounce, throttle, getTrackableHandler)
- `@winglet/common-utils/hash` - Hash algorithms (Murmur3)
- `@winglet/common-utils/math` - Math utilities (gcd, lcm, abs, minLite, maxLite, clamp, etc.)
- `@winglet/common-utils/object` - Object manipulation utilities (clone, cloneLite, merge, equals, etc.)
- `@winglet/common-utils/promise` - Promise utilities (delay, timeout, withTimeout, etc.)
- `@winglet/common-utils/scheduler` - Task scheduling utilities (scheduleMacrotask, scheduleMicrotask, etc.)

---

## Compatibility

This package is written using ECMAScript 2020 (ES2020) syntax.

**Supported Environments:**

- Node.js 14.0.0 or higher
- Modern browsers (with ES2020 support)

`withTimeout` requires a global `AbortController` implementation. Provide a compatible polyfill on hosts without it; this helper throws before starting the wrapped operation when the capability is absent.

**For Legacy Environment Support:**
Use transpilers like Babel to convert the code to match your target environment.

---

## Key Features

### Constants

- Time-related constants ([time.ts](./src/constant/time.ts))
- Type tag constants ([typeTag.ts](./src/constant/typeTag.ts))
- Unit conversion constants ([unit.ts](./src/constant/unit.ts))
- Function constants ([function.ts](./src/constant/function.ts))

### Error Handling

- **[`BaseError`](./src/errors/BaseError.ts)**: Base error class
- **[`AbortError`](./src/errors/AbortError.ts)**: Error for operation abortion
- **[`InvalidTypeError`](./src/errors/InvalidTypeError.ts)**: Error for invalid types
- **[`TimeoutError`](./src/errors/TimeoutError.ts)**: Error for timeouts

### Utility Libraries (Libs)

- **[`cacheWeakMapFactory`](./src/libs/cacheWeakMapFactory/cacheWeakMapFactory.ts)**: Factory for WeakMap-based cache
- **[`cacheMapFactory`](./src/libs/cacheMapFactory/cacheMapFactory.ts)**: Factory for Map-based cache
- **[`counterFactory`](./src/libs/counterFactory/counterFactory.ts)**: Utility for creating incrementing counters
- **[`getKeys`](./src/libs/getKeys/getKeys.ts)**: Utility for getting object keys
- **[`getTypeTag`](./src/libs/getTypeTag/getTypeTag.ts)**: Function to get the internal type tag of a JavaScript value
- **[`hasOwnProperty`](./src/libs/hasOwnProperty/hasOwnProperty.ts)**: Function to check if an object has a specific property
- **[`random`](./src/libs/random/random.ts)**: Utilities for random number generation

### Utility Functions (Utils)

#### Array

- **[`at`](./src/utils/array/at/at.ts)**: Function to return an element at a specified index in an array
- **[`chunk`](./src/utils/array/chunk/chunk.ts)**: Function to split an array into chunks of specified size
- **[`difference`](./src/utils/array/difference/difference.ts)**: Function to return elements in the first array that are not in other arrays
- **[`differenceBy`](./src/utils/array/differenceBy/differenceBy.ts)**: Function to compute the difference between arrays based on results processed by an iterator function
- **[`differenceLite`](./src/utils/array/differenceLite/differenceLite.ts)**: Lightweight version of difference optimized for small arrays (< 100 elements)
- **[`differenceWith`](./src/utils/array/differenceWith/differenceWith.ts)**: Function to compute the difference between arrays using a comparator function
- **[`forEach`](./src/utils/array/forEach/forEach.ts)**: Function to execute a given function for each element in an array
- **[`forEachDual`](./src/utils/array/forEachDual/forEachDual.ts)**: Function to iterate through two arrays simultaneously
- **[`forEachReverse`](./src/utils/array/forEachReverse/forEachReverse.ts)**: Function to execute a function for each element in an array in reverse order
- **[`groupBy`](./src/utils/array/groupBy/groupBy.ts)**: Function to group array elements by the result of an iterator function
- **[`intersection`](./src/utils/array/intersection/intersection.ts)**: Function to return elements that exist in all arrays
- **[`intersectionBy`](./src/utils/array/intersectionBy/intersectionBy.ts)**: Function to compute the intersection of arrays based on results processed by an iterator function
- **[`intersectionLite`](./src/utils/array/intersectionLite/intersectionLite.ts)**: Lightweight version of intersection optimized for small arrays (< 100 elements)
- **[`intersectionWith`](./src/utils/array/intersectionWith/intersectionWith.ts)**: Function to compute the intersection of arrays using a comparator function
- **[`map`](./src/utils/array/map/map.ts)**: Function to apply a function to each element in an array and create a new array with the results
- **[`unique`](./src/utils/array/unique/unique.ts)**: Function to remove duplicate elements from an array
- **[`uniqueBy`](./src/utils/array/uniqueBy/uniqueBy.ts)**: Function to return unique elements based on results processed by an iterator function
- **[`uniqueWith`](./src/utils/array/uniqueWith/uniqueWith.ts)**: Function to return unique elements using a comparator function
- **[`primitiveArrayEqual`](./src/utils/array/primitiveArrayEqual/primitiveArrayEqual.ts)**: Function to compare two arrays for primitive value equality

#### Console

- **[`printError`](./src/utils/console/printError/printError.ts)**: Function to print error objects to the console in a formatted way

#### Convert

- **[`convertMsFromDuration`](./src/utils/convert/convertMsFromDuration/convertMsFromDuration.ts)**: Function to convert a single-unit duration string (e.g., '90m', '5s') to milliseconds

#### DataLoader

DataLoader lives in the separate `@winglet/data-loader` package.

#### Filter

- **[`isArray`](./src/utils/filter/isArray/isArray.ts)**: Function to check if a value is an array
- **[`isArrayBuffer`](./src/utils/filter/isArrayBuffer/isArrayBuffer.ts)**: Function to check if a value is an ArrayBuffer
- **[`isArrayIndex`](./src/utils/filter/isArrayIndex/isArrayIndex.ts)**: Function to check if a value is a valid array index
- **[`isArrayLike`](./src/utils/filter/isArrayLike/isArrayLike.ts)**: Function to check if a value is array-like
- **[`isBlob`](./src/utils/filter/isBlob/isBlob.ts)**: Function to check if a value is a Blob object
- **[`isBoolean`](./src/utils/filter/isBoolean/isBoolean.ts)**: Function to check if a value is a Boolean
- **[`isBuffer`](./src/utils/filter/isBuffer/isBuffer.ts)**: Function to check if a value is a Buffer
- **[`isCloneable`](./src/utils/filter/isCloneable/isCloneable.ts)**: Function to check if a value can be cloned
- **[`isDataView`](./src/utils/filter/isDataView/isDataView.ts)**: Function to check if a value is a DataView
- **[`isDate`](./src/utils/filter/isDate/isDate.ts)**: Function to check if a value is a Date object
- **[`isEmptyArray`](./src/utils/filter/isEmptyArray/isEmptyArray.ts)**: Function to check if an array is empty
- **[`isEmptyObject`](./src/utils/filter/isEmptyObject/isEmptyObject.ts)**: Function to check if an object is empty
- **[`isEmptyPlainObject`](./src/utils/filter/isEmptyPlainObject/isEmptyPlainObject.ts)**: Function to check if a plain object is empty
- **[`isEmpty`](./src/utils/filter/isEmpty/isEmpty.ts)**: Checks empty values. Map and Set sizes are recognized only for instances from the current realm; foreign collections are checked by own enumerable keys.
- **[`isError`](./src/utils/filter/isError/isError.ts)**: Function to check if a value is an Error object
- **[`isFile`](./src/utils/filter/isFile/isFile.ts)**: Function to check if a value is a File object
- **[`isFunction`](./src/utils/filter/isFunction/isFunction.ts)**: Function to check if a value is a function
- **[`isInteger`](./src/utils/filter/isInteger/isInteger.ts)**: Function to check if a value is an integer
- **[`isMap`](./src/utils/filter/isMap/isMap.ts)**: Function to check if a value is a Map object
- **[`isNil`](./src/utils/filter/isNil/isNil.ts)**: Function to check if a value is null or undefined
- **[`isNotNil`](./src/utils/filter/isNotNil/isNotNil.ts)**: Function to check if a value is not null or undefined
- **[`isNull`](./src/utils/filter/isNull/isNull.ts)**: Function to check if a value is null
- **[`isNumber`](./src/utils/filter/isNumber/isNumber.ts)**: Function to check if a value is a number
- **[`isObject`](./src/utils/filter/isObject/isObject.ts)**: Function to check if a value is an object
- **[`isPlainObject`](./src/utils/filter/isPlainObject/isPlainObject.ts)**: Function to check if a value is a plain object
- **[`isPrimitiveObject`](./src/utils/filter/isPrimitiveObject/isPrimitiveObject.ts)**: Function to check if a value is a primitive wrapper object
- **[`isPrimitiveType`](./src/utils/filter/isPrimitiveType/isPrimitiveType.ts)**: Function to check if a value is a JavaScript primitive type
- **[`isPromise`](./src/utils/filter/isPromise/isPromise.ts)**: Function to check if a value is a Promise
- **[`isRegex`](./src/utils/filter/isRegex/isRegex.ts)**: Function to check if a value is a RegExp object
- **[`isSet`](./src/utils/filter/isSet/isSet.ts)**: Function to check if a value is a Set object
- **[`isSharedArrayBuffer`](./src/utils/filter/isSharedArrayBuffer/isSharedArrayBuffer.ts)**: Function to check if a value is a SharedArrayBuffer
- **[`isString`](./src/utils/filter/isString/isString.ts)**: Function to check if a value is a string
- **[`isSymbol`](./src/utils/filter/isSymbol/isSymbol.ts)**: Function to check if a value is a Symbol
- **[`isTruthy`](./src/utils/filter/isTruthy/isTruthy.ts)**: Function to check if a value is truthy
- **[`isFalsy`](./src/utils/filter/isFalsy/isFalsy.ts)**: Function to reliably detect falsy values with TypeScript type guard support
- **[`isTypedArray`](./src/utils/filter/isTypedArray/isTypedArray.ts)**: Function to check if a value is a TypedArray
- **[`isUndefined`](./src/utils/filter/isUndefined/isUndefined.ts)**: Function to check if a value is undefined
- **[`isValidRegexPattern`](./src/utils/filter/isValidRegexPattern/isValidRegexPattern.ts)**: Function to check if a string is a valid regex pattern
- **[`isWeakMap`](./src/utils/filter/isWeakMap/isWeakMap.ts)**: Function to check if a value is a WeakMap object
- **[`isWeakSet`](./src/utils/filter/isWeakSet/isWeakSet.ts)**: Function to check if a value is a WeakSet object

#### Function

##### Enhance

- **[`getTrackableHandler`](./src/utils/function/enhance/getTrackableHandler/getTrackableHandler.ts)**: Utility to create a wrapper function that can track and manage function execution state

##### Rate Limit

- **[`debounce`](./src/utils/function/rateLimit/debounce/debounce.ts)**: Function to delay execution until a certain time has passed with no additional calls
- **[`throttle`](./src/utils/function/rateLimit/throttle/throttle.ts)**: Function to limit the execution frequency to specified time intervals

#### Hash

- **[`Murmur3`](./src/utils/hash/murmur3/murmur3.ts)**: Class implementing the Murmur3 hash algorithm for generating hashes from strings or byte arrays
- **[`polynomialHash`](./src/utils/hash/polynomialHash/polynomialHash.ts)**: Function to convert a string to a base36 hash using a 31-based polynomial rolling hash algorithm

#### Math

- **[`abs`](./src/utils/math/abs/abs.ts)**: Function to calculate the absolute value of a number with enhanced type safety
- **[`clamp`](./src/utils/math/clamp/clamp.ts)**: Function to restrict a number to be within a specified range
- **[`combination`](./src/utils/math/combination/combination.ts)**: Function to calculate the number of combinations (n choose r) using efficient iterative method
- **[`digitSum`](./src/utils/math/digitSum/digitSum.ts)**: Function to calculate the sum of all digits in an integer
- **[`factorial`](./src/utils/math/factorial/factorial.ts)**: Function to calculate the factorial of a non-negative integer with intelligent caching
- **[`fibonacci`](./src/utils/math/fibonacci/fibonacci.ts)**: Function to calculate the nth Fibonacci number with optimized iterative algorithm and caching
- **[`fromBase`](./src/utils/math/fromBase/fromBase.ts)**: Function to convert a string representation of a number in any base (2-36) to decimal
- **[`gcd`](./src/utils/math/gcd/gcd.ts)**: Function to calculate the greatest common divisor (GCD) of two numbers using Euclidean algorithm
- **[`inRange`](./src/utils/math/inRange/inRange.ts)**: Function to check if a number falls within a specified range (inclusive)
- **[`isClose`](./src/utils/math/isClose/isClose.ts)**: Function to compare two floating-point numbers for equality within a specified tolerance, handling precision issues across all number magnitudes
- **[`isEven`](./src/utils/math/isEven/isEven.ts)**: Function to determine if a number is even using modulo operation
- **[`isOdd`](./src/utils/math/isOdd/isOdd.ts)**: Function to determine if a number is odd with proper handling for negative numbers
- **[`isPrime`](./src/utils/math/isPrime/isPrime.ts)**: Function to determine if a number is prime using optimized trial division algorithm
- **[`lcm`](./src/utils/math/lcm/lcm.ts)**: Function to calculate the least common multiple (LCM) of two numbers with precision handling
- **[`max`](./src/utils/math/max/max.ts)**: Function to find the maximum value in an array of numbers using optimized iteration
- **[`maxLite`](./src/utils/math/maxLite/maxLite.ts)**: Function to return the larger of two numbers using simple comparison
- **[`mean`](./src/utils/math/mean/mean.ts)**: Function to calculate the arithmetic mean (average) of an array of numbers
- **[`median`](./src/utils/math/median/median.ts)**: Function to calculate the median (middle value) of an array of numbers
- **[`min`](./src/utils/math/min/min.ts)**: Function to find the minimum value in an array of numbers using optimized iteration
- **[`minLite`](./src/utils/math/minLite/minLite.ts)**: Function to return the smaller of two numbers using simple comparison
- **[`permutation`](./src/utils/math/permutation/permutation.ts)**: Function to calculate the number of permutations (n permute r) using iterative method
- **[`range`](./src/utils/math/range/range.ts)**: Function to calculate the range (difference between maximum and minimum) of an array of numbers
- **[`round`](./src/utils/math/round/round.ts)**: Function to round a number to a specified number of decimal places
- **[`sum`](./src/utils/math/sum/sum.ts)**: Function to calculate the sum of all numbers in an array using optimized iteration
- **[`toBase`](./src/utils/math/toBase/toBase.ts)**: Function to convert a decimal integer to its string representation in any base (2-36)

#### Object

- **[`clone`](./src/utils/object/clone/clone.ts)**: Function to create a deep copy of an object
- **[`cloneLite`](./src/utils/object/cloneLite/cloneLite.ts)**: Function to create high-performance deep clones of simple data structures (primitives, plain objects, and arrays)
- **[`countKey`](./src/utils/object/countKey/countKey.ts)**: Function to count all enumerable properties including inherited ones
- **[`countObjectKey`](./src/utils/object/countObjectKey/countObjectKey.ts)**: Function to count only own enumerable properties of an object
- **[`deleteDataProperty`](./src/utils/object/deleteDataProperty/deleteDataProperty.ts)**: Function to delete a property with plain `delete` semantics, as the deletion counterpart of the data-property primitives
- **[`equals`](./src/utils/object/equals/equals.ts)**: Function to compare the equality of two objects
- **[`getDataProperty`](./src/utils/object/getDataProperty/getDataProperty.ts)**: Function to read a property while treating reserved member names (`__proto__`, `constructor`, `prototype`) as opaque own data
- **[`getEmptyObject`](./src/utils/object/getEmptyObject/getEmptyObject.ts)**: Function to create a truly empty object with no prototype chain
- **[`getFirstKey`](./src/utils/object/getFirstKey/getFirstKey.ts)**: Function to retrieve the first enumerable property key from an object
- **[`getObjectKeys`](./src/utils/object/getObjectKeys/getObjectKeys.ts)**: Function to return all keys of an object as an array
- **[`getSymbols`](./src/utils/object/getSymbols/getSymbols.ts)**: Function to return all symbol properties of an object as an array
- **[`hasUndefined`](./src/utils/object/hasUndefined/hasUndefined.ts)**: Function to check if an object has undefined values
- **[`isReservedName`](./src/utils/object/isReservedName/isReservedName.ts)**: Function to check whether a key is a reserved member name that must go through the data-property primitives
- **[`merge`](./src/utils/object/merge/merge.ts)**: Function to merge multiple objects
- **[`removePrototype`](./src/utils/object/removePrototype/removePrototype.ts)**: Function to remove the prototype chain from an existing object
- **[`removeUndefined`](./src/utils/object/removeUndefined/removeUndefined.ts)**: Function to remove properties with undefined values from an object
- **[`setDataProperty`](./src/utils/object/setDataProperty/setDataProperty.ts)**: Function to write a property while treating reserved member names as opaque own data, never triggering the `__proto__` setter
- **[`shallowClone`](./src/utils/object/shallowClone/shallowClone.ts)**: Function to create shallow copies of arrays and plain objects, preserving references for nested structures
- **[`sortObjectKeys`](./src/utils/object/sortObjectKeys/sortObjectKeys.ts)**: Function to sort an object's keys alphabetically
- **[`stableEquals`](./src/utils/object/equals/utils/stableEquals.ts)**: Function to compare the equality of two objects in a stable way
- **[`transformKeys`](./src/utils/object/transformKeys/transformKeys.ts)**: Function to apply a transformation function to all keys of an object
- **[`transformValues`](./src/utils/object/transformValues/transformValues.ts)**: Function to apply a transformation function to all values of an object

#### Promise

- **[`delay`](./src/utils/promise/delay/delay.ts)**: Function to return a Promise that resolves after waiting for a specified time
- **[`timeout`](./src/utils/promise/timeout/timeout.ts)**: Function to return a Promise that rejects with a timeout error after a specified time
- **[`withTimeout`](./src/utils/promise/withTimeout/withTimeout.ts)**: Function to add a timeout to a Promise, causing an error if it doesn't complete within the specified time
- **[`waitAndExecute`](./src/utils/promise/waitAndExecute/waitAndExecute.ts)**: Function to execute a function after waiting for a specified time
- **[`waitAndReturn`](./src/utils/promise/waitAndReturn/waitAndReturn.ts)**: Function to return a value after waiting for a specified time

#### Scheduler

- **[`MessageChannelScheduler`](./src/utils/scheduler/MessageChannelScheduler/MessageChannelScheduler.ts)**: Scheduler class that uses MessageChannel to control macro tasks in a fine-grained manner
  - **[`setImmediate`](./src/utils/scheduler/MessageChannelScheduler/handler.ts)**: Function to schedule a macro task using MessageChannelScheduler
  - **[`clearImmediate`](./src/utils/scheduler/MessageChannelScheduler/handler.ts)**: Function to cancel a scheduled macro task using MessageChannelScheduler
  - **[`getPendingCount`](./src/utils/scheduler/MessageChannelScheduler/handler.ts)**: Function to get the number of pending macro tasks using MessageChannelScheduler
  - **[`destroyGlobalScheduler`](./src/utils/scheduler/MessageChannelScheduler/handler.ts)**: Function to destroy the global MessageChannelScheduler
- **[`scheduleMacrotask`](./src/utils/scheduler/scheduleMacrotask/scheduleMacrotask.ts)**: Function to schedule a task in the macrotask queue
- **[`cancelMacrotask`](./src/utils/scheduler/scheduleMacrotask/scheduleMacrotask.ts)**: Function to cancel a scheduled macrotask
- **[`scheduleCancelableMacrotask`](./src/utils/scheduler/scheduleMacrotask/scheduleMacrotask.ts)**: Function to schedule a cancelable macrotask
- **[`scheduleMicrotask`](./src/utils/scheduler/scheduleMicrotask/scheduleMicrotask.ts)**: Function to schedule a task in the microtask queue
- **[`scheduleNextTick`](./src/utils/scheduler/scheduleNextTick/scheduleNextTick.ts)**: Function to schedule a task for the next tick, similar to Node.js's process.nextTick

---

## Usage Examples

### Using Cache Utilities

```typescript
import { cacheMapFactory, cacheWeakMapFactory } from '@winglet/common-utils';

// Create a WeakMap-based cache
const objectCache = cacheWeakMapFactory<string>();
const myObject = { id: 1 };
objectCache.set(myObject, 'cached value');
console.log(objectCache.get(myObject)); // 'cached value'

// Create a Map-based cache
const stringCache = cacheMapFactory<Map<string, number>>();
stringCache.set('key1', 100);
console.log(stringCache.get('key1')); // 100
```

### Using Promise Utilities

```typescript
import { delay, withTimeout } from '@winglet/common-utils';

// Using the delay function
async function delayExample() {
  console.log('Start');
  await delay(1000); // Wait for 1 second
  console.log('After 1 second');
}

// Adding a timeout to an async operation
async function fetchWithTimeout(url: string) {
  return withTimeout(() => fetch(url), 5000); // Add a 5-second timeout
}
```

### Using Array Utilities

```typescript
import { chunk } from '@winglet/common-utils/array';

// Example code:
const chunks = chunk([1, 2, 3, 4, 5, 6], 2);
console.log(chunks); // [[1, 2], [3, 4], [5, 6]]
```

### Using Function Tracking Utilities

```typescript
import { getTrackableHandler } from '@winglet/common-utils';

// Example of tracking async function execution state
const fetchUserData = async (userId: string) => {
  const response = await fetch(`/api/users/${userId}`);
  return response.json();
};

const trackableFetchUser = getTrackableHandler(fetchUserData, {
  preventConcurrent: true, // Prevent concurrent execution
  initialState: { loading: false },
  beforeExecute: (args, stateManager) => {
    stateManager.update({ loading: true });
  },
  afterExecute: (args, stateManager) => {
    stateManager.update({ loading: false });
  },
});

// Subscribe to state changes
trackableFetchUser.subscribe(() => {
  console.log('Current state:', trackableFetchUser.state);
});

// Execute function
await trackableFetchUser('user123');
console.log('Pending state:', trackableFetchUser.pending); // false
```

---

## Development Setup

```bash
# Clone repository
dir=your-albatrion && git clone https://github.com/vincent-kk/albatrion.git "$dir" && cd "$dir"

# Install dependencies
nvm use && yarn install && yarn run:all build

# Development build
yarn commonUtils build

# Run tests
yarn commonUtils test
```

---

## License

This project is licensed under the MIT License. See the \*\*[`LICENSE`](./LICENSE) file for details.

---

## Contact

For inquiries or suggestions related to the project, please create an issue.
# Graph serialization and fingerprints

Use `JSON.stringify` / `JSON.parse` for ordinary JSON. Use `stringifyGraph` /
`parseGraph` from the package root or `/object` to preserve cycles, shared
references, Date, Map, Set, BigInt, undefined, special numbers, sparse arrays and
RegExp. The output is JSON syntax, but needs `parseGraph` to restore the graph.
Functions, symbols, custom classes, binary types and accessors are rejected;
getters and `toJSON` are never invoked. User non-enumerable properties, descriptors
and frozen state are outside the data model. Recursive `omit` intentionally
removes named object/array properties before reading them.

## Migration (0.16.0)

The serializer APIs deprecated during the 0.15.0 coexistence period are removed in 0.16.0.

| Removed API | Replacement |
| --- | --- |
| `serializeNative` | `JSON.stringify` |
| `serializeObject` | `createFingerprint` (fast, shallow) |
| `serializeWithFullSortedKeys` | `createSortedFingerprint` (flattened paths) |
| `stableSerialize` | `createSafeFingerprint` or `createFingerprintFactory({ mode: 'safe' })` |

Fingerprint modes have different comparison contracts. Fast mode retains insertion
order and uses native JSON for nested values. Sorted mode flattens sorted paths and
marks cycles; both retain legacy type/delimiter ambiguities and do not compare Map/Set
contents. Safe mode handles cycles and treats Map, Set, functions, symbols and custom
instances by reference identity. Changes inside the same Map/Set do not change its key.
Safe object keys sort by default; `{ sort: false }` skips sorting. Shared and copied
subtrees, or array holes and undefined, may compare equally. These are comparison
keys, not a lossless format, cryptographic hash or fixed-size digest.

Use `createFingerprintFactory({ mode: 'fast' | 'sorted' | 'safe' })` to select a
writer once; the default mode is safe. Safe factories also accept `sort: false`.
Mutable input is recomputed by default; `{ cache: 'immutable' }` requires deeply
immutable input. Recursive `omit` applies to sorted/safe modes; fast mode omits only
root properties. Ordinary getters may run. Opaque keys are comparable only within
their module/factory identity scope. Invalidate persisted keys when migrating.

Prefixes default to `""`. Use `createFingerprint(value, { prefix: 'app:' })`
or `createFingerprintFactory({ prefix: 'app:' })` to prepend your own text.
The factory captures its prefix at creation; its generator accepts `omit`.

Graph v1 limits are 16 MiB UTF-8, 100,000 nodes, 1,000,000 total properties/entries,
and 1,000,000 cumulative array slots including holes. Invalid wire is rejected
before restored nodes are allocated. Ordinary JSON remains the fastest baseline;
graph preservation has additional validation and representation costs.
