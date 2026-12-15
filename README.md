# Right First Time — Human-in-the-Loop P2P Prototype

A demonstration prototype for improving the quality, routing, review, and traceability of position-to-person (P2P) workforce requests.

> **Prototype disclosure:** This repository is an independent demonstration prototype. It is not an Emirates production system, is not connected to Emirates systems, and has not been validated using Emirates operational data. Names, employee identifiers, requests, event logs, process metrics, and workflow outcomes in the demo are synthetic examples. No Emirates endorsement or production deployment is implied.

## Product concept

The workflow is organized around five stages:

1. **Prevent** — validate required fields and policy-style rules before submission.
2. **Predict** — provide a transparent, heuristic risk indication to help prioritize review.
3. **Explain** — show the input factors contributing to the indication.
4. **Human decision** — keep approval, rejection, return, and override decisions with authorized people.
5. **Audit** — record the sequence of demo actions for review.

The intended outcome is fewer avoidable request returns, clearer accountability, and better visibility into process bottlenecks. The new Case Decision Brief assembles the checks and evidence into a reviewer-ready case pack; it does not approve or reject a case.

## Current implementation status

| Area | Current prototype status |
|---|---|
| Smart request validation | Deterministic rule checks in code |\n| Case Decision Brief | Validation evidence, rule drivers, evidence gaps, human checklist, provenance, and case activity |
| Risk indication | Deterministic heuristic simulator; **not** a trained ML model |
| Risk explanation | Deterministic fixed-rule contributions; **not** SHAP values or calibrated probabilities |
| Process mining | Generated synthetic event log and simulated distributions |
| Audit trail | In-memory demo log; not durable or tamper-proof |
| Requests and workflow state | In-memory demo data; persistence is not configured |
| Gemini assistant | Optional integration in code; requires a configured `GEMINI_API_KEY` and runtime verification |
| ERP / HRIS integration | Not implemented; no live connection or data exchange is performed |
| Production security | Production authentication, authorization, and enterprise controls are not established |

Treat every score, percentage, process metric, and sample case as illustrative unless independently validated against an approved dataset.

## Run locally

Requirements: Node.js compatible with the versions of Vite and TypeScript in `package.json`, and npm.

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run lint
```

The server entry point is `server.ts`. The frontend is built with Vite. Set `GEMINI_API_KEY` only if you want to test the optional Gemini assistant. Do not commit secrets or place real employee information in demo data.

## Safe demonstration rules

- Use synthetic examples only unless the data owner has explicitly authorized a controlled test dataset.
- Do not claim Emirates integration, Emirates data, measured Emirates savings, or a trained predictive model.
- Present risk output as a decision-support signal, not a decision or an employment recommendation.
- Keep a human reviewer responsible for every consequential action.
- Explain that the current audit and workflow state are in memory and reset when the process restarts.

## Roadmap for a controlled proof of concept

1. Agree scope, process owner, data permissions, and baseline measures with the organization.
2. Replace synthetic cases with an approved, minimized, de-identified or otherwise authorized dataset.
3. Validate rules with HR, Finance, and process owners; version and approve each rule.
4. Establish a baseline and evaluate the heuristic before considering a trained model.
5. Add enterprise identity, role-based access, persistent storage, retention controls, and tamper-evident audit.
6. Connect to an ERP/HRIS sandbox only through an approved interface and explicit human authorization.
7. Run a time-boxed pilot and report measured outcomes with methodology and limitations.

See [PITCH_READINESS.md](PITCH_READINESS.md), [DEMO_SCRIPT.md](DEMO_SCRIPT.md), and [POC_PLAN.md](POC_PLAN.md).
