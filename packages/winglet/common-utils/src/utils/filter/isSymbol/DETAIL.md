# isSymbol contract

## Requirements

- `isSymbol`은 `typeof value === 'symbol'`로 원시 `symbol` 값만 `true`로 판별한다.

## API Contracts

- `Symbol()`, `Symbol('desc')`, `Symbol.for('key')`, `Symbol.iterator` 등 모든 원시 심볼에 `true`를 반환하며, 문자열과 박싱된 심볼 객체(`Object(Symbol())`)에는 `false`를 반환한다.

## Last Updated

`isSymbol`의 원시 심볼 판별 범위가 바뀔 때 갱신합니다.
