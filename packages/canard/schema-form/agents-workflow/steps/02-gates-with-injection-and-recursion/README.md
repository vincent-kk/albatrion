# 02. 조건부 주입과 재귀

## 목표

폼에 적힌 선언만 보고 계산 방법을 정합니다. 지금은 폼 전체의 모양에 따라 일반, 조건, 주입, 재귀의 네 컴파일 경로 가운데 하나를 고르고, 둘 이상이 필요한 폼을 거부합니다. 같은 선언이 폼의 다른 곳에 조건이 있는지에 따라 열리거나 거부되는 것도 이 때문입니다.

## 범위

거부 이름 `overlay`, `controls.inject`, `ref`와, 경로를 고르는 과정에서 나오는 `fragment`, `declarationContext`, `admissionOnly`, `dependency`, `severalBindings`를 맡습니다. [미룬 결함](KNOWN-DEFECTS.md)의 `date-object-with-fields`도 3번의 기록이 있어야 고칠 수 있으므로 여기에서 고칩니다. 가상 그룹, 객체와 배열을 함께 받는 필드와 `options.terminal`은 03에서 엽니다.

## 작업 순서

조회와 계산은 [02에서 고칠 알고리즘](ALGORITHMS.md)을 따릅니다. 앞 단계가 넘긴 [02로 넘어온 일](CARRIED-OVER.md)을 먼저 읽습니다.

설계는 [한 번에 컴파일하는 계획](inputs/one-class-plan.md)에 있습니다. 아래의 M 번호는 그 설계의 단계입니다. 00이 끝나기 전의 코드를 읽고 쓴 설계이므로, 인용한 파일과 줄 번호는 지금 코드에서 다시 확인합니다.

1. **판정할 폼을 마련합니다(M0).** 조건과 주입이 함께 있는 폼은 `injects` 묶음에 있습니다. 조건이 있는 재귀 폼은 아직 없으므로 만듭니다.
2. **조건 없이 `allOf`나 `discriminator`만 쓰는 폼을 엽니다(`overlay`).** 같은 폼에 `active`가 하나라도 있으면 지금도 열립니다. 다른 기능을 쓰지 않는 기본 모양이므로, 설계에 이 거부를 여는 자리를 적고 가능한 한 앞에서 엽니다.
3. **조건과 주입을 함께 엽니다(M1, `controls.inject`).** 조각에 적은 주입, 조건이 걸린 필드의 주입과 숨은 대상에 쓰는 주입입니다. 적용된 선언이 바뀌면 값이 그대로여도 주입을 실행하는지를 모델로 확인합니다. [한 파동에서 지우고 다시 쓴 객체](../../behavior/DECISIONS.md#모델)는 `object-deleted-and-written-in-one-wave`와 `object-written-in-one-wave`로 확인하고, 객체와 배열을 통째로 쓰는 주입을 `injects` 묶음에 더합니다. 지금 묶음은 숫자만 씁니다. 입력을 언제 새로 고치는지를 모두 확인하는 `publicationRefreshDefinition.test.tsx`는 이 거부가 풀려도 실패합니다. 원본이 `'2'`인 필드에 2를 쓰면 `'2'`가 남는다고 기대하지만 [같은 값 쓰기](../../behavior/DECISIONS.md#입력값-수용) 결정은 2로 바꾸므로 기대값을 고칩니다.
4. **조건과 `$ref`를 함께 엽니다(M2, `ref`).** 지금 여는 폼의 결함도 여기에서 고칩니다. 대상과 사용하는 자리가 같은 출력 설정을 적으면 [사용하는 자리가 이겨야 하는데](../../behavior/DECISIONS.md#선언-노드-타입과-전략) `omitEmpty`와 `omitTrailingEmpty`는 대상이 이깁니다. 대상이 `omitEmpty: false`, 사용하는 자리가 `true`인 빈 문자열은 출력에서 빠져야 하는데 나옵니다. 엔진을 바꾸기 전에도 같았습니다. `bindProjectionOptions.ts`가 `orderReferenceSettings`를 거치지 않는 것이 원인으로 보입니다. 사용하는 자리가 `derived: ''`를 적어도 대상의 계산식이 남습니다. [빈 문자열로 적은 계산식](../../behavior/DECISIONS.md#선언-노드-타입과-전략)은 끄는 선언이므로 여기에서 함께 고칩니다. `watch`도 대상이 이깁니다. 조각에서는 뒤의 `watch`가 앞의 것을 대신하므로 여기에서도 사용하는 자리가 이기게 합니다.
5. **살아 있는 필드의 기록을 모든 폼이 같은 방법으로 씁니다(M3).** 조건이 없는 폼의 입력에 새 일이 생기지 않는지 호출 수로 확인합니다. 이어서 `date-object-with-fields`를 고칩니다(M4).
6. **재귀와 조건을 함께 엽니다(M5, `ref`).** 조건으로 끊는 재귀와 구조 한도를 확인합니다.
7. **경로를 하나로 합칩니다(M6).** 네 경로를 고르던 표시와 재시도를 지웁니다.

경로를 합칠 때 다음도 정합니다. `hasConditions`(불러온 기록을 나눌지)와 `hasRecursiveLayout`(깊이 한도와 배치 순서)은 폼 전체의 모양으로 규칙을 바꾸는 표시인데 설계에 없습니다. `hasContainerDefaults`, `hasContainerInjections`, `hasMaskedInjections`와 `hasSourceDependentLayout`도 폼 전체의 모양을 보는 표시이므로, 일만 건너뛰는지 결과를 바꾸는지 가려 함께 정합니다. 이 단계의 통과 조건에 걸리므로 없애거나 남길 이유를 적습니다. 제품이 쓰지 않고 시험만 쓰는 `Instrument`와 `readTarget`의 `segments`를 남길지도 정합니다. `compileGraph/utils`의 파일 46개는 경로가 줄어든 뒤에 주제별로 묶습니다.

00의 구조 평가에서 이 단계가 바꿔야 할 것을 찾았습니다. 코드를 읽은 판단입니다.

- **재귀의 순위(M5).** 설계에 없습니다. 조건의 순위는 그래프마다 정하므로 재귀의 모든 깊이가 같은 순위를 가집니다. 안쪽 조건이 바깥 조건보다 먼저 판정되고, 이미 대기했다고 보아 다시 넣지 않을 수 있습니다. 깊이에 따라 커지는 순위가 필요합니다.
- **떠난 행의 기록(M3).** `retireItem`은 켜짐을 끄면서 뒤집힘을 기록하지 않습니다.
- **파동에서 쓰는 내부 사본(M1, M6).** `builtAt`과 `childOccurrences`는 입력마다 한 번 쓰는 자료입니다. 파동마다 쓰려면 번호도 파동마다 나눕니다.
- **빈 자리의 재사용(M6).** `freeRanges`는 그래프마다 길이가 하나라고 봅니다. 영역과 항목의 그래프를 섞지 않거나 길이까지 함께 찾습니다.

설계가 정한 순서를 step-builder가 바꿀 수 있습니다. 바꾸면 이유를 보고합니다.

행의 자리를 자기 기록에서 읽는 `isAdmitted`, `readTypedPath`, `readRecursiveLayoutKey`는 두 조각이 다른 항목 타입으로 선언한 배열에서 틀릴 수 있습니다. 거부를 열 때 `rowTypes` 묶음으로 확인합니다.

## 통과 조건

- [기대 실패 목록](../../../tools/engine-tests/lists/failing-tests.tsv)에 단계가 `02`인 행이 없습니다.
- 정답표와 판정 장면에 위의 거부 이름으로 거부하는 폼이 없습니다.
- `ajv6`, `ajv7`, `ajv8` 플러그인의 `customKeywordBranchSelection.test.tsx`가 모두 통과합니다. 조건 없는 `oneOf` 폼을 `overlay`로 거부하여 각각 2개가 실패합니다. 플러그인의 시험은 기대 실패 목록에 들어가지 않습니다.
- 컴파일이 한 번이고, 폼 전체의 모양으로 규칙을 바꾸는 표시가 남지 않습니다.
- [파동 엔진의 평가 기준](../00-floor/WAVE-ENGINE.md#평가-기준)을 통과합니다. 조건도 주입도 없는 폼의 [호출 수](../../tools/README.md#call-counts)가 늘지 않습니다.

## 결정이 필요한 사항

설계가 남긴 결정은 그 항목을 시작할 때 실제 폼과 양쪽의 값으로 묻습니다. 계산식을 가진 컨테이너를 재귀가 없는 폼에서도 여는 일은 03의 `derivedContainer`에서 다룹니다.

<a id="inputs"></a>

## 입력 자료

옛 계산의 기록입니다. 네 경로가 갈라지는 자리를 찾는 데 씁니다.

- [지원 판정 연구](records/inputs/admission-one/REPORT.md) · [규칙](records/inputs/admission-one/RULE.md) · [명령](records/inputs/admission-one/COMMANDS.md)
- [모드 위치 1부](records/inputs/admission-one/mode-sites.tsv) · [모드 위치 2부](records/inputs/admission-one/mode-sites-part-2.tsv) · [모드 필드](records/inputs/admission-one/mode-fields.tsv) · [조합 요약](records/inputs/admission-one/matrix-summary.tsv) · [조합 벡터](records/inputs/admission-one/matrix-vectors.tsv) · [차이가 있는 항목](records/inputs/admission-one/split-cells.tsv)
- [지원 변화](records/inputs/admission-one/route-delta.tsv) · [관측 지점 변화](records/inputs/admission-one/judge-endpoint-delta.tsv) · [실패](records/inputs/admission-one/failures.tsv) · [작업 구분](records/inputs/admission-one/cuts.tsv) · [후반부와 겹치는 범위](records/inputs/admission-one/gb-overlap.tsv)
- [후반부 GB8](../01-gates-second-half/records/inputs/gb-cut/REPORT.md) · [예산 보고 수정](../../records/gates-br9/BR9-report.md) · [시드 전수 검사](../../records/seed-sweep-sp4r/REPORT.md)
