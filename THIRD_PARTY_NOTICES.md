# Third-party notices

[English README](README.md#license-and-attribution) | [한국어 README](README.ko.md#라이선스-및-출처)

## License scope

Copyright (c) 2026 Baccaraco contributors.

The [MIT license](LICENSE) covers application code authored for Baccaraco.
Material originating from Baccaratio, dependencies, build tools, and container
images retains its respective rights and license terms. Baccaratio material is
subject to CC BY 4.0; Baccaraco's MIT license applies to its authors' contributions.

## Reference project: Baccaratio

- **Work:** Baccaratio.
- **Creator / attribution name:** [Ádám Dr. Porkoláb](https://aporkolab.com).
- **Source:** <https://github.com/aporkolab/baccaratio>.
- **Reference commit:** [`647688d66a28aab3c7fc12f7ce52d713900cb738`](https://github.com/aporkolab/baccaratio/tree/647688d66a28aab3c7fc12f7ce52d713900cb738).
- **Original license declaration:** [README, Legal information](https://github.com/aporkolab/baccaratio/blob/647688d66a28aab3c7fc12f7ce52d713900cb738/README.md#legal-information).
- **License:** [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/).
- **License conditions and disclaimer of warranties:** [CC BY 4.0 legal code](https://creativecommons.org/licenses/by/4.0/legalcode.en), including Sections 3 and 5.

Baccaratio is a reference for the baccarat practice workflow, seven wager types
and payout options, and chip selection values.

**Modification notice:** Game rules, shoe handling, persistence, settlement,
authentication, and UI have Baccaraco-specific implementations.

To the extent any copyrightable material from Baccaratio is retained or adapted,
that material remains subject to CC BY 4.0, including attribution, preservation
of supplied notices, a license link, and identification of modifications.
Baccaraco's MIT license applies to its authors' contributions and does not remove
these obligations. Preserve this attribution with distributions containing such
material. No sponsorship, endorsement, or official affiliation with the original
creator is implied.

## Included tools

| Paths                                                               | Component      | License and notices                                                                                                                                        |
| ------------------------------------------------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend/gradlew`, `backend/gradlew.bat`, `backend/gradle/wrapper/` | Gradle Wrapper | Apache-2.0 and bundled-component notices; preserve script headers, [LICENSE](backend/gradle/wrapper/LICENSE), and [NOTICE](backend/gradle/wrapper/NOTICE). |

## Installed and bundled dependencies

Spring Boot, Spring Security, Spring Data JPA, Hibernate, H2, MySQL Connector/J,
Angular, RxJS, tslib, Gradle, TypeScript, Vitest, Playwright, build tools,
formatters, and other direct or transitive dependencies are third-party software.
They retain their own license terms and authorship. Consult the license and
notice files supplied with the exact packages and JARs being distributed; the
MIT declaration for Baccaraco does not cover them. This document is not a complete
transitive dependency license inventory.

Angular production builds extract bundled dependency notices into
`3rdpartylicenses.txt`. Keep that generated file with the compiled frontend.
The backend JAR retains dependency JARs under `BOOT-INF/lib/`; preserve their
embedded license and notice files when distributing or repackaging them.
Container base images and their operating-system packages retain their own terms.

## Architectural reference

JHipster's resource → service → repository layering and naming conventions
informed the code organization. This statement attributes architectural guidance;
it does not claim ownership of JHipster or imply an official affiliation.
Any included JHipster material is subject to its own license.

## Distribution locations

The root `LICENSE` and this document are the canonical application license and
notice files. Angular copies them during builds to `assets/legal/LICENSE` and
`assets/legal/THIRD_PARTY_NOTICES.md`; Docker frontend builds use the same inputs.
The backend build includes them as `META-INF/LICENSE` and
`META-INF/THIRD_PARTY_NOTICES.md` in the application JAR.

Distribute these files together with applicable dependency and tool notices.
The README files and application links point to these canonical or bundled copies.
