# Flow: End-to-End Citizen Journey (Flagship)

**Spans:** Modules 03, 04, 05, 06, 07, 08, 09, 10, 11 — the full path from "citizen discovers a project" to "citizen holds possession," with the two side-branches (cancellation, NOC) that peel off it.

**Actors:** Citizen, Housing/Estate Officer, Accounts Officer, Registration Officer, Possession Officer, Approver.

```mermaid
flowchart TD
    A[Citizen registers — Module 06] --> B[Browse published projects & units — Module 03 / 04]
    B --> C[Active housing notification — Module 05]
    C --> D[Submit application, online or officer-assisted — Module 07]
    D --> E[Application verified & approved — Module 07]
    E --> F[Booking payment — Module 08]
    F --> G[Booking confirmed, unit marked Booked — Module 07]
    G --> H[Balance payments against dues ledger — Module 08]
    H --> I[Fully paid]
    I --> J[Allotment letter issued — Module 09]
    J --> K[Draft sale deed generated, reviewed, approved — Module 09]
    K --> L[Offline registration recorded, deed uploaded — Module 09]
    L --> M[Possession letter issued & handover acknowledged — Module 09]
    M --> N[Citizen downloads every document along the way — Module 06]

    D -.optional.-> O[Bank Loan / NOC request — Module 11]
    O -.-> H

    E -.optional.-> P[Voluntary cancellation or auto-cancellation for non-payment — Module 10]
    G -.-> P
    H -.-> P
    P --> Q[Refund processed, unit released back to Available — Module 10]
    Q -.-> B
```

**Reading guide:**
- The solid path down the middle is the "everything goes right" journey — one application, one booking, one deed, one possession.
- The two dashed side-branches are not failures, they're **modeled alternate paths**: an NOC request (Module 11) can be raised any time after application to support a bank loan, and a cancellation (Module 10) can enter at any point after approval — either voluntarily by the citizen or automatically for non-payment — which releases the unit back into inventory (looping back to the top).
- Every node in this diagram is a citizen-visible milestone; the module-level diagrams below show the officer/approval steps that sit behind each one.

**See also:** [`01-user-role-management.md`](01-user-role-management.md) for how each officer role above resolves permissions before acting on this journey, and [`docs/01-ROLES-AND-POSTS-MATRIX.md`](../01-ROLES-AND-POSTS-MATRIX.md) for who can do what at each step.
