# fromBase contract

## Requirements

- 2~36진법의 ASCII 숫자·영문자만 허용하며 잘못된 입력 형식, 범위 밖 base, 유효하지 않은 자릿수에 각각 다른 고정 메시지로 `Error`를 던진다.
- 로캘·유니코드 case-folding 없이 순수 ASCII 대소문자만 동등하게 파싱한다.

## API Contracts

- `fromBase(value, base)`는 `typeof value !== 'string' || value.length === 0`이거나 `'-'`처럼 부호 뒤에 자릿수가 없으면 `'Value must be a non-empty string'`을 던진다.
- `!Number.isInteger(base) || base < 2 || base > 36`이면 `'Base must be an integer between 2 and 36'`을 던진다.
- 각 문자를 `code | 32`로 ASCII 범위(`0-9`, `a-z`)에서 해석해 `digit === -1 || digit >= base`이면 `` `Invalid digit '${char}' for base ${base}` ``를 던진다. `'ı'`, `'ſ'`, `'ß'`, `'ﬀ'` 같은 비ASCII 유니코드 문자는 모두 이 예외로 거부된다.
- 유효한 `'-0'` 입력은 `-0`을 반환해 부호를 보존한다.

## Acceptance Criteria

### from-base-strict-ascii — 엄격한 ASCII 기수 파싱과 오류 구분

- base 2~36의 ASCII 숫자·영문자를 지원하고 ASCII 대소문자를 구분하지 않으며, 비ASCII 유사 문자는 `Invalid digit` 예외로 거부한다.
- 잘못된 자릿수·범위를 벗어난 base·빈 문자열(부호만 있는 `'-'` 포함)에 각각 다른 메시지로 예외를 던진다.

## Last Updated

허용 문자 집합, 부호·공백 처리 규칙 또는 오류 메시지 계약이 바뀔 때 갱신합니다.
