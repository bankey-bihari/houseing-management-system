# Flow: 08 — Online Payment Management

**Features referenced:** F08-001 (Dues, Ledger & Heads), F08-002 (Checkout & Status), F08-003 (Receipts & History), F08-004 (Due Reminders), F08-005 (Accounts Reconciliation)

**Actors:** Citizen (own payments), Accounts Officer (full), Housing/Estate Officer (view), Approver, Auditor.

```mermaid
flowchart TD
    A[Booking confirmed — Module 07] --> B[Dues / ledger heads established]
    B --> C[Citizen selects a due]
    C --> D[Checkout initiated via payment gateway — Module 13]
    D --> E{Outcome}
    E -->|Success| F[Ledger updated, receipt issued]
    E -->|Failed / Expired| C

    F --> G{Balance remaining?}
    G -->|Yes| H[Reminder window reached]
    H --> I[Reminder delivered / failed / suppressed — Module 12]
    I --> C
    G -->|No| J[Fully paid — unlocks Module 09]

    F --> K[Accounts reconciliation view]
    K --> L{Matched against gateway record?}
    L -->|Yes| M[Resolved]
    L -->|No| N[Exception investigated]
```

**Reading guide:** "Fully paid" (J) is the single node every downstream financial gate depends on — it's what F09-002 checks before generating a draft sale deed, and what F10-003 checks the *absence* of before triggering auto-cancellation.
