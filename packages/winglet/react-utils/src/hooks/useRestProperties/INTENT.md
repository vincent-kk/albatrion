# useRestProperties — 얕은 비교 기반 객체 참조 안정화 훅

## Purpose

인라인 리터럴·스프레드·rest 구조 분해로 매 렌더 새로 만들어지는 평면 객체의 참조를 얕은 동등성 비교로 안정화하는 공개 계약을 소유한다.

`useMemo`는 입력 객체 참조가 매번 달라지면 무력화되며, `useSnapshot`은 중첩 트리 전체를 재귀 비교하는 비용을 치른다. 이 fractal은 1단계 own enumerable 문자열 키와 심볼 키(`equalRestSymbols` organ 위임)만 `!==`로 비교해 `React.memo`·effect 의존성 붕괴를 저비용으로 막는다.

## Conventions

- 비교 기준 캐시(`holder`)는 `useCommitEffect`를 통해 커밋 시점에만 갱신해 중단된 렌더가 이후 커밋 비교를 오염시키지 않게 한다.
- 심볼 키 비교는 내부 `equalRestSymbols` organ이 소유하며 문자열 키 비교와 같은 own enumerable 규칙을 따른다.
- falsy 입력(`null`, `undefined`)은 비교 없이 입력 값을 그대로 반환한다.

## Boundaries

### Always do

- 각 속성을 한 번만 읽고 own enumerable 여부와 값(`!==`) 일관성을 유지한다
- 심볼 프로퍼티 비교는 `equalRestSymbols` organ에 위임한다
- 비교 캐시 갱신은 `useCommitEffect` 내부에서만 수행한다

### Ask first

- 깊은 비교(deep equality) 또는 `Object.is` 동등성으로 비교 의미론 변경
- 제외 키(`omit`)나 커스텀 비교자 등 매개변수 확장

### Never do

- `holder.current`를 렌더 본문에서 직접 덮어써 폐기된 렌더의 객체를 커밋 기준으로 남기는 변경
- 상속 속성이나 non-enumerable 속성을 일치 대상으로 취급해 키 변경을 놓치는 경로 추가
