# isSymbol — 원시 symbol 타입 가드

## Purpose

고유 `Symbol()`, 전역 레지스트리 심볼(`Symbol.for()`), well-known 심볼을 포함한 원시 `symbol` 타입을 판별하는 `isSymbol`을 소유한다.

## Conventions

- `typeof value === 'symbol'`로 판별하며 문자열 설명(`'Symbol()'`)이나 박싱된 `Object(Symbol())`은 배제한다.

## Boundaries

### Always do

- 로컬 심볼·전역 심볼·well-known 심볼 모두 `true`로 판별한다.

### Ask first

- `Object(Symbol())` 같은 박싱된 심볼 래퍼 객체를 포함하도록 변경할 경우

### Never do

- 심볼 형태 문자열이나 일반 객체를 `true`로 판정하지 않는다.
