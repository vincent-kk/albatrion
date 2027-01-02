# isDate contract

## Requirements

- `isDate`는 현재 realm의 `Date` 생성자에 대한 `instanceof` 검사로 `Date` 인스턴스 여부를 판별한다.

## API Contracts

- `new Date('invalid')`처럼 내부 시간이 `NaN`인 Invalid Date 인스턴스도 `Date` 인스턴스이므로 `true`를 반환한다. 유효한 시각인지 확인하는 책임은 호출자에게 있다.
- 날짜 문자열이나 숫자 타임스탬프에는 `false`를 반환한다.

## Acceptance Criteria

### date-instance-detection — Date 인스턴스 및 Invalid Date 판별

- 유효한 `Date` 인스턴스뿐 아니라 `new Date('invalid')`, `new Date('2024-13-45')`에도 `true`를 반환한다.
- `null`, `undefined`, 숫자, 날짜 문자열, 일반 객체, 배열, `RegExp`에 `false`를 반환한다.

## Last Updated

Invalid Date 취급이나 cross-realm `Date` 판별 정책이 바뀔 때 갱신합니다.
