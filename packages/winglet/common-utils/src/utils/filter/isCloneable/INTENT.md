# isCloneable — 복제 가능 타입 태그 판별

## Purpose

구조적 복제 대상이 되는 기본 타입 태그 집합 `CLONEABLE_TAGS`와 이에 속하는지 판별하는 `isCloneable`을 소유한다. `CLONEABLE_TAGS`는 부모 `filter` 공개 엔트리에서 내보내지 않고 이 하위 fractal 진입점으로만 `utils/object/clone/clone.ts`에 제공한다.

## Conventions

- 내부 타입 태그 판별은 `libs/getTypeTag`와 `constant/typeTag` 상수에 위임한다.
- `CLONEABLE_TAGS`는 기본 복제 태그 화이트리스트로 유지하며, `clone`이 추가로 지원하는 타입(`Error`·`Blob`·`File` 등)을 여기에 역으로 합치지 않는다.

## Boundaries

### Always do

- `isCloneable`의 지원 목록과 `CLONEABLE_TAGS`의 구성이 항상 일치하게 유지한다.
- `CLONEABLE_TAGS`를 불변 집합(`ReadonlySet<string>`)으로 노출한다.

### Ask first

- `CLONEABLE_TAGS`를 부모 `filter` 공개 엔트리에서 재수출하는 변경
- `CLONEABLE_TAGS`에 태그를 추가·제거해 `isCloneable` 판별과 `clone`의 기본 프로필을 동시에 바꾸는 변경

### Never do

- `WeakMap`·`WeakSet`·함수·`null`·`undefined`를 복제 가능 태그에 포함하지 않는다.
- `CLONEABLE_TAGS`의 태그 목록을 다른 파일에 복제하지 않는다.
