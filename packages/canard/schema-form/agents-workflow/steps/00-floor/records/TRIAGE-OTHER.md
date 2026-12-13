# 기존 OTHER 실패 535건 분류

전체 실행의 JSON과 오류 스트림을 대조하고 사례 파일을 하나씩 재실행했습니다. 경계나 픽스처가 삼킨 오류는 생성 진단을 시험 제목과 함께 기록해 확인했습니다. 전체 스위트는 저장된 결과를 사용했습니다.

분류 결과는 `REFUSED-INDIRECT` 453건, `DECIDED` 10건, `OBSERVATION` 48건, `STRUCTURE` 7건, `DEFECT` 17건입니다. 미분류는 0건입니다.
단계별로는 `00` 82건, `01` 167건, `02` 9건, `03` 176건, `01 or 03` 80건, `02 or 03` 21건입니다. `04`부터 `06`까지는 각각 0건입니다.

## 실패 서명과 원인

- 시나리오 노드를 찾지 못한 74건, 루트 없이 `batch`를 호출한 48건, 텍스트 상자를 찾지 못한 48건은 폼 구성이 거절된 뒤에 발생했습니다. 같은 서명에서도 `gate`, `options.terminal`, `options.omitTrailingEmpty`, `virtualGroup`, `overlay` 등 실제 진단에 따라 단계가 달라집니다.
- `degraded`를 기대했으나 값이 없거나, 필드의 `value`를 읽을 때 노드가 없는 서명도 대상 마운트가 구성 중 거절된 경우입니다. 스키마 교체 뒤 값이 그대로인 경우에는 재구성에서 캡처한 진단을 사용했습니다.
- 재마운트 코퍼스의 `/mount` 불일치와 검증 생성기의 건너뜀에는 하나의 시험에서 여러 거절이 나옵니다. 코퍼스의 첫 거절과 검증 생성기에서 가장 많이 발생한 `ref`를 단계 집계에 사용했고, 함께 나온 이름을 각 행에 남겼습니다.
- `DECIDED`는 바깥쪽 비활성 주소에서만 값을 열거한다는 결정과, 배열 교체 중 계속 존재하는 항목이 재설정 원본을 보존한다는 결정으로 설명됩니다. [결정 목록](../../../../tools/step-engine/judge-lists/decided-changes.tsv)
- `OBSERVATION`은 `__itemKey__`, `hostPath`, `isInherited`, Blueprint의 이전 기능 플래그와 메타데이터, 보관 소스, 상태 키 구축 카운터가 빠지거나 예전 런타임 슬롯 변경이 새 바인딩에 반영되지 않는 경우입니다. 참조 재생기는 문자열 주입 핸들러, 이전 마운트의 자동 쓰기 설정과 분리된 노드의 `setHeld`도 재현하지 못합니다.
- `STRUCTURE`에는 이전 `settle/operation`이나 `settle/commit`을 열거나 이전 예산 파일을 전제한 검사, 최종 정리에서 제거한 파일과 재노출 이름을 지목한 저장 검사, 이식된 코드의 포인터 소유권을 검사한 결과가 포함됩니다.
- 개별 서명과 스택 위치, 거절 이름은 [실패 원장](../../../../tools/step-engine/lists/failing-tests.tsv)에 기록했습니다.

## DEFECT

- `operationAddressTypes.test.ts`의 스칼라 충돌은 `a=false`, `b=c=true`, `shared=1`로 세 선언을 마운트합니다. 활성인 숫자와 불리언만 선택한 읽기를 기대하지만 `/shared`에서 `SharedNodeConflict`가 발생합니다. 외부 새 경로는 통과했습니다.
- 같은 파일의 이름 충돌 두 건은 객체 분기에서 `/shared={x:1}`을 마운트한 뒤 배열 분기를 켭니다. 객체와 배열 선언의 순서를 각각 바꾸어도 정적 주소 종류를 읽을 수 있어야 하지만 두 경우 모두 `/shared`에서 `SharedNodeConflict`가 발생합니다. 외부 새 경로는 두 건 모두 통과했습니다.
- 같은 파일의 항목 충돌 두 건은 `a=b=true`, `list=[{x:1}]`로 객체와 배열 항목 선언을 양쪽 순서로 마운트합니다. 정적 주소 종류와 선택 타입 읽기를 기대하지만 `/list/0`에서 `SharedNodeConflict`가 발생합니다. 외부 새 경로는 두 건 모두 통과했습니다.
- `settle.observed-sources.test.ts`의 이름 충돌은 객체 선언이 먼저인 `shared={x:1}`에서 배열 분기를 켭니다. `value={x:1}`, `keptSource={}`, 객체 타입과 미설정 `isMisfit`을 기대하지만 `/shared`에서 `SharedNodeConflict`가 발생합니다. 외부 C3의 시험은 통과했고 해당 시험에 귀속된 새 경로 마운트는 0건입니다.
- 같은 파일의 항목 충돌 두 건은 `list=[{x:1}]`로 두 항목 분기를 함께 엽니다. 배열이 먼저면 `value=[]`, `keptSource={}`, `isMisfit=true`를 기대합니다. 객체가 먼저면 `value={x:1}`, `keptSource={}`, 객체 타입과 미설정 `isMisfit`을 기대합니다. 두 경우 모두 `/list/0`에서 `SharedNodeConflict`가 발생합니다. 외부 C3의 두 시험은 통과했고 해당 시험에 귀속된 새 경로 마운트는 0건입니다.
- `referenceEffectiveSettings.test.ts`는 `value`가 `from`을 따르고 `off=true`인 분기에 `derived: undefined`가 있는 객체를 마운트합니다. `off`를 켠 다음 `from`을 `before`에서 `after`로 바꾸면 `value`가 `before`에 머물러야 하지만 `after`로 바뀝니다. 외부 새 경로는 통과했습니다.
- `engineDiagnostics.scaling.test.tsx`는 자신을 `$ref`하는 배열을 `/list`에 두고 600층의 입력을 공급합니다. 호출자는 `/list`에 직접 쓰고, 형제 주입은 `/on=true`로 실행하며, 자기 주입은 `/list=[[],[]]`로 실행합니다. 네 번째 경우는 스키마 기본값으로 공급합니다. 두 렌더 프로젝트의 네 경우 모두 깊이 512의 마지막 배열이 `[undefined]`여야 하지만 길이 0인 `[]`가 나옵니다. 깊이와 공급원 진단은 일치합니다. 외부 `complete-run-125`의 렌더 시험은 통과했고 최종 사본의 새 경로 여부는 기록에서 확인할 수 없습니다.

## 검증

`check-failing-set`은 `final-native-suite.json`의 3,588개 실패 식별자와 일치해 종료 코드 0을 반환했습니다. 별도 실행기 진단의 이름 있는 거절은 533건입니다. 실패 원장과 단계별 사본의 절대 경로 2곳을 패키지 상대 경로로 바꿨으며 대상 TSV를 다시 검사해 잔여 경로 0곳을 확인했습니다.
