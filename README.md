# Baccaraco

**English** | [한국어](README.ko.md)

A web application for practicing baccarat with virtual chips. Create an account,
place wagers, deal cards, review results, and inspect the chip ledger.
There are no deposits, withdrawals, payments, or real-money balances.

[Screenshots](#screenshots) · [Features](#features) · [Getting started](#getting-started) · [Project structure](#project-structure) ·
[Checks and formatting](#checks-and-formatting) · [Deployment](#deployment) · [License and attribution](#license-and-attribution)

## Screenshots

| Sign in                                                          | Game table                                                                      |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| ![Baccaraco sign-in screen in English](docs/images/login-en.png) | ![Baccaraco game table in English after a round](docs/images/game-table-en.png) |

## Features

- Korean and English, with a browser-saved language preference. Korean is the default.
- 1,000 practice chips and a one-time recovery code on registration.
- Single and multiple wagers; add, double, and undo controls; resume or cancel interrupted reservations.
- Eight-deck shoes, opening burns, a cut card 14 cards from the end, and one final round after the cut.
- Automatic baccarat third-card rules and locally rendered HTML/CSS cards.
- Wager reservation, settlement, cancellation, and a ledger for every balance change. UUID commands and per-account DB locks prevent duplicate processing.
- An hourly refill to 1,000 chips when the balance is below 1,000 and no wager is reserved.
- Account recovery, password changes, and administrator tools for suspensions, ledger reconciliation, and audit records.

### Wager rules

| Wager        | Winning condition                                               | Net profit odds |
| ------------ | --------------------------------------------------------------- | --------------- |
| Player       | Player wins                                                     | 1:1             |
| Banker       | Banker wins                                                     | 0.95:1          |
| Tie          | Both hands have the same total                                  | 8:1             |
| Player pair  | Player's first two cards have the same rank                     | 11:1            |
| Banker pair  | Banker's first two cards have the same rank                     | 11:1            |
| Either pair  | At least one hand has a pair                                    | 5:1             |
| Perfect pair | At least one hand's first two cards have the same rank and suit | 25:1            |

Winning wagers also return the stake. A tie returns the stake on player and banker
wagers; pair wagers settle independently. Balances and payouts preserve 0.01 chips.
Wagers use whole chips, with a total limit of 100,000 chips per round.
See the [game rules](backend/src/main/java/city/draco/baccaraco/service/game/BaccaratRules.java) and
[shoe implementation](backend/src/main/java/city/draco/baccaraco/service/game/BaccaratShoe.java).

## Technology stack

| Area       | Technology                                                     |
| ---------- | -------------------------------------------------------------- |
| Backend    | Java 21, Spring Boot, Spring Security, Spring Data JPA, Gradle |
| Frontend   | Angular 22.2.4, TypeScript, SCSS                               |
| Database   | H2, MySQL                                                      |
| Testing    | JUnit, Vitest, Playwright Chromium                             |
| Deployment | Docker Compose, Nginx                                          |

Dependency versions are defined in the [backend build](backend/build.gradle) and
[frontend package](frontend/package.json).

## Getting started

### Prerequisites

- JDK 21 or later; the build targets Java 21.
- Node.js 24.15 or later within the 24.x line, and npm 10 or 11.
- Docker with Compose for container deployment.

Commands below start at the repository root. The Gradle Wrapper is included;
on Windows, use `gradlew.bat` instead of `./gradlew`.

### Install and run

Install the shared formatters and Git hooks:

```sh
npm ci
```

Start the backend in the first terminal:

```sh
cd backend
./gradlew bootRun
```

Start the frontend in a second terminal:

```sh
cd frontend
npm ci --ignore-scripts
npm start
```

Open <http://127.0.0.1:4200>. The development server forwards `/api` requests to
backend port 8080. Store the one-time recovery code displayed after registration.
Views are `/table`, `/account`, `/admin`, `/login`, `/register`, and `/recover`.

### Persistence and authentication

The default H2 database runs in memory: **restarting the backend deletes its data.**
To use MySQL, create a database and account, then configure:

| Environment variable         | Description                        |
| ---------------------------- | ---------------------------------- |
| `SPRING_DATASOURCE_URL`      | `jdbc:mysql://HOST:3306/baccaraco` |
| `SPRING_DATASOURCE_USERNAME` | Database username                  |
| `SPRING_DATASOURCE_PASSWORD` | Database password                  |

Both drivers are included; no explicit driver or dialect setting is needed.
The default schema mode is `update`, so the database account needs table creation
and alteration permissions. MySQL accounts, rounds, and ledger entries survive
restarts; HTTP sessions do not. Run one backend instance.

Authentication uses HttpOnly session cookies and CSRF protection. The default
session timeout is one hour of inactivity. Passwords use BCrypt; recovery codes
are stored as SHA-256 digests. See the [default configuration](backend/src/main/resources/config/application.yml)
and [production configuration](backend/src/main/resources/config/application-prod.yml).

## Project structure

```text
backend/
  src/main/java/city/draco/baccaraco/
    config/                 # Application and security configuration
    domain/                 # Entities and wager types
    repository/             # Data access
    security/               # Authentication, sessions, request limits
    service/                # Account, game, admin logic, DTOs and game rules
    web/rest/               # HTTP API and error handling
frontend/
  src/app/
    core/                   # Authentication, models, translations
    entities/               # Game API client
    layouts/                # Shared layouts
    pages/                  # Table, account, admin and authentication views
    shared/                 # Card and language selector components
  README.md                 # Frontend development guide
docker/                     # Dockerfiles, Compose and Nginx configuration
```

Backend organization follows JHipster's resource → service → repository layering
and naming conventions. See the [REST resources](backend/src/main/java/city/draco/baccaraco/web/rest)
for API definitions and the [frontend README](frontend/README.md) for client development.

## Checks and formatting

Start each command block at the repository root.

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

Frontend tests use Vitest with Playwright Chromium. Set `CHROME_BIN` to use an
existing Chrome installation. Production and tests run without ZoneJS.
Backend `*ResourceIT` integration tests are included in the Gradle `test` task.

Check or apply formatting from the root:

```sh
npm run format:check
npm run format
```

The Git commit hook formats staged files. If root tooling was installed with
`npm ci --ignore-scripts`, run `npm run hooks:install` to install the hook.

## Deployment

```sh
docker compose -f docker/docker-compose.yml up --build
```

Compose exposes the frontend on `127.0.0.1:4200`. The production profile uses
Secure cookies, so **serve it through an HTTPS termination proxy to sign in.**
For local HTTP development, use the development servers above.
Configure the database variables, `SESSION_LIFETIME`, `BOOTSTRAP_ADMIN_USERNAME`,
and `BOOTSTRAP_ADMIN_PASSWORD` as needed. Set up external access, TLS, and a
persistent database for your deployment environment.

Deploy the frontend and backend together. The API uses `/api/**` and cookie sessions.
The JAR is `backend/build/libs/baccaraco-1.0.0.jar`; web output is `frontend/dist/baccaraco/`.

Include `3rdpartylicenses.txt` and `assets/legal/` in web deployments.
Frontend builds copy the root `LICENSE` and `THIRD_PARTY_NOTICES.md` into
`assets/legal/`; the backend JAR includes both under `META-INF/`.

## License and attribution

Application code authored for Baccaraco is available under the [MIT license](LICENSE).
Material originating from the reference project, dependencies, and tools retains
its respective rights and license terms.

Reference project: [Baccaratio](https://github.com/aporkolab/baccaratio) by
**Ádám Dr. Porkoláb**, offered under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Any material copied or adapted from Baccaratio remains subject to CC BY 4.0.
No endorsement by the original author is implied.

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for attribution, license scope,
and dependency and tool notices.
