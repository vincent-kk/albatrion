# toBase contract

## Requirements

- 정수가 아닌 값이나 2~36 범위 밖의 `base`에 각각 다른 고정 메시지로 `Error`를 던진다.
- 내부 모듈 `constant`의 `BASE_36_DIGITS`를 사용해 2~36진법 대문자 ASCII 문자열로 변환한다.

## API Contracts

- `toBase(value, base)`는 `!Number.isInteger(value)`일 때 `'toBase is only defined for integers'`를 던진다(`±Infinity`, `NaN`, 소수 포함).
- `!Number.isInteger(base) || base < 2 || base > 36`일 때 `'Base must be an integer between 2 and 36'`을 던진다.
- `0`은 `'0'`, 음수는 절대값을 변환한 결과 앞에 `'-'`를 붙여 반환한다.
- `Number.MAX_SAFE_INTEGER`를 초과하는 정수는 `Number` 저장 시 이미 자릿수 정보를 잃었을 수 있으므로 저장된 값 기준으로 변환된다.

## Acceptance Criteria

### to-base-encoding — 대문자 ASCII 진법 변환과 도메인 검증

- base 2~36의 ASCII 숫자(`0-9`)와 대문자 영문자(`A-Z`)로 변환하며, 비정수 입력과 범위를 벗어난 base에 각각 다른 메시지로 예외를 던진다.

## Last Updated

대소문자 출력 형식, 진법 범위 또는 정수·진법 검증 예외 계약이 바뀔 때 갱신합니다.
