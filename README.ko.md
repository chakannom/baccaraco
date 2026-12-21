# Baccaraco

[English](README.md) | **한국어**

가상 칩으로 바카라를 연습하는 웹 애플리케이션입니다. 계정 생성, 베팅,
카드 배부, 결과 조회와 칩 원장을 제공합니다. 입출금·결제·실제 금전 거래는 지원하지 않습니다.

[스크린샷](#스크린샷) · [주요 기능](#주요-기능) · [시작하기](#시작하기) · [프로젝트 구조](#프로젝트-구조) ·
[검증 및 포맷팅](#검증-및-포맷팅) · [배포](#배포) · [라이선스 및 출처](#라이선스-및-출처)

## 스크린샷

| 로그인 화면                                               | 플레이 화면                                                                     |
| --------------------------------------------------------- | ------------------------------------------------------------------------------- |
| ![Baccaraco 한국어 로그인 화면](docs/images/login-ko.png) | ![한 라운드를 마친 Baccaraco 한국어 게임 테이블](docs/images/game-table-ko.png) |

## 주요 기능

- 한국어·영어 전환과 브라우저별 언어 설정 저장. 기본 언어는 한국어입니다.
- 가입 시 연습용 칩 1,000개와 일회용 복구 코드 발급.
- 단일·복수 베팅, 칩 추가·두 배·되돌리기, 중단된 베팅의 재개·취소.
- 8덱 슈, 시작 시 번 카드, 끝에서 14장 앞 컷 카드, 컷 이후 마지막 한 라운드 처리.
- 바카라 서드 카드 규칙에 따른 자동 배부와 HTML/CSS 카드 표시.
- 베팅 예약·정산·취소와 모든 잔액 변동의 원장 기록. UUID 요청과 계정별 DB 잠금으로 중복 처리 방지.
- 예약된 베팅이 없고 잔액이 1,000칩 미만일 때 시간당 한 번 1,000칩까지 무료 충전.
- 계정 복구·암호 변경, 관리자 계정 정지 관리·원장 대조·감사 기록.

### 베팅 규칙

| 베팅             | 적중 조건                             | 순이익 배당 |
| ---------------- | ------------------------------------- | ----------- |
| 플레이어         | 플레이어 승리                         | 1:1         |
| 뱅커             | 뱅커 승리                             | 0.95:1      |
| 타이             | 두 패의 점수 동일                     | 8:1         |
| 플레이어 페어    | 플레이어의 첫 두 카드 숫자 동일       | 11:1        |
| 뱅커 페어        | 뱅커의 첫 두 카드 숫자 동일           | 11:1        |
| 어느 쪽이든 페어 | 한쪽 이상에서 페어                    | 5:1         |
| 퍼펙트 페어      | 한쪽 이상의 첫 두 카드 숫자·무늬 동일 | 25:1        |

적중 시 원금도 반환됩니다. 타이 발생 시 플레이어·뱅커 베팅은 원금을 반환하며,
페어 베팅은 별도로 정산합니다. 잔액과 지급액은 0.01칩 단위로 유지합니다.
한 라운드의 총 베팅 한도는 100,000칩이며 베팅 금액은 정수입니다.
구현은 [게임 규칙](backend/src/main/java/city/draco/baccaraco/service/game/BaccaratRules.java)과
[슈 관리](backend/src/main/java/city/draco/baccaraco/service/game/BaccaratShoe.java)를 참고하세요.

## 기술 스택

| 구분         | 기술                                                           |
| ------------ | -------------------------------------------------------------- |
| 백엔드       | Java 21, Spring Boot, Spring Security, Spring Data JPA, Gradle |
| 프론트엔드   | Angular 22.2.4, TypeScript, SCSS                               |
| 데이터베이스 | H2, MySQL                                                      |
| 테스트       | JUnit, Vitest, Playwright Chromium                             |
| 배포         | Docker Compose, Nginx                                          |

의존성 버전은 [백엔드 빌드 설정](backend/build.gradle)과
[프론트엔드 패키지](frontend/package.json)를 기준으로 합니다.

## 시작하기

### 요구 사항

- JDK 21 이상: 빌드는 Java 21을 대상으로 합니다.
- Node.js 24.15 이상인 24.x 버전, npm 10 또는 11.
- Docker로 실행하려면 Docker와 Compose가 필요합니다.

아래 명령은 저장소 루트에서 시작합니다. Gradle Wrapper가 포함되어 있으며,
Windows에서는 `./gradlew` 대신 `gradlew.bat`를 사용합니다.

### 설치 및 실행

저장소 공통 포맷터와 Git 훅을 설치합니다.

```sh
npm ci
```

첫 번째 터미널에서 백엔드를 실행합니다.

```sh
cd backend
./gradlew bootRun
```

두 번째 터미널에서 프론트엔드를 실행합니다.

```sh
cd frontend
npm ci --ignore-scripts
npm start
```

<http://127.0.0.1:4200>에 접속합니다. 개발 서버가 `/api` 요청을 백엔드의
8080 포트로 전달합니다. 가입 후 표시되는 일회용 복구 코드를 안전하게 보관하세요.
화면 경로는 `/table`, `/account`, `/admin`, `/login`, `/register`, `/recover`입니다.

### 데이터 저장 및 인증

기본 H2 데이터베이스는 메모리에서 실행되므로 **백엔드를 재시작하면 데이터가 사라집니다.**
MySQL을 사용하려면 데이터베이스와 계정을 준비하고 다음 환경 변수를 설정합니다.

| 환경 변수                    | 설명                               |
| ---------------------------- | ---------------------------------- |
| `SPRING_DATASOURCE_URL`      | `jdbc:mysql://HOST:3306/baccaraco` |
| `SPRING_DATASOURCE_USERNAME` | DB 사용자 이름                     |
| `SPRING_DATASOURCE_PASSWORD` | DB 암호                            |

두 DB 드라이버가 포함되어 있어 드라이버·방언을 별도로 설정할 필요가 없습니다.
기본 스키마 설정은 `update`이며 DB 계정에는 테이블 생성·변경 권한이 필요합니다.
MySQL의 계정·라운드·원장은 재시작 후 유지되지만 HTTP 세션은 유지되지 않습니다.
백엔드는 한 인스턴스로 실행하세요.

인증에는 HttpOnly 세션 쿠키와 CSRF 보호를 사용합니다. 기본 세션 만료는 미사용 1시간입니다.
암호는 BCrypt로, 복구 코드는 SHA-256 다이제스트로 저장합니다.
설정은 [기본 설정](backend/src/main/resources/config/application.yml)과
[운영 설정](backend/src/main/resources/config/application-prod.yml)을 참고하세요.

## 프로젝트 구조

```text
backend/
  src/main/java/city/draco/baccaraco/
    config/                 # 애플리케이션·보안 설정
    domain/                 # 엔티티와 베팅 종류
    repository/             # 데이터 접근
    security/               # 인증·세션·요청 제한
    service/                # 계정·게임·운영 로직, DTO와 게임 규칙
    web/rest/               # HTTP API와 오류 처리
frontend/
  src/app/
    core/                   # 인증·모델·다국어
    entities/               # 게임 API 클라이언트
    layouts/                # 공통 레이아웃
    pages/                  # 테이블·계정·관리자·인증 화면
    shared/                 # 카드·언어 선택 컴포넌트
  README.md                 # 프론트엔드 개발 안내
docker/                    # Dockerfile·Compose·Nginx 설정
```

백엔드는 JHipster의 resource → service → repository 계층·명명 관례를 참고했습니다.
API 정의는 [REST 리소스](backend/src/main/java/city/draco/baccaraco/web/rest),
클라이언트 개발 안내는 [프론트엔드 README](frontend/README.md)를 참고하세요.

## 검증 및 포맷팅

각 명령은 저장소 루트에서 시작합니다.

```sh
cd backend
./gradlew clean build
```

```sh
cd frontend
npm run build
npx playwright install chromium
npm test -- --watch=false
```

프론트엔드 테스트는 Vitest와 Playwright Chromium을 사용합니다. 기존 Chrome은
`CHROME_BIN`으로 지정할 수 있습니다. 운영 빌드와 테스트는 ZoneJS 없이 실행합니다.
백엔드 통합 테스트의 `*ResourceIT`도 Gradle `test`에 포함됩니다.

루트에서 전체 포맷을 검사하거나 적용할 수 있습니다.

```sh
npm run format:check
npm run format
```

Git 커밋 훅은 스테이징된 파일을 포맷합니다. `npm ci --ignore-scripts`로 루트 도구를
설치했다면 `npm run hooks:install`로 훅을 설치하세요.

## 배포

```sh
docker compose -f docker/docker-compose.yml up --build
```

Compose는 프론트엔드를 `127.0.0.1:4200`에 노출합니다.
운영 프로필은 Secure 쿠키를 사용하므로 **HTTPS 종료 프록시를 통해 서비스해야 로그인할 수 있습니다.**
로컬 HTTP 개발에는 위의 개발 서버 실행 방법을 사용하세요.
필요에 따라 DB 환경 변수와 `SESSION_LIFETIME`, `BOOTSTRAP_ADMIN_USERNAME`,
`BOOTSTRAP_ADMIN_PASSWORD`를 설정합니다. 외부 접근·TLS·영속 DB는 운영 환경에서 구성합니다.

프론트엔드와 백엔드는 함께 배포하세요. API는 `/api/**`와 쿠키 세션을 사용합니다.
JAR 산출물은 `backend/build/libs/baccaraco-1.0.0.jar`, 웹 산출물은 `frontend/dist/baccaraco/`입니다.

배포 시 `3rdpartylicenses.txt`와 `assets/legal/`을 포함해야 합니다.
루트 `LICENSE`와 `THIRD_PARTY_NOTICES.md`는 프론트엔드 빌드 시 `assets/legal/`로 복사되며,
백엔드 JAR에는 `META-INF/`에 포함됩니다.

## 라이선스 및 출처

Baccaraco에서 직접 작성한 애플리케이션 코드에는 [MIT 라이선스](LICENSE)를 적용합니다.
참고 프로젝트에서 유래한 저작물과 외부 의존성·도구의 권리 및 라이선스는 각각 유지됩니다.

참고 프로젝트: **Ádám Dr. Porkoláb**의
[Baccaratio](https://github.com/aporkolab/baccaratio),
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
원본에서 가져오거나 개작한 부분에는 CC BY 4.0 조건이 적용됩니다.
원저작자의 후원·승인을 의미하지 않습니다.

출처, 라이선스 적용 범위, 외부 의존성·도구의 고지는
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)를 참고하세요.
