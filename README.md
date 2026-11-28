<p align="center">
  <img src="assets/logo-919.png" width="180" alt="0919 Creative Lab">
</p>

# 연구일구

**연구하고 일구다 · 0919 Creative Lab** — 프로젝트 · 여행 · 데이트 · 메모를 한 화면에서.

- 정적 사이트 (HTML · CSS · JS, 빌드 없음) → GitHub Pages
- 입장 비밀번호 잠금 (sessionStorage 기억)
- 체크리스트 · 데이트 아이디어 · 메모는 Supabase `lab_items` 테이블에 저장되고 10초 폴링으로 두 기기가 같은 보드를 봄 (낙관적 UI + 실패 시 토스트, 마지막 상태는 localStorage 캐시)
- 메모·아이디어에는 작성자 `DK` / `JE` 표시 (기기별 선택은 localStorage)

### 데이터 구조 (`public.lab_items`)

| 컬럼 | 의미 |
| --- | --- |
| `room` | `project` · `trip` · `date` · `memo` |
| `kind` | `check` · `idea` · `memo` |
| `category` | 체크 항목 키(`p1`~`t6`) · 아이디어 카테고리 · 메모는 빈 값 |
| `title` | 화면에 보이는 문구 |
| `done` | 체크/완료 여부 |
| `author` | `DK` 또는 `JE` |

> 개인용 페이지입니다. 검색 노출은 `noindex`로 막아두었습니다.
