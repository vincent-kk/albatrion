# getEmptyObject contract

## Requirements

- 매 호출마다 프로토타입이 `null`인 독립 빈 객체를 반환한다.

## API Contracts

- `getEmptyObject()`: `Object.create(null)`을 반환한다.
- 반환 객체는 `Object.prototype` 메서드를 직접 가지지 않으며(`instanceof Object`는 `false`), `__proto__`·`constructor`·`toString` 같은 키를 일반 속성으로 안전하게 저장할 수 있다.

## Last Updated

빈 딕셔너리 생성 방식이나 프로토타입 계약이 바뀔 때 갱신합니다.
