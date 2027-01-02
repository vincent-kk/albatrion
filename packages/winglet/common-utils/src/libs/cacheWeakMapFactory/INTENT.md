# cacheWeakMapFactory — WeakMap 기반 캐시 팩토리

## Purpose

객체 참조를 키로 삼는 네이티브 `WeakMap`을 감싸 `get`/`set`/`has`/`delete`와 원본 접근(`getCache`)을 제공하는 캐시 팩토리를 소유한다.

## Conventions

- 초기값으로 `WeakMap` 인스턴스를 전달받으면 복사하지 않고 그 인스턴스를 그대로 감싼다.
- 키 객체의 가비지 컬렉션 수명을 유지하기 위해 열거(`keys`/`values`/`entries`), 크기 조회(`size`), 일괄 초기화(`clear`)를 노출하지 않는다.

## Boundaries

### Always do

- 초기 `WeakMap` 인스턴스가 주어지면 동일 참조를 유지하고 없을 때만 새 `WeakMap`을 생성한다
- 모든 캐시 연산을 내부 `WeakMap`으로 직접 위임한다

### Ask first

- `WeakMap` 래퍼 표면 메서드 추가 또는 반환값 변경

### Never do

- `WeakMap` 래퍼에 열거, `size`, `clear` 기능을 구현하기 위해 키 참조를 별도 컬렉션에 강하게 붙잡아 두는 변경(네이티브 `WeakMap`의 메모리 회수 계약 위반)
- 전달받은 `WeakMap` 인스턴스를 새로 복제해 `getCache()` 참조 동일성을 깨뜨리는 변경
