<p align="center">
  <img src="assets/logo-919.png" width="180" alt="0919 Creative Lab">
</p>

# 연구일구

**연구하고 일구다 · 0919 Creative Lab** — 프로젝트 · 여행 · 데이트 · 메모를 한 화면에서.

- 정적 사이트 (HTML · CSS · JS, 빌드 없음) → GitHub Pages
- 입장 비밀번호 잠금 (sessionStorage 기억)
- 체크리스트 · 데이트 아이디어 · 메모는 Supabase `lab_items` 테이블에 저장되고 10초 폴링으로 두 기기가 같은 보드를 봄 (낙관적 UI + 실패 시 토스트, 마지막 상태는 localStorage 캐시)
- 메모·아이디어에는 작성자 `DK` / `JE` 표시 (기기별 선택은 localStorage)
- `919` 로고는 인라인 SVG 얼굴 — 눈동자가 포인터를 따라가고, 누르면 보통 → 윙크 → 하트눈 → 반짝임 표정이 순환
- 체크 완료·메모·데이트 아이디어 추가 시 색종이 버스트 + 응원 토스트
- 오늘의 기분 배지: `쓰는 사람` 기준으로 기분 칩을 누르면 `room='status'`, `kind='mood'` 행에 즉시 저장

### 데이터 구조 (`public.lab_items`)

| 컬럼 | 의미 |
| --- | --- |
| `room` | `project` · `trip` · `date` · `memo` · `status`(오늘의 기분) |
| `kind` | `check` · `idea` · `memo` · `mood` |
| `category` | 체크 항목 키(`p1`~`t6`) · 아이디어 카테고리 · 기분은 `DK`/`JE` · 메모는 빈 값 |
| `title` | 화면에 보이는 문구 |
| `done` | 체크/완료 여부 |
| `author` | `DK` 또는 `JE` |

> 개인용 페이지입니다. 검색 노출은 `noindex`로 막아두었습니다.
