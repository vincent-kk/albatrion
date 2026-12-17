# isPromise — Promise 인스턴스 타입 가드

## Purpose

임의의 thenable 객체(`{ then }`)와 구분해 현재 realm의 실제 `Promise` 인스턴스만 판별하는 `isPromise`를 소유한다.

## Conventions

- `value instanceof Promise`로 판별하며 `.then` 메서드 유무에 의한 thenable duck-typing을 사용하지 않는다.

## Boundaries

### Always do

- thenable 일반 객체와 `Promise`를 반환하는 함수 자체(`() => Promise.resolve()`)를 `false`로 배제한다.

### Ask first

- thenable 객체나 cross-realm `Promise`를 포함하도록 판별 기준을 넓히는 변경

### Never do

- `typeof value?.then === 'function'` 검사로 대체해 임의의 thenable을 `Promise`로 오판하지 않는다.
