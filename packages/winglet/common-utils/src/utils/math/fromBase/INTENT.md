# fromBase — 2~36진법 문자열 파싱

## Purpose

2~36진법 문자열을 10진 숫자로 파싱하되, `parseInt`의 부분 파싱 관대함과 유니코드 case-folding(`toUpperCase()`) 함정을 막고 엄격한 ASCII 기수 검증을 강제한다.

## Conventions

- 자릿수 판별은 ASCII 코드 범위(`0-9`, `a-z`, `A-Z`)와 비트 OR(`code | 32`)만 사용한다.
- `'-'` 단독 문자열, 빈 문자열, 비문자열, 잘못된 `base`, 범위 밖 자릿수를 서로 다른 명시적 `Error` 메시지로 거부한다.

## Boundaries

### Always do

- 비ASCII 문자(`ı`, `ſ`, `ß`, `ﬀ` 등)가 대소문자 변환으로 ASCII 기수로 오인되지 않도록 ASCII 코드 범위 검사를 유지한다.
- 부호만 있는 `'-'` 입력 거부 및 `'-0'`의 `-0` 보존 동작을 유지한다.

### Ask first

- `parseInt`처럼 앞뒤 공백, `'+'` 부호 또는 `'0x'` 접두사를 허용하도록 입력 문법을 넓히는 변경

### Never do

- `String.prototype.toUpperCase`나 `toLowerCase`로 정규화해 유니코드 문자를 기수로 오판하게 만들지 않는다.
- 잘못된 자릿수를 만나도 예외 대신 부분 파싱 결과나 `NaN`을 반환하지 않는다.
