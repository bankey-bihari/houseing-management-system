# Flow: 09 — Allotment, Sale Deed, Registration & Possession

**Features referenced:** F09-001 (Allotment Letter Generation), F09-002 (Draft Sale Deed — Generate/Revise/Approve), F09-003 (Offline Registration & Deed Upload), F09-004 (Possession Letter & Handover)

**Actors:** Housing/Estate Officer (allotment), Registration Officer (sale deed & registration), Possession Officer (possession), Accounts Officer (view), Approver (each stage), Auditor, Citizen (download own docs).

```mermaid
flowchart TD
    A[Booking fully paid — Module 08] --> B[Allotment letter generated]
    B --> C[Issued & released to citizen]
    C --> D[Draft sale deed generated]
    D --> E[Review / revise]
    E --> F[Approval]
    F -->|Approved| G[Draft released]
    F -->|Revise| E
    G --> H[Offline registration: particulars entered, deed uploaded]
    H --> I[Validation complete]
    I --> J[Registration completed]
    J --> K[Possession readiness review]
    K --> L[Possession letter issued]
    L --> M[Handover acknowledged]
    M --> N[Possession issued]

    C -.-> Z1((Citizen download))
    G -.-> Z1
    J -.-> Z1
    N -.-> Z1
```

**Reading guide:** This is the only module where three different internal Posts (Housing/Estate, Registration, Possession Officers) each own one distinct stage of the same end-to-end chain — the "each stage" approval note in the roles matrix means the Approver toggle applies separately at B→C, F, and K→L, not once for the whole module.
