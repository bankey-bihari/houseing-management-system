# Flow: 13 — API Integration Hub

**Features referenced:** F13-001 (Payment Gateway Connector), F13-002 (Integration Auth, Callback & Reconciliation), F13-003 (DigiLocker Connector — optional), F13-004 (Aadhaar eKYC Connector — optional)

**Actors:** Super Administrator, Auditor. (No direct end-user actors — this module mediates other modules' external calls.)

```mermaid
flowchart TD
    A[Payment initiated — Module 08] --> B[Citizen pays via gateway]
    B --> C[Verified callback / status inquiry]
    C --> D[Outcome handed back to Module 08]
    D --> E[Reconciliation review]
    E --> F{Mismatch?}
    F -->|Yes| G[Retry / close exception]
    F -->|No| H[Closed clean]

    I[DigiLocker / Aadhaar consent — optional] --> J[Authorize]
    J --> K[Retrieve / verify]
    K -->|Success| L[Validated & linked to citizen record]
    K -->|Failure| M[Manual fallback for officer]
```

**Reading guide:** This module has no screens of its own in the roles matrix (its column is all `F`/`—`, no `V`/`C`/`A`) — it's infrastructure that Module 08's checkout and Module 06's optional KYC steps call through, invisible to end users when it works.
