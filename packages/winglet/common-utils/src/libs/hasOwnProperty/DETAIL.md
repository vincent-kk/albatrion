# hasOwnProperty contract

## Requirements

- `hasOwnProperty`는 `Object.prototype.hasOwnProperty.call()`을 사용해 상속 프로퍼티를 own으로 오판하지 않는다.
- `Object.prototype`이 없는 객체(`Object.create(null)`)와 `hasOwnProperty`를 가린 객체에서도 안전하게 동작한다.

## API Contracts

- `hasOwnProperty<Type>(value: Type, key: PropertyKey): key is keyof Type` — 모듈에 캐시된 `Object.prototype.hasOwnProperty.call(value, key)` 결과를 반환하고, `true`일 때 `key`를 `keyof Type`으로 좁힌다.
- 숫자·불린 원시값의 프로토타입 메서드(`'toString'`, `'valueOf'`)는 `false`를 반환하고, 문자열 원시값의 `'length'`나 배열 인덱스 문자열은 `true`를 반환한다.

## Acceptance Criteria

### own-property-guard — hasOwnProperty의 own-property 판별

- 상속 프로퍼티에는 `false`, own 프로퍼티(배열 인덱스 및 문자열 `'length'` 포함)에는 `true`를 반환한다.
- 빈 객체와 존재하지 않는 키, 숫자·불린 원시값의 상속 키에 `false`를 반환한다.

## Last Updated

own-property 판별 구현이나 타입 가드 시그니처가 바뀔 때 갱신합니다.