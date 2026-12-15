# 2027 EICU 시니어 원티드 현황판 (2027년)

세브란스 EICU 시니어 7명(김영경·구지영·김락희·정하림·윤인선·정도연·임찬미)이
2027년 휴가 원티드(휴가선점)를 폰과 PC에서 함께 찍는 페이지입니다.

**주소**: https://a77314233-bot.github.io/EICU_CRN_off_calander/
(저장소 `a77314233-bot/EICU_CRN_off_calander` · `main` 브랜치 루트 · GitHub Pages)

| 파일 | 역할 |
| --- | --- |
| `index.html` | 화면 전체(달력·현황판·연간 보기). 이 파일 하나로 동작합니다. |
| `Code.gs` | 저장소. 구글 시트를 읽고 쓰는 Apps Script 웹앱 코드(시트에 붙는 바운드 스크립트용). |
| `Code_standalone.gs` | 독립 Apps Script 프로젝트용(시트 ID를 코드에 넣어 `openById`로 엶) — **현재 배포본**. |
| `_check/` | 검증 스크립트와 스크린샷 (로컬 작업 폴더에만 있고 저장소에는 올리지 않음) |
| `off-wanted-2027.csv` | 시트를 직접 만들 때 붙여넣을 헤더 CSV |

---

## 1. 구글 시트

제목 **2027 EICU 시니어 오프 원티드**, 첫 번째 탭 A1:E1 헤더:

```
date | name | memo | updated_at | created_at
```

구글 계정에 Drive 권한이 연결돼 있으면 아래 두 줄로 끝납니다(탭 이름은 `metadata` 로 확인):

```bash
gog sheets create "2027 EICU 시니어 오프 원티드"
gog sheets update <시트ID> "<첫 탭 이름>!A1:D1" --values-json '[["date","name","memo","updated_at"]]'
```

권한이 없으면 시트를 화면에서 직접 만들고 `off-wanted-2027.csv`를 A1에 붙여넣어도 됩니다.
`Code.gs`의 `getSheet_()`가 시트가 비어 있으면 헤더를 스스로 채우므로
빈 스프레드시트만 만들어 두어도 됩니다.

## 2. Apps Script 배포 (완료 · 2026-12-16)

`2027 EICU 시니어 오프 원티드 API`라는 **독립 Apps Script 프로젝트**로 배포했습니다.
`Code_standalone.gs`(시트 ID 내장)를 넣었고, 실행 계정은 나(a77314233@gmail.com), 액세스 권한은 **모든 사용자**입니다.

- 웹 앱 URL: `https://script.google.com/macros/s/AKfycbwUj7O3AdlTcG4vkTD14P74cZRE1UKu6vNfd6j0gLbVaTpzKufw4JPMmsaQsN06xvwp5g/exec`
- 이 주소는 `index.html`의 `API_URL`에 들어 있습니다.
- 고칠 때: script.google.com → `2027 EICU 시니어 오프 원티드 API` → 코드 수정 → **배포 → 배포 관리 → 수정(연필) → 새 버전**.
- ⚠️ Chrome에 구글 계정이 여러 개 로그인돼 있으면 시트의 **확장 프로그램 → Apps Script**나 웹 앱 주소가 `/u/1/`로 바뀌면서 "현재 파일을 열 수 없습니다"가 뜹니다. 그때는 시크릿 창에서 열거나 주소에서 `/u/1`을 지우세요. (그래서 바운드 대신 독립 프로젝트로 배포했습니다.)

## 3. 페이지에 URL 넣기

`index.html` 맨 위 스크립트의 한 줄:

```js
const API_URL = "";   // ← 복사한 …/exec 주소를 여기에 붙여넣기
```

- **비어 있으면** 로컬 미리보기 모드: 이 기기 `localStorage`에만 저장(공유 안 됨).
- **URL을 넣으면** 바로 시트와 동기화: 열 때·1분마다·화면 복귀 시 새로 읽고,
  등록/해제는 즉시 POST로 저장합니다.

## 4. 페이지 올리기

`index.html`은 정적 파일 하나라 아무 호스팅에나 올리면 됩니다.
올린 주소를 7명에게 보내고, 아이폰은 **공유 → 홈 화면에 추가**로 앱처럼 쓰면 편합니다.

지금은 이 저장소의 **GitHub Pages**(`main` / `/`)로 올라가 있습니다 → https://a77314233-bot.github.io/EICU_CRN_off_calander/
파일을 고쳐 `main`에 푸시하면 1분 안에 그 주소에 반영됩니다.

---

## 쓰는 법

- **공지 + 익명 한마디**: 맨 위 공지 카드에 “날짜 조율에 힘써 주세요! 💪” 안내가 있고, 그 아래 입력창에 이름·PIN 없이 누구나 한마디를 익명으로 남길 수 있습니다(200자까지, 새 시트 탭 `의견`에 쌓임).
- **내 이름 + PIN**: 위쪽 칩에서 내 이름을 누르고 4자리 PIN을 넣으면 그 기기에 기억됩니다.
  PIN이 맞아야 로그인되고, 로그인한 사람의 것만 등록·해제·메모할 수 있습니다. **로그아웃** 버튼도 있습니다.
- **등록/해제**: 달력에서 날짜를 톡 누르면 내 이름이 등록/해제됩니다(화면에 즉시 반영, 서버 저장은 뒤에서 따라감). 연달아 눌러도 순서대로 처리됩니다.
- **날짜 상세**: 날짜를 길게 누르면(PC는 우클릭) **그 날 원티드를 신청한 사람만** 보이며, **남의 메모가 먼저(먼저 신청한 순), 내 줄은 맨 아래**에 보입니다. 내 줄에만 해제와 **메모**(80자) 버튼이 있고, 다른 사람 줄은 잠겨 있습니다. 로그인한 본인이 아직 신청하지 않은 날이면 아래 `＋ 내 원티드 등록` 버튼이 있습니다.
- **연간 전체**: 월별 요약 표(가로축 1~12월).
- **CSV 내보내기**: 지금 기록 전체를 CSV로 내려받습니다(시트 백업용).

## PIN 잠금

- 잠금을 넣은 이유: 이름을 아무나 고를 수 있으면 다른 사람 이름으로 등록하거나 지울 수 있어서, 이름마다 PIN을 두었습니다.
- PIN은 Script Properties `EICU2027_PIN_HASHES_V1`에 이름별 SHA-256(`이름|PIN`) 해시로 저장합니다(스크립트 소유자만 볼 수 있음).
- `login` 액션으로 확인하고, `toggle`·`set_memo`는 요청의 `name`+`pin`이 맞아야 처리합니다. 다른 이름으로 보내면 `auth` 오류. 익명 한마디(`add_opinion`)은 PIN을 요구하지 않습니다.
- 본인 PIN 변경: 로그인 뒤 상단 `PIN 변경` → 새 4자리 두 번 입력 → `change_pin`(현재 pin 확인 후 새 해시로 교체).
- **PIN 분실**: 로그인 화면에 "하림 님께 말씀해 주세요" 안내가 있습니다. 정하림 님으로 로그인하면 상단 `PIN 초기화`가 보이고, 사람을 고르면 새 랜덤 4자리 PIN을 만들어 화면에 한 번 보여 줍니다(`reset_pin`, 관리자 PIN 확인). 본인 PIN은 로그인 뒤 `PIN 변경`으로 바꿀 수 있습니다.
- 정하림 님 본인이 PIN을 잊으면 Apps Script 속성 `EICU2027_PIN_HASHES_V1`의 정하림 해시를 직접 바꾸거나 피클에 말해 주세요. (원래 PIN 7개는 저장소 밖 `_private/pins.json`) 

## 데이터 규칙

- `date`: `YYYY-MM-DD` (2027년만 허용)
- `name`: 위 7명 중 하나만 허용
- `memo`: 80자까지, 빈 값이면 메모 없음
- `updated_at`: 서버가 ISO 시각으로 기록
- 같은 (날짜, 이름)은 한 행만 존재합니다. `toggle`은 있으면 지우고 없으면 넣습니다.
- 두 번째 탭 `의견`: A `time`(ISO) · B `text`(200자까지) — 익명 한마디. 첫 `add_opinion` 때 없으면 자동으로 만듭니다.

## 공휴일

2027년 **월력요항**(우주항공청 공고 제2026-0078호, 2026-06-29) 기준 24일을 넣었습니다.
대체공휴일 7일 포함: 2/9 · 5/3 · 7/19 · 8/16 · 10/4 · 10/11 · 12/27.
노동절(5/1)·제헌절(7/17)은 2026년부터 공휴일이라 포함, 2027년에는 선거일이 없습니다.
임시공휴일이 정해지면 `index.html`의 `HOLIDAYS`에 한 줄만 추가하면 됩니다.

```js
'2027-06-03': { short:'임시', full:'임시공휴일' },
```

## 검증

```bash
export LD_LIBRARY_PATH=/workspace/work/debs/libs/usr/lib/x86_64-linux-gnu
python3 _check/check.py      # 화면: 모바일 390px · 데스크톱 1280px
python3 _check/check_gas.py  # Code.gs 로직: 가짜 시트/잠금
python3 _check/check_api.py  # API_URL 모드 실제 HTTP 왕복
python3 _check/check_v5.py   # 빠른 반응·신청자만 보기·PIN 초기화 (32개 항목)
python3 _check/check_v6.py   # 공지·익명 한마디·날짜 상세 순서 (42개 항목)
```

스크린샷: `_check/mobile.png`, `_check/desktop.png`, `_check/mobile-year.png`, `_check/desktop-year.png`

## 알아 둘 것

- 7명이 함께 쓰려면 Apps Script 웹앱을 **전체 공개**로 배포해야 합니다.
  읽기는 공개이므로 누구나 목록은 볼 수 있지만, 쓰기는 이름별 PIN을 알아야 합니다. 링크는 7명에게만 공유하세요.
- 저장되는 정보는 **이름·날짜·메모**뿐입니다(환자 정보 없음).
- 시트를 직접 손으로 고쳐도 됩니다. 헤더 순서(date, name, memo, updated_at, created_at)만 지키면
  페이지가 그대로 읽습니다.
