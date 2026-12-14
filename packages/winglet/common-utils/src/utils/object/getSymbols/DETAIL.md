# getSymbols contract

## Requirements

- 입력 객체를 변형하지 않으며, 비열거 심볼과 상속 심볼을 제외한 열거 가능 own 심볼만 반환한다.
- `Object.create(null)` 객체에서도 예외 없이 열거 가능 여부를 검사한다.

## API Contracts

- `getSymbols(object)`: `Object.getOwnPropertySymbols(object)`의 각 심볼에 대해 `Object.prototype.propertyIsEnumerable.call(object, k)`가 참인 항목만 정의 순서대로 새 배열에 담아 반환한다.

## Last Updated

심볼 열거 가능 판정 또는 추출 범위 계약이 바뀔 때 갱신합니다.
