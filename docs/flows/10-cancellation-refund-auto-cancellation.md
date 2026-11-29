# Flow: 10 — Cancellation, Refund & Auto-Cancellation

**Features referenced:** F10-001 (Voluntary Cancellation Request & Approval), F10-002 (Refund Calculation & Processing), F10-003 (Auto-Cancellation for Non-Payment), F10-004 (Inventory Release, Notifications & Handoff)

**Actors:** Citizen (request), Housing/Estate Officer (process), Accounts Officer (refund payment), System (auto-cancellation), Approver, Auditor.

```mermaid
flowchart TD
    A1[Citizen voluntary cancellation request] --> C[Review / clarification]
    A2[System: non-payment threshold reached] --> B[Auto-cancellation eligibility check]

    C --> D[Configured approval]
    D -->|Rejected| Z1[Request closed]
    D -->|Approved| E[Cancellation approved]

    B -->|Not eligible / exception held| Z2[Skipped, logged]
    B -->|Eligible| E

    E --> F[Refund case created]
    F --> G[Calculation reviewed]
    G --> H[Processing]
    H -->|Completed| I[Citizen notified, refund settled]
    H -->|On hold / rejected| J[Exception handling]

    E --> K[Unit release eligibility verified]
    K --> L[Unit back to Available — Module 04]
    L --> M[Portal inventory refreshed, citizen & internal notices sent]
```

**Reading guide:** Two independent entry points feed the same downstream chain: a citizen-initiated request (A1, needs Approver sign-off at D) and a fully automatic system trigger (A2, no human decision — only an eligibility check at B). Both converge at "Cancellation approved" (E), after which refund (F–J) and inventory release (K–M) proceed identically regardless of which path started it.
