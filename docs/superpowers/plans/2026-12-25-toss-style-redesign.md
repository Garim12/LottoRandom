# 화면 개편 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 기능과 저장 형식을 유지하면서 주요 화면 5개를 한 화면 한 가지 일 구성으로 바꾼다.

**Architecture:** 색은 `src/style.css`의 Tailwind 테마 변수를 다시 연결해 한 곳에서 바꾼다. 공통 부품은 `Sheet.vue`(하단 시트)와 `ListRow.vue`(목록 줄) 두 개만 새로 만들고, 화면은 기존 상태와 함수를 유지한 채 템플릿을 다시 짠다.

**Tech Stack:** Vue 3, Tailwind 4, Vitest, Android WebView

**Spec:** `docs/superpowers/specs/2026-12-25-toss-style-redesign-design.md`

## Global Constraints

- 새 의존성 없음. 저장 키와 백업 형식 변경 없음.
- 기본 포인트색 `#1f6ae3`, 배경 `#f2f4f6`, 카드 반경 24px, 주 버튼 높이 54px 이상.
- 화면 문구는 해요체. 기존 CRLF 줄바꿈 유지.
- Android 위젯, 잠금 화면, 아이콘, 구매 번호 띠의 디자인은 바꾸지 않는다.

## Review Focus

- 색을 이미 고른 사용자: 저장된 `green`이 파란색으로 바뀌지 않는다. (Task 1)
- 홈을 직접 편집한 사용자: 저장된 순서와 숨김이 그대로 적용된다. (Task 2)
- 추첨 당일과 자정 직후: "오늘"과 "내일"이 한국 시간 기준으로 맞는다. (Task 2)
- 시트가 열린 상태의 Android 뒤로 가기: 화면이 아니라 시트만 닫힌다. (Task 1)
- 이미 저장한 번호가 섞인 묶음 저장: 새로 저장한 수만 알려 주고 보관함 200개 한도에서 멈춘다. (Task 3)

### Task 1: 공통 스타일, 포인트색, 머리글과 하단 메뉴

**Files:** Modify `src/style.css`, `src/components/common/palette.ts`, `src/components/lotto/LottoBall.vue`, `src/components/common/MatchedNumbers.vue`, `src/components/common/AppHeader.vue`, `src/components/common/LotteryTabs.vue`, `src/App.vue`, `index.html`, `android/.../MainActivity.java`, `src/sync.ts` · Create `src/components/common/Sheet.vue`, `src/components/common/ListRow.vue` · Test `src/utils/theme.test.ts`

**Produces:** `parseAccent(value: unknown): Color`, `Sheet` (`title`, `v-model:open`), `ListRow` (`icon?`, `label`, `value?`, `on?`)

- [ ] `parseAccent(null)`은 `blue`, `parseAccent('green')`은 `green`, 알 수 없는 값은 `blue`인 시험을 먼저 작성하고 실패를 확인한다.
- [ ] 네 포인트색의 버튼 글자 대비와 회색 글자 대비가 4.5:1 이상인지 `style.css` 값으로 계산하는 시험을 작성한다.
- [ ] 구현하고 `npx vitest run`과 `npx vue-tsc -b`를 통과시킨다.
- [ ] 뒤로 가기는 열린 `dialog`를 먼저 닫는다.

### Task 2: 홈

**Files:** Modify `src/utils/studio.ts`, `src/utils/results.ts`, `src/components/common/Dashboard.vue`, `src/components/common/SmartWeek.vue`, `src/components/common/HomeEditor.vue` · Create `src/components/common/BuyCalendar.vue` · Test `src/utils/studio.test.ts`, `src/utils/results.test.ts`

**Produces:** `drawWhen(time: number, now: number): string`, `homeSettings(null)`의 기본 표시는 `actions`, `draws`, `mine`

- [ ] `homeSettings(null)`의 표시 항목과 저장된 배치 유지 시험, `drawWhen`의 오늘 · 내일 · 그 이후 시험을 먼저 작성한다.
- [ ] 홈 템플릿을 바꾸고 달력과 예산을 `BuyCalendar.vue`로 옮긴다.

### Task 3: 번호

**Files:** Modify `LottoGenerator.vue`, `LottoGame.vue`, `LottoNumberSelector.vue`, `LottoStrategies.vue`, `PensionGenerator.vue`, `PensionTicket.vue`, `PensionStrategies.vue`, `StrategyPresets.vue`, `MixEditor.vue`, `src/composables/useLotteryStorage.ts`, `src/App.vue`

**Produces:** 이벤트 `saveAll`, `useLotteryStorage().saveAll(items): { added: number; full: boolean }`

- [ ] `saveAll`이 중복을 세지 않고 200개에서 멈추는 시험을 먼저 작성한다.
- [ ] 설정 화면, 시트, 결과 화면으로 템플릿을 나눈다.

### Task 4: 내 복권

**Files:** Modify `PurchaseBook.vue`, `PaperDesk.vue`, `src/utils/week.ts` · Test `src/utils/v24.test.ts`

**Produces:** `weekTitle(day: string, today: string): string`

- [ ] `weekTitle`의 이번 주 · 지난주 · 그 이전 시험을 먼저 작성한다.
- [ ] 요약, 탭, 주별 목록, 하단 버튼으로 바꾼다.

### Task 5: 전략과 전체

**Files:** Modify `Preferences.vue`, `LocalSettings.vue`, `App.vue`, 분석 컴포넌트의 어두운 패널 클래스

- [ ] 설정을 목록과 하위 화면으로 나누고 홈에서 뺀 기능을 모두 연결한다.
- [ ] 하위 화면의 뒤로 가기를 확인한다.

### Task 6: 확인

- [ ] 단위 시험, 타입 검사, 번들, Android 빌드와 JVM 시험.
- [ ] 320px와 390px 폭에서 밝은 화면, 다크 모드, 큰 글씨, 고대비를 확인하고 모든 하위 화면을 연다.
- [ ] `scripts/*-regression.js`의 문구와 선택자를 새 화면에 맞춘다.
- [ ] 휴대전화에서 확인하고 독립 리뷰를 반영한다.
