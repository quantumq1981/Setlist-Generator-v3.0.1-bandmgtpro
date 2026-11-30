# BandLeaderHQ redesign — audit and phased delivery

Working spec: *Band Leader HQ Redesign MD* (owner brief, 2026-11-30). Rule zero of that
brief is **non-regression**: nothing is removed or renamed, no stored-data key changes,
and any risky change becomes a written proposal instead of code.

| # | Deliverable | File |
|---|---|---|
| 1 | Baseline report (architecture, screens, features, tests, tools) | [01-baseline-report.md](01-baseline-report.md) |
| 2 | Findings matrix (with severity and evidence) | [02-findings-matrix.md](02-findings-matrix.md) |
| 3 | Prioritized backlog (Impact / Effort / Risk / Confidence) | [03-prioritized-backlog.md](03-prioritized-backlog.md) |
| 4 | Design / IA specification | [04-design-ia-spec.md](04-design-ia-spec.md) |
| 5 | Implementation summary | [05-implementation-summary.md](05-implementation-summary.md) |
| 6 | Verification evidence | [06-verification-evidence.md](06-verification-evidence.md) |
| 7 | Risk register and rollback plan | [07-risk-register-rollback.md](07-risk-register-rollback.md) |
| 8 | Deferred and rejected proposals | [08-deferred-rejected.md](08-deferred-rejected.md) |

## Phases

| Phase | Scope | Status |
|---|---|---|
| **A** | Audit and these documents | Done (this PR) |
| **B** | Phone/tablet and accessibility quick wins (CSS plus small, additive JSX) | Done (this PR) |
| **C** | Navigation/IA consolidation: export bar beside the setlists, collapsible Add-Song form, one described Import ▾ menu, grouped data-safety actions, band bar tidy, confirm on Clear setlists, Clear All fix | Done (same PR, second commit) |
| **D** | Token pass: AA-contrast accent text, white-on-blue and CTA label tokens; off-token inline colors retired; last unnamed fields labelled | Done (PR after #175) |

Every change is tagged with a finding ID (`RD-…`) in the CSS comments and in the
findings matrix, so any line of the diff can be traced back to its evidence.

## Reproducing the measurements

`tools/ui-audit/` holds the headless scripts that produced every number in these
documents (responsive audit, modal audit, non-regression drive). See its README.
