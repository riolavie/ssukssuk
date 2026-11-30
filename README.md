# 🌱 쑥쑥 우리반

초등 학급경영을 위한 **게이미피케이션 미션 인증 + 학급 자치** 웹앱입니다.
작은 미션 하나하나가 모여 학생 개인의 파트너가 자라고, 교실 TV 속 **우리 반 공동 오브젝트**가 함께 자라요.

- **기술 스택:** React 19 (Vite) · Tailwind CSS 4 · Lucide Icons · Firebase (Auth + Firestore 실시간)
- **화면:** 학생 / 부장 학생(승인 관리) / 교사 관리자 / 교실 TV 대시보드

## 빠르게 체험하기 (Firebase 없이)

```bash
npm install
npm run dev
```

`.env.local`이 없으면 **체험 모드**로 동작합니다. 데이터는 이 브라우저(localStorage)에 저장되고,
같은 컴퓨터의 다른 탭과 실시간으로 동기화돼요. 첫 화면의 **[예시 학급 만들기]**를 누르면 24명 학급이 만들어집니다.

| 역할 | 접속 정보 |
|---|---|
| 학생 | 학급 코드 `DEMO26` → 아무 학생 → PIN `0000` (1번 환경부, 2번 학습부, 3번 우유당번 = 부장 학생) |
| 선생님 | `teacher@demo.kr` / `demo1234` |
| 교실 TV | `#/tv/DEMO26` (새 탭에서 열고 학생 화면과 나란히 보세요) |

## GitHub Pages로 배포하기

1. GitHub에서 새 저장소(예: `ssukssuk`)를 만들고 이 폴더를 `main` 브랜치에 올립니다.
2. 저장소 **Settings → Pages → Source**를 **GitHub Actions**로 바꿉니다.
3. 끝! 올릴 때마다 `.github/workflows/deploy.yml`이 자동으로 빌드·배포하고,
   `https://<아이디>.github.io/<저장소이름>/` 주소가 생깁니다.

Firebase 값을 등록하지 않으면 **체험 모드**로 배포됩니다(각 브라우저에만 저장).
학생 태블릿·교사 PC·교실 TV가 **서로 다른 기기에서 실시간으로 연결**되려면 아래 Firebase 연결이 필요해요.
(GitHub Pages는 화면 파일만 올려 두는 곳이라, 데이터를 모아 줄 저장소가 따로 있어야 해요. Firebase 무료 요금제로 충분합니다.)

## 여러 기기 실시간 연결 (Firebase, 무료)

1. [Firebase 콘솔](https://console.firebase.google.com)에서 프로젝트 생성 → 웹 앱 추가
2. **Authentication → 로그인 방법**에서 **이메일/비밀번호**, **Google**, **익명** 사용 설정
3. **Authentication → 설정 → 승인된 도메인**에 `<아이디>.github.io` 추가
4. **Firestore Database** 생성 → `firestore.rules` 내용을 **규칙** 탭에 붙여넣고 게시
5. GitHub 저장소 **Settings → Secrets and variables → Actions → New repository secret**에 아래 6개 등록
   (값은 Firebase 웹 앱 설정에서 복사)
   - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`
6. **Actions** 탭에서 `Deploy to GitHub Pages` → **Run workflow** (또는 아무 변경이나 push)

로컬에서 Firebase로 개발하려면 `.env.example`을 `.env.local`로 복사해 같은 값을 넣으세요.

> Firestore 쿼리는 단일 필드 조건만 사용하므로 별도의 복합 색인이 필요 없습니다.

## 한 반 80명 동시 실습 (연수용)

80명이 한 학급에 들어와 프로젝터의 교실 TV 화면을 함께 보는 상황에 맞춰 설계·검증했어요.

**준비 (교사 화면)**
1. 학급 만들기 → **학생 명단 → 한꺼번에 등록 → '연수·실습용 빠른 생성'**에서 80명 → 목록 채우기 → 등록
   (이름은 `참가자1…`, PIN은 모두 `0000`. 실명 대신 이 방식을 권장해요)
2. 부장 체험용으로 몇 명에게 부서 권한 켜기
3. **교실 TV 열기** → 프로젝터에 띄우고 왼쪽 위 **QR을 누르면 크게** 보여요 → 참가자들이 폰 카메라로 찍으면 학급 코드가 자동 입력돼요
4. 노트북 참가자는 주소 + 학급 코드로 접속. 80명 목록에서는 **이름·번호 검색창**이 나타나요

**80명 동시 접속을 위한 설계**
- 인증 1건 = 쓰기 묶음 1번(배치). 트랜잭션을 쓰지 않아 동시에 눌러도 서로 기다리거나 실패하지 않아요
- 학급 공동 경험치는 `increment`, 오늘 참여자는 날짜별 문서(`days/{날짜}`)에 `arrayUnion`으로 기록
- 학생 기기는 학급 현황을 실시간 구독하지 않고 1분마다(+내가 인증할 때) 새로 읽어요 → 읽기 횟수 절약
- 같은 미션을 부장 두 명이 동시에 승인해도 보안 규칙이 한 번만 반영되게 막아요
- TV는 한꺼번에 많이 들어오면 "○○님 외 N명이 에너지를 보냈습니다!"로 묶어서 보여 줘요

**무료 요금제(Spark)로 충분한가요?** 1시간 실습 기준 읽기 약 2~3만 회, 쓰기 약 1천 회로 하루 무료 한도(읽기 5만·쓰기 2만)
안에 들어와요. 한도는 매일 **오후 4~5시(한국 시간)**에 초기화되니, 같은 날 리허설을 길게 하면 넉넉하지 않을 수 있어요.
불안하면 Blaze 요금제 + 예산 알림(예: 1,000원)을 걸어 두세요. 이 규모면 실제 청구액은 몇십 원 수준이에요.

**부하 테스트** (Firestore·Auth 에뮬레이터 + `firestore.rules` 적용, 실제 앱 코드 그대로 80개 클라이언트)
```bash
npx firebase-tools emulators:start --only firestore,auth --project demo-ssuk
npm run loadtest        # 다른 터미널에서. 인원 바꾸기: N=120 npm run loadtest
```
검증 항목: 80명 동시 인증 3회(즉시형 2 + 승인 요청 1) 실패 0건, 부장 3명 동시 승인 시 중복 반영 0건,
학생/학급 경험치 합계 일치, 참여자 80명, 콤보 1회만 발동, TV 실시간 반영.

## 주소(라우트)

| 주소 | 화면 |
|---|---|
| `#/` | 시작 화면 (역할 선택) |
| `#/student` | 학생: 학급 코드 → 이름 선택 → PIN 키패드 → 나의 성장 |
| `#/join/학급코드` | QR 접속용 — 학급 코드를 자동 입력하고 이름 고르기로 이동 |
| `#/teacher` | 교사 관리자 대시보드 |
| `#/tv/학급코드` | 교실 TV (로그인 없이 읽기 전용, 전체 화면·화면 꺼짐 방지 지원) |

## 핵심 규칙

- **꾹 누르기 인증:** 기분 이모지 선택(필수) + 15자 소감(미션별 필수 여부) → 2.5초 유지. 중간에 떼면 0%로 초기화.
- **INSTANT 미션:** 즉시 개인 경험치 + 학급 공동 경험치 반영 (트랜잭션)
- **APPROVAL 미션:** `PENDING` 등록 → 해당 부서 권한 학생 또는 교사가 승인/반려. 본인 미션은 스스로 승인 불가.
- **진화:** 0/25/50/75/100% 5단계. 100% 도달 시 완성형이 랜덤 등장(아직 없는 것 우선) → 도감 등록 → 새 파트너 선택. 남은 경험치는 이월.
- **미션 주기:** 일일(하루 1회) / 주간(월~일 1회). 반려되면 다시 도전 가능.
- **학급 레벨:** 300 에너지마다 1레벨, 5단계 오브젝트(벚꽃나무 / 우주선 / 우리 반 마을).
- **80% 콤보:** 당일 1개 이상 완료한 학생 비율이 80%를 넘는 순간 TV에 무지개·황금 열매 이펙트 + 학급 에너지 +50 (하루 1회).
- 숫자 조정은 `src/lib/config.js`에서 할 수 있어요 (`HOLD_MS`, `COMMENT_MAX`, `COMBO_RATE`, `COMBO_BONUS`, `CLASS_LEVEL_EXP`, 테마·완성형 목록).

## 폴더 구조

```
src/
  lib/
    config.js          게임 데이터(테마, 단계, 완성형, 수치)
    api.js             비즈니스 로직 (인증·승인 트랜잭션, 콤보 계산, 명단 파싱, 데모 데이터)
    backend/
      firebaseAdapter.js  Firestore/Auth 연결
      localAdapter.js     체험 모드(localStorage + BroadcastChannel)
    hooks.js           onSnapshot 구독 훅, 해시 라우터
  components/          버튼·모달 등 UI, 꾹 누르기 버튼, 성장 시각화, 승인 목록
  pages/               Landing, StudentApp(+StudentLogin), TeacherApp, Display(TV)
```

## 알아 두면 좋은 점

- 학생 PIN은 학생 문서에 저장되어 같은 학급 기기에서 읽을 수 있습니다. 학생 간 장난을 막는 수준의 잠금이며,
  더 강한 보안이 필요하면 PIN 검증을 Cloud Functions로 옮기세요.
- 학생 명단 일괄 등록: `번호 이름 PIN` 한 줄에 한 명. 쉼표/탭(엑셀 복사)/공백 모두 인식, PIN 생략 시 `0000`.
- CSV 다운로드는 엑셀에서 한글이 깨지지 않도록 UTF-8 BOM을 포함합니다.
