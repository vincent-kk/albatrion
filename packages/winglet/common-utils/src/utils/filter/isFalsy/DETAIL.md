# isFalsy contract

## Requirements

- `isFalsy`는 JavaScript 논리 부정(`!value`) 의미론에 따라 런타임 falsy 값을 `true`로 판별하고 `Extract<T, Falsy>`로 타입을 좁힌다.
- `Falsy` 타입(`false | null | undefined | '' | 0 | 0n`)은 이 fractal이 소유하며 `isTruthy`가 타입 좁히기에 재사용한다.

## API Contracts

- `isFalsy`: `!value` 그대로이며, boxed primitive(`new Boolean(false)` 등)는 객체이므로 truthy로 취급되어 `false`를 반환한다.
- 타입 수준의 한계: `NaN`은 런타임에는 falsy(`isFalsy(NaN) === true`)지만 TypeScript 타입 표현이 없어 `Falsy` 유니온에 포함되지 않는다. 따라서 `isFalsy(value: number)` 참 분기에서 `NaN`이더라도 타입은 `0`으로 좁혀진다.

## Acceptance Criteria

### falsy-boxed-primitive — isFalsy의 falsy 및 박싱된 원시값 처리

- `false`/`null`/`undefined`/`''`/`0`/`-0`/`NaN`/`0n`은 `true`다.
- `new Boolean(false)`/`new String('')`/`new Number(0)`은 객체이므로 `false`를 반환한다(즉 truthy로 판정된다) — `valueOf`/`toString`이 falsy값을 반환해도 마찬가지다.

## Last Updated

`Falsy` 타입 유니온 구성이나 박싱된 원시값·특수 숫자 처리 기준이 바뀔 때 갱신합니다.
