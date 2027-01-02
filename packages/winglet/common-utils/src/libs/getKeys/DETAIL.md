# getKeys contract

## Requirements

- `getKeys`는 배열이면 문자열 인덱스를, 객체면 own enumerable 문자열 키를, 그 외 값이면 `for...in` + own-property 검사 결과를 반환하며 `null`/`undefined`/원시값(문자열 제외)에는 빈 배열을 반환한다.
- own-property 검사는 형제 `hasOwnProperty` fractal에 위임한다.

## API Contracts

- `getKeys<Value>(value: Value): string[]` — 반환값은 항상 문자열 키 배열이다.
- 배열 입력(`Array.isArray(value)`)은 희소 여부를 구분하지 않고 `0`부터 `value.length - 1`까지의 문자열 인덱스를 반환한다.
- `null`이 아닌 객체 입력(`value && typeof value === 'object'`)은 `Object.keys(value)`로 own enumerable 문자열 키만 반환한다(`Object.create(null)` 포함, 심볼 키 제외).
- 문자열 등 그 외 입력은 `for...in` 루프에서 `hasOwnProperty(value, key)`가 참인 키를 수집하므로 문자열에서는 문자 인덱스(`'0'`, `'1'`, ...)를, `null`/`undefined`/숫자/불린에서는 빈 배열을 반환한다.

## Acceptance Criteria

### key-extraction — getKeys의 타입별 키 추출

- `getKeys`는 배열에서 문자열 인덱스 배열을, 일반 객체에서 own enumerable 키만, `null`/`undefined`/숫자/불린에서 빈 배열을, `Object.create(null)` 객체에서도 own 키를 반환한다.
- 문자열 입력에서는 문자 인덱스 문자열 배열을 반환하고, 심볼 키는 결과에 포함하지 않는다.

## Last Updated

배열 인덱스 처리, 비객체 폴백, 또는 심볼/열거 키 포함 범위가 바뀔 때 갱신합니다.