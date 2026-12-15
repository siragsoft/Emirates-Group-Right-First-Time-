# Controlled Proof-of-Concept Plan

## Objective

Determine whether pre-submission validation and human-in-the-loop workflow support can reduce avoidable P2P rework and improve process visibility in a defined business unit.

## Proposed phases

### Phase 0 — Scope and governance
- Select one or two request types with a named process owner.
- Map the current workflow, handoffs, approval authority, and exception paths.
- Confirm data ownership, privacy requirements, retention, and access approvals.
- Agree which decisions remain exclusively with human reviewers.

### Phase 1 — Baseline
Collect an approved baseline for a defined period:
- Total submitted requests.
- First-Time-Right rate.
- Avoidable return rate and return reasons.
- Median and 90th-percentile end-to-end cycle time.
- Average number of rework loops per request.
- Queue wait time by process stage.

### Phase 2 — Rule validation
- Review each validation rule with HR, Finance, and relevant business owners.
- Document rule owner, rationale, effective date, exceptions, and version.
- Test positive, negative, boundary, and exception cases.
- Require human approval before changing production rules.

### Phase 3 — Secure sandbox pilot
- Use only authorized and minimized data.
- Implement enterprise authentication and role-based access.
- Add persistent storage, retention controls, and tamper-evident audit.
- Connect only to approved sandbox interfaces; no production write-back by default.
- Require explicit human confirmation for every consequential workflow action.

### Phase 4 — Evaluation
Compare pilot outcomes with the baseline and report:
- First-Time-Right rate change.
- Avoidable return rate change.
- Median and 90th-percentile cycle-time change.
- Rework loops per request.
- Reviewer acceptance and override rates.
- False-positive and false-negative rates for any risk flags.
- User feedback and operational exceptions.

## Success criteria

Set numeric targets with the process owner after the baseline is measured. Do not promise a percentage reduction or financial return before the baseline and pilot results exist.

## Risk controls

| Risk | Control |
|---|---|
| Incorrect or outdated business rules | Named rule owners, versioning, test suite, approval workflow |
| Over-reliance on risk scores | Human decision authority, explanation, override, monitoring |
| Biased or poor-quality historical data | Data quality review, subgroup evaluation, documented limitations |
| Exposure of employee information | Data minimization, access controls, retention policy, approved environment |
| False impression of ERP integration | Sandbox-only connector, clear integration status, no simulated status presented as live |
| Loss or alteration of audit history | Durable append-only records, access restrictions, integrity checks, retention controls |

## Current prototype gaps before any real pilot

- No production authentication or role-based authorization has been established in the reviewed code.
- Request and audit data are held in memory.
- The risk engine is a deterministic heuristic, not a trained or validated model.
- Process analytics are based on synthetic generated events.
- No live ERP/HRIS integration has been established.
- The optional Gemini assistant requires a configured key and separate runtime verification.

These gaps are PoC engineering work, not capabilities to imply are already delivered.
