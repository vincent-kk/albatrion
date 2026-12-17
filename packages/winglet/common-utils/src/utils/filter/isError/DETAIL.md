# isError contract

## Requirements

- `isError`는 현재 realm의 `Error` 생성자에 대한 `instanceof` 검사로 `Error` 및 하위 클래스 인스턴스를 판별한다.

## API Contracts

- `Error`, `TypeError`, `ReferenceError`, `SyntaxError`, `RangeError`, `URIError`, `EvalError`와 `Error`를 상속한 커스텀 클래스 인스턴스에 `true`를 반환한다.
- `name`·`message`·`stack` 속성을 가진 일반 객체(error-like)에는 `false`를 반환한다.
- `instanceof Error` 기반이므로 다른 realm의 `Error` 인스턴스는 `false`로 판정된다.

## Acceptance Criteria

### error-instance-detection — Error 인스턴스 및 error-like 객체 구분

- `Error`와 6종 내장 하위 에러, 커스텀 `Error` 하위 클래스 인스턴스에 `true`를 반환한다.
- `null`, `undefined`, 원시값, 일반 객체, 배열, `Date`, `RegExp`, error-like 일반 객체에 `false`를 반환한다.

## Last Updated

`Error` 판별 방식이나 cross-realm 에러 지원 정책이 바뀔 때 갱신합니다.
