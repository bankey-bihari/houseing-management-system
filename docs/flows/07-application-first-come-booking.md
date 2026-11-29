# Flow: 07 — Application & First-Come Booking

**Features referenced:** F07-001 (Online Application), F07-002 (Officer-Assisted Entry), F07-003 (Verification & Approval), F07-004 (Booking Confirmation), F07-005 (Concurrent-Booking Exclusivity), F07-006 (Confirmation Receipts)

**Actors:** Citizen (online), Housing/Estate Officer (full), Accounts Officer (view), Approver, Auditor.

```mermaid
flowchart TD
    A[Citizen online application] --> D[Submitted]
    B[Officer-assisted entry] --> D
    D --> E[Verification]
    E -->|Clarification requested| A
    E -->|Recommended| F[Multi-level approval]
    F -->|Rejected| Z[Application closed]
    F -->|Approved| G[Booking-eligible]

    G --> H[Successful booking payment — Module 08]
    H --> I{Concurrent applicants on same unit?}
    I -->|Yes| J[Authoritative availability check → exactly one wins]
    I -->|No| K[Booking confirmed]
    J --> K
    K --> L[Unit marked Booked — Module 04]
    L --> M[Confirmation receipt generated & released to citizen]
```

**Reading guide:** Node I is F07-005's exclusivity control — the whole point of "first-come" booking is that this decision is made once, atomically, against live unit availability, not against a queue position, so two officers or two citizens can never both confirm the same unit.
