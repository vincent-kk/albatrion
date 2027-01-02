# isTruthy contract

## Requirements

- `isTruthy`는 JavaScript 이중 부정(`!!value`) 의미론에 따라 런타임 truthy 값을 `true`로 판별하고 `Exclude<T, Falsy>`로 타입을 좁힌다.

## API Contracts

- `isTruthy`: `!!value` 그대로이며, boxed primitive(`new Boolean(false)` 등)는 객체이므로 truthy로 취급되어 `true`를 반환한다.
- `NaN`은 런타임에는 falsy(`isTruthy(NaN) === false`)지만 `Falsy` 유니온에 `NaN` 타입이 없으므로 `Exclude<number | undefined, Falsy>`의 결과는 여전히 `number`다.

## Acceptance Criteria

### truthy-detection — truthy 및 falsy 값 판별

- `1`에 `true`를 반환한다.
- `0`, `false`, `null`, `undefined`에 `false`를 반환한다.

## Last Updated

`isTruthy`의 truthiness 판정이나 `Falsy` 제외 타입 계약이 바뀔 때 갱신합니다.
