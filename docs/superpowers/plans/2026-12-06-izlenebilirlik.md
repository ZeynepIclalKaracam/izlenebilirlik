# İzlenebilirlik Uygulaması Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expo/React Native app that tracks requirement↔test traceability offline, plus the Turkish course report (.docx).

**Architecture:** Pure TypeScript domain layer (`src/domain`, no RN imports) for validation, coverage and CSV; a repository (`src/data`) that talks SQL through a tiny `SqlExecutor` interface so the same code runs on expo-sqlite in the app and sql.js in Jest; screens (`src/screens`) call the repository through a React context.

**Tech Stack:** Expo SDK (latest from create-expo-app, blank-typescript), expo-sqlite, expo-file-system, expo-sharing, @react-navigation/native + native-stack + bottom-tabs, Jest (jest-expo preset), @testing-library/react-native, sql.js (tests only).

**Spec:** `docs/superpowers/specs/2026-12-06-izlenebilirlik-design.md`

## Global Constraints
- All UI text Turkish.
- Code format regex `^[A-Z]{2,5}-\d{1,4}$`, unique per project per entity type (requirements and tests separately).
- Priorities: `MUST | SHOULD | COULD | WONT`. Test status: `PASSED | FAILED | NOT_RUN`.
- Requirement status: `UNCOVERED | FAILING | NOT_RUN | PASSING` (precedence in that order: no links → UNCOVERED; any linked FAILED → FAILING; any NOT_RUN → NOT_RUN; else PASSING).
- `src/domain` must not import react-native or expo.
- Works in Expo Go without network.

## Review Focus
- Lower-case / whitespace-padded code ("  gr-01 ") → trimmed and upper-cased before validation and save; not reported as invalid. (Task 2 test)
- Editing a requirement while keeping its own code → must not be rejected as duplicate. (Task 2 test: `existingCodes` excludes self)
- Project with zero requirements → coverage 0%, no divide-by-zero NaN shown. (Task 3 test)
- Deleting a project/requirement/test → its links are removed (ON DELETE CASCADE + `PRAGMA foreign_keys = ON`). (Task 5 test)
- CSV fields containing comma, quote or newline → RFC 4180 quoting. (Task 4 test)

---

### Task 1: Scaffold project, git, test runner

**Files:** Create: project root via `npx create-expo-app@latest . --template blank-typescript`, `jest.config.js`, `.gitignore` (from template), `src/domain/types.ts`

**Interfaces — Produces (`src/domain/types.ts`):**
```ts
export type Priority = 'MUST'|'SHOULD'|'COULD'|'WONT';
export type TestStatus = 'PASSED'|'FAILED'|'NOT_RUN';
export type RequirementStatus = 'UNCOVERED'|'FAILING'|'NOT_RUN'|'PASSING';
export interface Project { id: number; name: string; description: string; createdAt: string }
export interface Requirement { id: number; projectId: number; code: string; title: string; description: string; priority: Priority; createdAt: string }
export interface TestCase { id: number; projectId: number; code: string; title: string; steps: string; expected: string; status: TestStatus; lastRunAt: string | null }
export interface Link { requirementId: number; testCaseId: number }
```

- [ ] Scaffold, `npx expo install expo-sqlite expo-file-system expo-sharing react-native-screens react-native-safe-area-context @react-navigation/native @react-navigation/native-stack @react-navigation/bottom-tabs`, `npm i -D jest-expo jest @types/jest @testing-library/react-native sql.js @types/sql.js`
- [ ] `package.json` scripts: `"test": "jest"`, `"typecheck": "tsc --noEmit"`; jest preset `jest-expo`
- [ ] Run `npm run typecheck` → no errors; `npx jest --passWithNoTests` → exit 0
- [ ] `git init`, commit "chore: expo iskeleti"

### Task 2: Validation

**Files:** Create `src/domain/validation.ts`, Test `src/domain/__tests__/validation.test.ts`

**Interfaces — Produces:**
```ts
export class ValidationError extends Error { constructor(public field: string, message: string) }
export function normalizeCode(raw: string): string            // trim + toUpperCase
export function validateRequirementInput(input: {code: string; title: string; priority: string}, existingCodes: string[]): void  // throws ValidationError
export function validateTestCaseInput(input: {code: string; title: string}, existingCodes: string[]): void
export function validateProjectInput(input: {name: string}): void
```
Messages (exact): empty title → `"Başlık boş olamaz"`; bad code → `"Kod formatı geçersiz (örn. GR-01)"`; duplicate → `"Bu kod bu projede zaten kullanılıyor"`; bad priority → `"Geçersiz öncelik"`; empty project name → `"Proje adı boş olamaz"`.

- [ ] Tests: valid passes; `"  gr-01 "` normalizes to `GR-01` and passes; `"GR01"` throws field `code`; duplicate (case-insensitive) throws; empty title throws field `title`; priority `"X"` throws. Run → FAIL.
- [ ] Implement. Run → PASS. Commit "feat: girdi doğrulama".

### Task 3: Coverage & matrix

**Files:** Create `src/domain/coverage.ts`, Test `src/domain/__tests__/coverage.test.ts`

**Interfaces — Produces:**
```ts
export interface RequirementCoverage { requirement: Requirement; tests: TestCase[]; status: RequirementStatus }
export interface CoverageReport { total: number; covered: number; passing: number; failing: number; coveragePct: number; passPct: number; items: RequirementCoverage[] }
export function requirementStatus(tests: TestCase[]): RequirementStatus
export function buildCoverage(reqs: Requirement[], tests: TestCase[], links: Link[]): CoverageReport
```
`coveragePct = round(covered/total*100)`, `passPct = round(passing/total*100)`, both 0 when total = 0. Items sorted by code.

- [ ] Tests: status precedence (4 cases); 3 reqs / 1 uncovered / 1 failing / 1 passing → coveragePct 67, passPct 33; empty → 0/0; link to unknown test id ignored. Run → FAIL.
- [ ] Implement. Run → PASS. Commit "feat: kapsam hesabı".

### Task 4: CSV export (domain)

**Files:** Create `src/domain/csv.ts`, Test `src/domain/__tests__/csv.test.ts`

**Interfaces — Produces:** `export function coverageToCsv(report: CoverageReport): string`
Header: `Gereksinim Kodu,Başlık,Öncelik,Durum,Bağlı Testler`. Tests joined by `;` as codes. Status rendered with `STATUS_LABELS` (export from `src/domain/labels.ts`: UNCOVERED→"Kapsanmadı", FAILING→"Başarısız", NOT_RUN→"Çalıştırılmadı", PASSING→"Geçti"; also `PRIORITY_LABELS`, `TEST_STATUS_LABELS` "Geçti/Kaldı/Çalıştırılmadı"). Line ending `\r\n`.

- [ ] Tests: header exact; title `Giriş, "hızlı"` → `"Giriş, ""hızlı"""`. Run → FAIL. Implement → PASS. Commit.

### Task 5: SQLite schema & repository (integration-tested)

**Files:** Create `src/data/sql.ts`, `src/data/schema.ts`, `src/data/repository.ts`, `src/data/seed.ts`, `src/data/__tests__/sqljsExecutor.ts`, Test `src/data/__tests__/repository.test.ts`

**Interfaces — Produces:**
```ts
// sql.ts
export interface SqlExecutor { run(sql: string, params?: unknown[]): Promise<{ lastInsertRowId: number; changes: number }>; all<T>(sql: string, params?: unknown[]): Promise<T[]>; exec(sql: string): Promise<void> }
export function expoExecutor(db: SQLiteDatabase): SqlExecutor   // wraps runAsync/getAllAsync/execAsync
// schema.ts
export async function migrate(db: SqlExecutor): Promise<void>  // PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS projects, requirements, test_cases, links(requirement_id, test_case_id, PK both, FKs ON DELETE CASCADE); UNIQUE(project_id, code) on requirements and test_cases
// repository.ts
export class TraceRepository {
  constructor(db: SqlExecutor)
  listProjects(): Promise<Project[]>; createProject(i:{name:string;description:string}): Promise<Project>; deleteProject(id:number): Promise<void>
  listRequirements(projectId:number): Promise<Requirement[]>; saveRequirement(i: Omit<Requirement,'id'|'createdAt'> & {id?:number}): Promise<Requirement>; deleteRequirement(id:number): Promise<void>
  listTestCases(projectId:number): Promise<TestCase[]>; saveTestCase(i: Omit<TestCase,'id'|'lastRunAt'> & {id?:number}): Promise<TestCase>; setTestStatus(id:number, s:TestStatus): Promise<void>  // sets lastRunAt=now unless NOT_RUN
  deleteTestCase(id:number): Promise<void>
  listLinks(projectId:number): Promise<Link[]>; setLinksForRequirement(requirementId:number, testCaseIds:number[]): Promise<void>
  getCoverage(projectId:number): Promise<CoverageReport>
}
export async function seedIfEmpty(repo: TraceRepository): Promise<void>  // one demo project "Örnek: E-Ticaret Mobil", 5 reqs, 5 tests, links, mixed statuses
```
`saveRequirement`/`saveTestCase` call Task 2 validators with existing codes of the project excluding own id, and normalize the code.

- [ ] Tests (sql.js in-memory): create project+req+test, link, getCoverage → 100% covered; duplicate code → ValidationError; edit req keeping own code succeeds; deleteRequirement removes its links; deleteProject removes everything; setTestStatus FAILED sets lastRunAt non-null; seedIfEmpty twice → still 1 project. Run → FAIL.
- [ ] Implement. Run → PASS. Commit "feat: sqlite depo katmanı".

### Task 6: App shell, navigation, project list

**Files:** Modify `App.tsx`; Create `src/data/RepositoryContext.tsx` (`useRepository(): TraceRepository`, opens `izlenebilirlik.db`, migrate, seed, shows spinner until ready), `src/navigation.tsx` (Stack: `Projects`, `Project` (tabs), `RequirementForm {projectId, id?}`, `TestCaseForm {projectId, id?}`, `RequirementDetail {id, projectId}`; Tabs inside Project: `Gereksinimler`, `Testler`, `Matris`, `Rapor`), `src/screens/ProjectsScreen.tsx`, `src/components/` (Button, TextField with error text, StatusBadge with colors: Geçti green, Kaldı/Başarısız red, Çalıştırılmadı grey, Kapsanmadı orange), `src/ui/useAsync.ts` (reloads on screen focus).

- [ ] ProjectsScreen: list, add via modal (validateProjectInput error shown under field), long-press delete with `Alert` confirm. Typecheck passes. Commit.

### Task 7: Requirement & test screens

**Files:** Create `src/screens/RequirementsTab.tsx`, `RequirementFormScreen.tsx`, `RequirementDetailScreen.tsx` (shows linked tests, checkbox list to edit links → `setLinksForRequirement`), `TestsTab.tsx` (row tap cycles nothing; buttons Geçti/Kaldı → `setTestStatus`), `TestCaseFormScreen.tsx`. Test `src/screens/__tests__/RequirementFormScreen.test.tsx`.

Error handling: forms catch `ValidationError` and show `message` under `field`; other errors → `Alert.alert('Hata', 'İşlem kaydedilemedi')`. Deleting a requirement with links: `Alert` "Bu gereksinime bağlı N test var. Silinsin mi?".

- [ ] Screen test (repository mocked via context provider with sql.js repo): submit with code "XX" → text "Kod formatı geçersiz (örn. GR-01)" visible; valid submit → `navigation.goBack` called. Run → FAIL → implement → PASS. Commit.

### Task 8: Matrix & report tabs, CSV share

**Files:** Create `src/screens/MatrixTab.tsx` (horizontal ScrollView grid, rows requirements, columns test codes, cell "●" if linked colored by test status, last column StatusBadge), `src/screens/ReportTab.tsx` (cards: Kapsam %, Başarı %, counts; list of Kapsanmayan gereksinimler; button "CSV Dışa Aktar" → write `coverageToCsv` to `FileSystem.cacheDirectory + 'izlenebilirlik.csv'`, `Sharing.shareAsync`; if `!Sharing.isAvailableAsync()` → Alert "Paylaşım bu cihazda desteklenmiyor").

- [ ] Typecheck + all tests pass. Manual run on web/Expo Go. Commit.

### Task 9: README, diagrams, screenshots, report

**Files:** `README.md` (gereksinimler, kurulum `npm install`, `npx expo start`, test `npm test`, klasör yapısı, demo senaryosu), `docs/diagrams/*.mmd` (use case, class, component, sequence for "test sonucu gir → rapor güncellenir", ER) rendered to PNG, `docs/screenshots/*.png` (from `npx expo start --web` in browser pane at mobile viewport), `docs/rapor/Proje_Raporu.docx` following the course template + the 7-section brief: kapak, özet, 1 tanıtım, 2 gereksinim (FR table with MoSCoW, NFR, US-01..US-04 with Verilen/Ne zaman/O zaman), 3 tasarım (mimari, teknoloji + gerekçe, UML, veri modeli), 4 geliştirme (ortam, klasör, algoritma, modül/API, kod parçaları, ekran görüntüleri), 5 test (strateji, birim, entegrasyon, T-xx senaryoları, real `npm test` output, giderilen hatalar), 6 sonuç, 7 kaynakça, Ekler. Student fields left as placeholders `[Ad Soyad]`.

- [ ] Report 12–20 pages (excluding ekler) — verify page count via PDF conversion. Commit "docs: rapor ve readme".
