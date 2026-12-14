# isArrayIndex contract

## Requirements

- `isArrayIndex`는 빈 문자열이 아닌 입력이 ASCII 숫자 문자 코드(`48..57`)로만 구성되었는지 검사해 배열 인덱스 형식을 판별한다.
- 실제 배열 범위(`length`)나 `uint32` 정수 상한은 검사하지 않으며 호출자가 경계 확인을 책임진다.

## API Contracts

- `isArrayIndex(value)`: 문자열의 모든 문자가 숫자 문자 코드인지만 검사한다 — 선행 0과 `uint32` 상한을 넘는 문자열도 `true`이며, 부호·소수점·지수 표기·전각 숫자·공백은 모두 `false`다.

## Acceptance Criteria

### array-index-digit-only — isArrayIndex의 자릿수 전용 검사

- `'0'`/`'00'`/`'4294967295'`/`'4294967296'`은 모두 `true`다(선행 0과 `uint32` 상한 초과 모두 허용, 값 범위는 검증하지 않는다).
- 빈 문자열, `'+1'`, `'1.0'`/`'1.'`, `'1e3'`/`'1e5'`, 전각 숫자 `'１２３'`, `'Infinity'`/`'NaN'`/`'null'`/`'undefined'`, 앞뒤에 문자가 섞인 문자열(`'1a2'`, `'a123'`, `'123a'`)은 모두 `false`다.

## Last Updated

숫자 형식 판별 규칙이나 `uint32`·선행 0 허용 정책이 바뀔 때 갱신합니다.
