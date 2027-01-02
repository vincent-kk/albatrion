# @winglet/common-utils

[![Typescript](https://img.shields.io/badge/typescript-✔-blue.svg)]()
[![Javascript](https://img.shields.io/badge/javascript-✔-yellow.svg)]()

---

## 개요

`@winglet/common-utils`는 자바스크립트/타입스크립트 프로젝트에서 유용하게 사용할 수 있는 다양한 유틸리티 함수들을 제공하는 패키지입니다.

이 라이브러리는 캐싱, 배열 처리, 객체 조작, Promise 처리, 타입 체크 등 다양한 영역에서 자주 사용되는 기능들을 제공합니다.

---

## 설치 방법

```bash
# npm 사용
npm install @winglet/common-utils

# yarn 사용
yarn add @winglet/common-utils
```

---

## Sub-path Imports

이 패키지는 sub-path import를 지원하여 더 세분화된 가져오기를 가능하게 하고 번들 크기를 최적화합니다. 전체 패키지를 가져오지 않고 특정 모듈을 직접 가져올 수 있습니다:

```typescript
// 메인 내보내기
import { someUtility } from '@winglet/common-utils';
// 배열 유틸리티
import { chunk, intersection, unique } from '@winglet/common-utils/array';
// 콘솔 유틸리티
import { printError } from '@winglet/common-utils/console';
// 상수
import { SECOND, ARRAY_TAG } from '@winglet/common-utils/constant';
// 변환 유틸리티
import { convertMsFromDuration } from '@winglet/common-utils/convert';
// 에러 클래스
import { AbortError, BaseError } from '@winglet/common-utils/error';
// 필터 유틸리티 (타입 검사)
import {
  isArray,
  isFalsy,
  isFunction,
  isObject,
} from '@winglet/common-utils/filter';
// 함수 유틸리티
import { debounce, throttle } from '@winglet/common-utils/function';
// 해시 유틸리티
import { Murmur3 } from '@winglet/common-utils/hash';
// 라이브러리 유틸리티
import {
  cacheMapFactory,
  cacheWeakMapFactory,
} from '@winglet/common-utils/lib';
// 객체 유틸리티
import { clone, cloneLite, equals, merge } from '@winglet/common-utils/object';
// Promise 유틸리티
import { delay, timeout, withTimeout } from '@winglet/common-utils/promise';
// 스케줄러 유틸리티
import {
  scheduleMacrotask,
  scheduleMicrotask,
} from '@winglet/common-utils/scheduler';
```

### 사용 가능한 Sub-path

package.json의 exports 설정을 기반으로 합니다:

- `@winglet/common-utils` - 메인 내보내기 (모든 유틸리티)
- `@winglet/common-utils/lib` - 핵심 라이브러리 유틸리티 (캐시, 카운터, 스케줄러)
- `@winglet/common-utils/error` - 에러 클래스 및 유틸리티 (BaseError, AbortError 등)
- `@winglet/common-utils/constant` - 공통 상수 (시간, 타입 태그, 단위)
- `@winglet/common-utils/filter` - 타입 검사 및 필터링 유틸리티 (isArray, isObject, isFalsy 등)
- `@winglet/common-utils/array` - 배열 조작 유틸리티 (chunk, unique, difference 등)
- `@winglet/common-utils/console` - 콘솔 유틸리티 (printError)
- `@winglet/common-utils/convert` - 타입 변환 유틸리티 (convertMsFromDuration)
- `@winglet/common-utils/function` - 함수 유틸리티 (debounce, throttle, getTrackableHandler)
- `@winglet/common-utils/hash` - 해시 알고리즘 (Murmur3)
- `@winglet/common-utils/math` - 수학 유틸리티 (gcd, lcm, abs, minLite, maxLite, clamp 등)
- `@winglet/common-utils/object` - 객체 조작 유틸리티 (clone, cloneLite, merge, equals 등)
- `@winglet/common-utils/promise` - Promise 유틸리티 (delay, timeout, withTimeout 등)
- `@winglet/common-utils/scheduler` - 작업 스케줄링 유틸리티 (scheduleMacrotask, scheduleMicrotask 등)

---

## 호환성 안내

이 패키지는 ECMAScript 2020 (ES2020) 문법으로 작성되었습니다.

**지원 환경:**

- Node.js 14.0.0 이상
- 모던 브라우저 (ES2020 지원)

`withTimeout`에는 전역 `AbortController` 구현이 필요합니다. 지원하지 않는 환경에서는 호환 polyfill을 제공합니다. 이 기능이 없으면 원본 작업을 시작하기 전에 예외를 던집니다.

**레거시 환경 지원이 필요한 경우:**
Babel 등의 트랜스파일러를 사용하여 타겟 환경에 맞게 변환해주세요.

---

## 주요 기능

### 상수 (Constants)

- 시간 관련 상수 ([time.ts](./src/constant/time.ts))
- 타입 태그 상수 ([typeTag.ts](./src/constant/typeTag.ts))
- 단위 변환 상수 ([unit.ts](./src/constant/unit.ts))
- 함수 상수 ([function.ts](./src/constant/function.ts))

### 오류 처리 (Errors)

- **[`BaseError`](./src/errors/BaseError.ts)**: 기본 에러 클래스
- **[`AbortError`](./src/errors/AbortError.ts)**: 작업 중단에 대한 에러
- **[`InvalidTypeError`](./src/errors/InvalidTypeError.ts)**: 잘못된 타입에 대한 에러
- **[`TimeoutError`](./src/errors/TimeoutError.ts)**: 시간 초과에 대한 에러

### 유틸리티 라이브러리 (Libs)

- **[`cacheWeakMapFactory`](./src/libs/cacheWeakMapFactory/cacheWeakMapFactory.ts)**: WeakMap 기반의 캐시 생성 팩토리
- **[`cacheMapFactory`](./src/libs/cacheMapFactory/cacheMapFactory.ts)**: Map 기반의 캐시 생성 팩토리
- **[`counterFactory`](./src/libs/counterFactory/counterFactory.ts)**: 증가하는 카운터 생성 유틸리티
- **[`getKeys`](./src/libs/getKeys/getKeys.ts)**: 객체의 키를 반환하는 유틸리티
- **[`getTypeTag`](./src/libs/getTypeTag/getTypeTag.ts)**: JavaScript 값의 내부 타입 태그를 얻는 함수
- **[`hasOwnProperty`](./src/libs/hasOwnProperty/hasOwnProperty.ts)**: 객체가 특정 속성을 가지고 있는지 확인하는 함수
- **[`random`](./src/libs/random/random.ts)**: 난수 생성 관련 유틸리티

### 유틸리티 함수 (Utils)

#### 배열 (Array)

- **[`at`](./src/utils/array/at/at.ts)**: 배열에서 지정한 인덱스의 요소를 반환하는 함수
- **[`chunk`](./src/utils/array/chunk/chunk.ts)**: 배열을 지정된 크기의 청크(덩어리)로 분할하는 함수
- **[`difference`](./src/utils/array/difference/difference.ts)**: 첫 번째 배열에는 있지만 다른 배열에는 없는 요소만 반환하는 함수
- **[`differenceBy`](./src/utils/array/differenceBy/differenceBy.ts)**: 반복자 함수에 의해 처리된 결과를 기준으로 배열 간 차이를 계산하는 함수
- **[`differenceLite`](./src/utils/array/differenceLite/differenceLite.ts)**: 작은 배열(< 100개 요소)에 최적화된 경량 difference 함수
- **[`differenceWith`](./src/utils/array/differenceWith/differenceWith.ts)**: 비교자 함수를 사용하여 배열 간 차이를 계산하는 함수
- **[`forEach`](./src/utils/array/forEach/forEach.ts)**: 배열의 각 요소에 대해 주어진 함수를 실행하는 함수
- **[`forEachDual`](./src/utils/array/forEachDual/forEachDual.ts)**: 두 배열의 요소를 동시에 순회하며 함수를 실행하는 함수
- **[`forEachReverse`](./src/utils/array/forEachReverse/forEachReverse.ts)**: 배열의 요소를 역순으로 순회하며 함수를 실행하는 함수
- **[`groupBy`](./src/utils/array/groupBy/groupBy.ts)**: 반복자 함수의 결과에 따라 배열 요소를 그룹화하는 함수
- **[`intersection`](./src/utils/array/intersection/intersection.ts)**: 모든 배열에 공통으로 존재하는 요소만 반환하는 함수
- **[`intersectionBy`](./src/utils/array/intersectionBy/intersectionBy.ts)**: 반복자 함수에 의해 처리된 결과를 기준으로 배열 간 교집합을 계산하는 함수
- **[`intersectionLite`](./src/utils/array/intersectionLite/intersectionLite.ts)**: 작은 배열(< 100개 요소)에 최적화된 경량 intersection 함수
- **[`intersectionWith`](./src/utils/array/intersectionWith/intersectionWith.ts)**: 비교자 함수를 사용하여 배열 간 교집합을 계산하는 함수
- **[`map`](./src/utils/array/map/map.ts)**: 배열의 각 요소에 함수를 적용하고 그 결과로 새 배열을 생성하는 함수
- **[`unique`](./src/utils/array/unique/unique.ts)**: 배열에서 중복 요소를 제거하고 고유한 요소만 반환하는 함수
- **[`uniqueBy`](./src/utils/array/uniqueBy/uniqueBy.ts)**: 반복자 함수에 의해 처리된 결과를 기준으로 고유한 요소만 반환하는 함수
- **[`uniqueWith`](./src/utils/array/uniqueWith/uniqueWith.ts)**: 비교자 함수를 사용하여 고유한 요소만 반환하는 함수
- **[`primitiveArrayEqual`](./src/utils/array/primitiveArrayEqual/primitiveArrayEqual.ts)**: 두 배열이 동일한 원시 값들을 가지고 있는지 비교하는 함수

#### 콘솔 (Console)

- **[`printError`](./src/utils/console/printError/printError.ts)**: 오류 객체를 콘솔에 정형화된 방식으로 출력하는 함수

#### 변환 (Convert)

- **[`convertMsFromDuration`](./src/utils/convert/convertMsFromDuration/convertMsFromDuration.ts)**: 단일 단위 기간 문자열(예: '90m', '5s')을 밀리초로 변환하는 함수

#### DataLoader

DataLoader는 별도 패키지 `@winglet/data-loader`에 있습니다.

#### 필터 (Filter)

- **[`isArray`](./src/utils/filter/isArray/isArray.ts)**: 값이 배열인지 확인하는 함수
- **[`isArrayBuffer`](./src/utils/filter/isArrayBuffer/isArrayBuffer.ts)**: 값이 ArrayBuffer인지 확인하는 함수
- **[`isArrayIndex`](./src/utils/filter/isArrayIndex/isArrayIndex.ts)**: 값이 유효한 배열 인덱스인지 확인하는 함수
- **[`isArrayLike`](./src/utils/filter/isArrayLike/isArrayLike.ts)**: 값이 배열과 유사한 객체인지 확인하는 함수
- **[`isBlob`](./src/utils/filter/isBlob/isBlob.ts)**: 값이 Blob 객체인지 확인하는 함수
- **[`isBoolean`](./src/utils/filter/isBoolean/isBoolean.ts)**: 값이 Boolean 타입인지 확인하는 함수
- **[`isBuffer`](./src/utils/filter/isBuffer/isBuffer.ts)**: 값이 Buffer 객체인지 확인하는 함수
- **[`isCloneable`](./src/utils/filter/isCloneable/isCloneable.ts)**: 값이 복제 가능한 객체인지 확인하는 함수
- **[`isDataView`](./src/utils/filter/isDataView/isDataView.ts)**: 값이 DataView 객체인지 확인하는 함수
- **[`isDate`](./src/utils/filter/isDate/isDate.ts)**: 값이 Date 객체인지 확인하는 함수
- **[`isEmptyArray`](./src/utils/filter/isEmptyArray/isEmptyArray.ts)**: 배열이 비어있는지 확인하는 함수
- **[`isEmptyObject`](./src/utils/filter/isEmptyObject/isEmptyObject.ts)**: 객체가 비어있는지 확인하는 함수
- **[`isEmptyPlainObject`](./src/utils/filter/isEmptyPlainObject/isEmptyPlainObject.ts)**: 일반 객체가 비어있는지 확인하는 함수
- **[`isEmpty`](./src/utils/filter/isEmpty/isEmpty.ts)**: 값이 비어있는지 확인하는 함수 (null, undefined, 빈 문자열, 빈 배열, 빈 객체 등). 다른 realm의 Map과 Set은 size 대신 열거 가능한 자기 속성으로 판정하므로 값이 있어도 비어 있다고 판정될 수 있습니다.
- **[`isError`](./src/utils/filter/isError/isError.ts)**: 값이 Error 객체인지 확인하는 함수
- **[`isFile`](./src/utils/filter/isFile/isFile.ts)**: 값이 File 객체인지 확인하는 함수
- **[`isFunction`](./src/utils/filter/isFunction/isFunction.ts)**: 값이 함수인지 확인하는 함수
- **[`isInteger`](./src/utils/filter/isInteger/isInteger.ts)**: 값이 정수인지 확인하는 함수
- **[`isMap`](./src/utils/filter/isMap/isMap.ts)**: 값이 Map 객체인지 확인하는 함수
- **[`isNil`](./src/utils/filter/isNil/isNil.ts)**: 값이 null 또는 undefined인지 확인하는 함수
- **[`isNotNil`](./src/utils/filter/isNotNil/isNotNil.ts)**: 값이 null 또는 undefined가 아닌지 확인하는 함수
- **[`isNull`](./src/utils/filter/isNull/isNull.ts)**: 값이 null인지 확인하는 함수
- **[`isNumber`](./src/utils/filter/isNumber/isNumber.ts)**: 값이 숫자인지 확인하는 함수
- **[`isObject`](./src/utils/filter/isObject/isObject.ts)**: 값이 객체인지 확인하는 함수
- **[`isPlainObject`](./src/utils/filter/isPlainObject/isPlainObject.ts)**: 값이 일반 객체인지 확인하는 함수
- **[`isPrimitiveObject`](./src/utils/filter/isPrimitiveObject/isPrimitiveObject.ts)**: 값이 원시 타입 래퍼 객체인지 확인하는 함수
- **[`isPrimitiveType`](./src/utils/filter/isPrimitiveType/isPrimitiveType.ts)**: 값이 JavaScript 원시 타입인지 확인하는 함수
- **[`isPromise`](./src/utils/filter/isPromise/isPromise.ts)**: 값이 Promise 객체인지 확인하는 함수
- **[`isRegex`](./src/utils/filter/isRegex/isRegex.ts)**: 값이 정규 표현식 객체인지 확인하는 함수
- **[`isSet`](./src/utils/filter/isSet/isSet.ts)**: 값이 Set 객체인지 확인하는 함수
- **[`isSharedArrayBuffer`](./src/utils/filter/isSharedArrayBuffer/isSharedArrayBuffer.ts)**: 값이 SharedArrayBuffer인지 확인하는 함수
- **[`isString`](./src/utils/filter/isString/isString.ts)**: 값이 문자열인지 확인하는 함수
- **[`isSymbol`](./src/utils/filter/isSymbol/isSymbol.ts)**: 값이 Symbol인지 확인하는 함수
- **[`isTruthy`](./src/utils/filter/isTruthy/isTruthy.ts)**: 값이 truthy인지 확인하는 함수
- **[`isFalsy`](./src/utils/filter/isFalsy/isFalsy.ts)**: falsy 값을 안전하게 감지하는 함수 (TypeScript 타입 가드 지원)
- **[`isTypedArray`](./src/utils/filter/isTypedArray/isTypedArray.ts)**: 값이 TypedArray인지 확인하는 함수
- **[`isUndefined`](./src/utils/filter/isUndefined/isUndefined.ts)**: 값이 undefined인지 확인하는 함수
- **[`isValidRegexPattern`](./src/utils/filter/isValidRegexPattern/isValidRegexPattern.ts)**: 문자열이 유효한 정규 표현식 패턴인지 확인하는 함수
- **[`isWeakMap`](./src/utils/filter/isWeakMap/isWeakMap.ts)**: 값이 WeakMap 객체인지 확인하는 함수
- **[`isWeakSet`](./src/utils/filter/isWeakSet/isWeakSet.ts)**: 값이 WeakSet 객체인지 확인하는 함수

#### 함수 (Function)

##### 함수 기능 추가 (Enhance)

- **[`getTrackableHandler`](./src/utils/function/enhance/getTrackableHandler/getTrackableHandler.ts)**: 함수 실행 상태를 추적하고 관리할 수 있는 래퍼 함수를 생성하는 유틸리티

##### 실행 빈도 제어 (Rate Limit)

- **[`debounce`](./src/utils/function/rateLimit/debounce/debounce.ts)**: 함수 호출을 지연시키고, 일정 시간 동안 추가 호출이 없을 때만 실행하는 함수
- **[`throttle`](./src/utils/function/rateLimit/throttle/throttle.ts)**: 함수 호출 빈도를 제한하여 일정 시간 간격으로만 실행되도록 하는 함수

#### 해시 (Hash)

- **[`Murmur3`](./src/utils/hash/murmur3/murmur3.ts)**: Murmur3 해시 알고리즘을 구현한 클래스로, 문자열 또는 바이트 배열의 해시를 생성
- **[`polynomialHash`](./src/utils/hash/polynomialHash/polynomialHash.ts)**: 31-based polynomial rolling hash 알고리즘을 구현한 함수로, 문자열을 base36 해시로 변환하는 함수

#### 수학 (Math)

- **[`abs`](./src/utils/math/abs/abs.ts)**: 향상된 타입 안전성을 제공하는 숫자의 절댓값을 계산하는 함수
- **[`clamp`](./src/utils/math/clamp/clamp.ts)**: 숫자를 지정된 범위 내로 제한하는 함수
- **[`combination`](./src/utils/math/combination/combination.ts)**: 효율적인 반복 방법을 사용하여 조합의 수(n choose r)를 계산하는 함수
- **[`digitSum`](./src/utils/math/digitSum/digitSum.ts)**: 정수의 모든 자릿수의 합을 계산하는 함수
- **[`factorial`](./src/utils/math/factorial/factorial.ts)**: 지능적인 캐싱을 통해 음이 아닌 정수의 팩토리얼을 계산하는 함수
- **[`fibonacci`](./src/utils/math/fibonacci/fibonacci.ts)**: 최적화된 반복 알고리즘과 캐싱을 사용하여 n번째 피보나치 수를 계산하는 함수
- **[`fromBase`](./src/utils/math/fromBase/fromBase.ts)**: 임의의 진법(2-36)으로 표현된 숫자 문자열을 10진수로 변환하는 함수
- **[`gcd`](./src/utils/math/gcd/gcd.ts)**: 유클리드 호제법을 사용하여 두 수의 최대공약수(GCD)를 계산하는 함수
- **[`inRange`](./src/utils/math/inRange/inRange.ts)**: 숫자가 지정된 범위(포함) 내에 있는지 확인하는 함수
- **[`isClose`](./src/utils/math/isClose/isClose.ts)**: 지정된 허용 오차 내에서 두 부동소수점 숫자의 동등성을 비교하는 함수로, 모든 숫자 크기에서 정밀도 문제를 처리
- **[`isEven`](./src/utils/math/isEven/isEven.ts)**: 모듈로 연산을 사용하여 숫자가 짝수인지 판단하는 함수
- **[`isOdd`](./src/utils/math/isOdd/isOdd.ts)**: 음수에 대한 적절한 처리로 숫자가 홀수인지 판단하는 함수
- **[`isPrime`](./src/utils/math/isPrime/isPrime.ts)**: 최적화된 시행착오 나눗셈 알고리즘을 사용하여 숫자가 소수인지 판단하는 함수
- **[`lcm`](./src/utils/math/lcm/lcm.ts)**: 정밀도 처리를 통해 두 수의 최소공배수(LCM)를 계산하는 함수
- **[`max`](./src/utils/math/max/max.ts)**: 최적화된 반복을 사용하여 숫자 배열에서 최댓값을 찾는 함수
- **[`maxLite`](./src/utils/math/maxLite/maxLite.ts)**: 간단한 비교를 사용하여 두 숫자 중 더 큰 값을 반환하는 함수
- **[`mean`](./src/utils/math/mean/mean.ts)**: 숫자 배열의 산술 평균(평균값)을 계산하는 함수
- **[`median`](./src/utils/math/median/median.ts)**: 숫자 배열의 중간값(중앙값)을 계산하는 함수
- **[`min`](./src/utils/math/min/min.ts)**: 최적화된 반복을 사용하여 숫자 배열에서 최솟값을 찾는 함수
- **[`minLite`](./src/utils/math/minLite/minLite.ts)**: 간단한 비교를 사용하여 두 숫자 중 더 작은 값을 반환하는 함수
- **[`permutation`](./src/utils/math/permutation/permutation.ts)**: 반복 방법을 사용하여 순열의 수(n permute r)를 계산하는 함수
- **[`range`](./src/utils/math/range/range.ts)**: 숫자 배열의 범위(최댓값과 최솟값의 차이)를 계산하는 함수
- **[`round`](./src/utils/math/round/round.ts)**: 숫자를 지정된 소수점 자리수로 반올림하는 함수
- **[`sum`](./src/utils/math/sum/sum.ts)**: 최적화된 반복을 사용하여 배열의 모든 숫자의 합을 계산하는 함수
- **[`toBase`](./src/utils/math/toBase/toBase.ts)**: 10진 정수를 임의의 진법(2-36)으로 표현된 문자열로 변환하는 함수

#### 객체 (Object)

- **[`clone`](./src/utils/object/clone/clone.ts)**: 객체의 깊은 복사본을 생성하는 함수
- **[`cloneLite`](./src/utils/object/cloneLite/cloneLite.ts)**: 단순 데이터 구조(원시값, 일반 객체, 배열)의 고성능 깊은 복사를 생성하는 함수
- **[`countKey`](./src/utils/object/countKey/countKey.ts)**: 상속된 속성을 포함한 모든 열거 가능한 속성을 세는 함수
- **[`countObjectKey`](./src/utils/object/countObjectKey/countObjectKey.ts)**: 객체의 자체 열거 가능한 속성만 세는 함수
- **[`deleteDataProperty`](./src/utils/object/deleteDataProperty/deleteDataProperty.ts)**: 데이터 속성 프리미티브의 삭제 대응으로, 일반 `delete` 의미론으로 속성을 제거하는 함수
- **[`equals`](./src/utils/object/equals/equals.ts)**: 두 객체의 동등성을 비교하는 함수
- **[`getDataProperty`](./src/utils/object/getDataProperty/getDataProperty.ts)**: 예약 멤버 이름(`__proto__`, `constructor`, `prototype`)을 불투명한 own 데이터로 취급하며 속성을 읽는 함수
- **[`getEmptyObject`](./src/utils/object/getEmptyObject/getEmptyObject.ts)**: 프로토타입 체인이 없는 진정한 빈 객체를 생성하는 함수
- **[`getFirstKey`](./src/utils/object/getFirstKey/getFirstKey.ts)**: 객체에서 첫 번째 열거 가능한 속성 키를 가져오는 함수
- **[`getObjectKeys`](./src/utils/object/getObjectKeys/getObjectKeys.ts)**: 객체의 모든 키를 배열로 반환하는 함수
- **[`getSymbols`](./src/utils/object/getSymbols/getSymbols.ts)**: 객체의 모든 심볼 속성을 배열로 반환하는 함수
- **[`hasUndefined`](./src/utils/object/hasUndefined/hasUndefined.ts)**: 객체에 undefined 값이 있는지 확인하는 함수
- **[`isReservedName`](./src/utils/object/isReservedName/isReservedName.ts)**: 키가 데이터 속성 프리미티브를 경유해야 하는 예약 멤버 이름인지 판별하는 함수
- **[`merge`](./src/utils/object/merge/merge.ts)**: 여러 객체를 병합하는 함수
- **[`removePrototype`](./src/utils/object/removePrototype/removePrototype.ts)**: 기존 객체에서 프로토타입 체인을 제거하는 함수
- **[`removeUndefined`](./src/utils/object/removeUndefined/removeUndefined.ts)**: 객체에서 undefined 값을 가진 속성을 제거하는 함수
- **[`setDataProperty`](./src/utils/object/setDataProperty/setDataProperty.ts)**: 예약 멤버 이름을 불투명한 own 데이터로 취급하며 `__proto__` setter를 트리거하지 않고 속성을 쓰는 함수
- **[`shallowClone`](./src/utils/object/shallowClone/shallowClone.ts)**: 배열과 일반 객체의 얕은 복사본을 생성하는 함수 (중첩 구조의 참조는 유지)
- **[`sortObjectKeys`](./src/utils/object/sortObjectKeys/sortObjectKeys.ts)**: 객체의 키를 알파벳 순으로 정렬하는 함수
- **[`stableEquals`](./src/utils/object/equals/utils/stableEquals.ts)**: 안정적인 방식으로 두 객체의 동등성을 비교하는 함수
- **[`transformKeys`](./src/utils/object/transformKeys/transformKeys.ts)**: 객체의 모든 키에 변환 함수를 적용하는 함수
- **[`transformValues`](./src/utils/object/transformValues/transformValues.ts)**: 객체의 모든 값에 변환 함수를 적용하는 함수

#### Promise

- **[`delay`](./src/utils/promise/delay/delay.ts)**: 지정된 시간 동안 대기한 후 해결되는 Promise를 반환하는 함수
- **[`timeout`](./src/utils/promise/timeout/timeout.ts)**: 지정된 시간 후에 타임아웃 오류와 함께 거부되는 Promise를 반환하는 함수
- **[`withTimeout`](./src/utils/promise/withTimeout/withTimeout.ts)**: Promise에 타임아웃을 추가하는 함수로, 지정된 시간 내에 완료되지 않으면 오류 발생
- **[`waitAndExecute`](./src/utils/promise/waitAndExecute/waitAndExecute.ts)**: 지정된 시간을 기다린 후 함수를 실행하는 함수
- **[`waitAndReturn`](./src/utils/promise/waitAndReturn/waitAndReturn.ts)**: 지정된 시간을 기다린 후 값을 반환하는 함수

#### 스케줄러 (Scheduler)

- **[`MessageChannelScheduler`](./src/utils/scheduler/MessageChannelScheduler/MessageChannelScheduler.ts)**: 메시지 채널을 사용하여 매크로태스크를 정교하게 제어하는 클래스
  - **[`setImmediate`](./src/utils/scheduler/MessageChannelScheduler/handler.ts)**: MessageChannelScheduler 기반으로 매크로태스크를 예약하는 함수
  - **[`clearImmediate`](./src/utils/scheduler/MessageChannelScheduler/handler.ts)**: MessageChannelScheduler 기반으로 예약된 매크로태스크를 취소하는 함수
  - **[`getPendingCount`](./src/utils/scheduler/MessageChannelScheduler/handler.ts)**: MessageChannelScheduler 기반으로 대기 중인 매크로태스크의 개수를 반환하는 함수
  - **[`destroyGlobalScheduler`](./src/utils/scheduler/MessageChannelScheduler/handler.ts)**: MessageChannelScheduler 기반으로 전역 스케줄러를 종료하는 함수
- **[`scheduleMacrotask`](./src/utils/scheduler/scheduleMacrotask/scheduleMacrotask.ts)**: 매크로태스크 큐에 작업을 예약하는 함수
- **[`cancelMacrotask`](./src/utils/scheduler/scheduleMacrotask/scheduleMacrotask.ts)**: 예약된 매크로태스크를 취소하는 함수
- **[`scheduleCancelableMacrotask`](./src/utils/scheduler/scheduleMacrotask/scheduleMacrotask.ts)**: 취소 가능한 매크로태스크를 예약하는 함수
- **[`scheduleMicrotask`](./src/utils/scheduler/scheduleMicrotask/scheduleMicrotask.ts)**: 마이크로태스크 큐에 작업을 예약하는 함수
- **[`scheduleNextTick`](./src/utils/scheduler/scheduleNextTick/scheduleNextTick.ts)**: Node.js의 process.nextTick과 유사한 방식으로 다음 틱에 작업을 예약하는 함수

---

## 사용 예제

### Cache 유틸리티 사용하기

```typescript
import { cacheMapFactory, cacheWeakMapFactory } from '@winglet/common-utils';

// WeakMap 기반 캐시 생성
const objectCache = cacheWeakMapFactory<string>();
const myObject = { id: 1 };
objectCache.set(myObject, 'cached value');
console.log(objectCache.get(myObject)); // 'cached value'

// Map 기반 캐시 생성
const stringCache = cacheMapFactory<Map<string, number>>();
stringCache.set('key1', 100);
console.log(stringCache.get('key1')); // 100
```

### Promise 유틸리티 사용하기

```typescript
import { delay, withTimeout } from '@winglet/common-utils';

// 지연 함수 사용
async function delayExample() {
  console.log('시작');
  await delay(1000); // 1초 대기
  console.log('1초 후');
}

// 비동기 작업에 타임아웃 추가하기
async function fetchWithTimeout(url: string) {
  return withTimeout(() => fetch(url), 5000); // 5초 타임아웃 추가
}
```

### 배열 유틸리티 사용하기

```typescript
import { chunk } from '@winglet/common-utils/array';

// 예제 코드:
const chunks = chunk([1, 2, 3, 4, 5, 6], 2);
console.log(chunks); // [[1, 2], [3, 4], [5, 6]]
```

### 함수 추적 유틸리티 사용하기

```typescript
import { getTrackableHandler } from '@winglet/common-utils';

// 비동기 함수 실행 상태를 추적하는 예제
const fetchUserData = async (userId: string) => {
  const response = await fetch(`/api/users/${userId}`);
  return response.json();
};

const trackableFetchUser = getTrackableHandler(fetchUserData, {
  preventConcurrent: true, // 동시 실행 방지
  initialState: { loading: false },
  beforeExecute: (args, stateManager) => {
    stateManager.update({ loading: true });
  },
  afterExecute: (args, stateManager) => {
    stateManager.update({ loading: false });
  },
});

// 상태 변경 감지
trackableFetchUser.subscribe(() => {
  console.log('Current state:', trackableFetchUser.state);
});

// 함수 실행
await trackableFetchUser('user123');
console.log('Pending state:', trackableFetchUser.pending); // false
```

---

## 개발 환경 설정

```bash
# 저장소 클론
dir=your-albatrion && git clone https://github.com/vincent-kk/albatrion.git "$dir" && cd "$dir"

# 의존성 설치
nvm use && yarn install && yarn run:all build

# 개발 빌드
yarn commonUtils build

# 테스트 실행
yarn commonUtils test
```

---

## 라이선스

이 프로젝트는 MIT 라이선스 하에 제공됩니다. 자세한 내용은 \*\*[`LICENSE`](./LICENSE) 파일을 참조하세요.

## 연락처

이 프로젝트에 관한 질문이나 제안이 있으시면 이슈를 생성해 주세요.
# 그래프 직렬화와 비교 키

일반 JSON에는 `JSON.stringify` / `JSON.parse`를 사용합니다. 패키지 root 또는
`/object`의 `stringifyGraph` / `parseGraph`는 순환·공유 참조, Date, Map, Set,
BigInt, undefined, 특수 숫자, 희소 배열, RegExp를 보존합니다. 문자열은 JSON
문법이지만 원본 복원에는 전용 `parseGraph`가 필요합니다. 함수·symbol·사용자
클래스·binary 타입·accessor는 거부하며 getter와 toJSON을 호출하지 않습니다.
사용자 non-enumerable 속성, descriptor, frozen 상태는 보존 범위 밖입니다.
`omit`은 object/array 속성 이름을 재귀적으로 제외하는 의도적인 데이터 손실입니다.

## 마이그레이션 (0.16.0)

0.15.0 공존 기간에 deprecated 처리한 serializer API를 0.16.0에서 제거했습니다.

| 제거된 API | 대체 경로 |
| --- | --- |
| `serializeNative` | `JSON.stringify` |
| `serializeObject` | `createFingerprint` (빠른 shallow 키) |
| `serializeWithFullSortedKeys` | `createSortedFingerprint` (정렬된 경로) |
| `stableSerialize` | `createSafeFingerprint` 또는 `createFingerprintFactory({ mode: 'safe' })` |

빠른 모드는 삽입 순서를 따르고 중첩 값에 native JSON을 사용합니다. 정렬 모드는
경로를 펼치고 순환을 marker로 표시합니다. 두 모드는 기존 타입·구분자의 모호성을
유지하며 Map/Set 내용을 비교하지 않습니다. 안전한 모드는 순환을 처리하고
Map·Set·함수·symbol·사용자 인스턴스를 참조 identity로 비교합니다. 같은 Map/Set의
내부 변경은 키를 바꾸지 않습니다. 안전한 모드는 기본적으로 정렬하며
`{ sort: false }`로 정렬을 생략할 수 있습니다. 공유/복사 subtree, 배열 hole/undefined는
같은 키일 수 있습니다. 복원 형식이나 암호학적·고정 길이 hash가 아닙니다.

factory는 `{ mode: 'fast' | 'sorted' | 'safe' }`로 방식을 선택하며 기본값은 safe입니다.
safe factory에는 `sort: false`도 지정할 수 있습니다. 기본은 mutable 입력 재계산이며
`{ cache: 'immutable' }`은 깊은 불변성을 보장할 때만 사용합니다. omit은 sorted/safe에서
재귀 적용하고 fast에서는 root에만 적용합니다. 일반 getter는 실행될 수 있습니다.
opaque 키는 동일 module/factory 범위에서만 비교하며 기존 저장 키는 이전 시 무효화합니다.

prefix 기본값은 `""`입니다. `createFingerprint(value, { prefix: 'app:' })`
또는 `createFingerprintFactory({ prefix: 'app:' })`로 접두사를 지정할 수 있습니다.
factory의 prefix는 생성 시 고정하며 반환 생성기의 호출 옵션은 omit입니다.

graph v1은 UTF-8 16 MiB, node 100,000개, 총 속성/entry 1,000,000개, hole을
포함한 누적 배열 길이 1,000,000을 제한합니다. 복원 node 할당 전에 wire를
검증합니다. 일반 JSON은 native를 기본으로 사용하며 graph 보존에는 추가 비용이 듭니다.
