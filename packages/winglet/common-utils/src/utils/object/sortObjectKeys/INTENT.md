# sortObjectKeys — 지정 키 순서 기반 객체 키 재정렬

## Purpose

지정한 `keys` 시퀀스를 앞쪽에 배치하고 나머지 own 키를 원래 열거 순서로 이어 붙인 새 객체를 만드는 경계를 소유한다.

## Conventions

- 입력이 `null` 프로토타입이면 결과도 `null` 프로토타입으로 만들고, `__proto__` 키는 `setDataProperty`로 자기 데이터 속성으로 복사한다.
- 입력이 `null`·`undefined`면 빈 객체 `{}`를 반환한다.
- 최상위 열거 가능 own 문자열 키만 재정렬하며 중첩 객체나 심볼 키는 변환하지 않는다.

## Boundaries

### Always do

- 입력의 `null` 프로토타입과 own `__proto__` 데이터 속성을 보존하고 중첩 값의 프로토타입이나 원본 객체를 변경하지 않는다.
- `keys`에 없는 키의 기본 유지와 `ignoreUndefinedKey`·`ignoreUndefinedValue` 필터 조합 규칙을 일관되게 적용한다.

### Ask first

- `null`/`undefined` 입력 시 빈 객체 대신 `null`/`undefined`를 반환하거나 심볼 키까지 재정렬하도록 변경하는 경우

### Never do

- `null` 프로토타입 사전을 `{}`로 변환해 없는 키에 대한 상속 조회를 새로 만들지 않는다.
- `__proto__` 키를 일반 대입으로 써서 결과 프로토타입을 교체하지 않는다.
