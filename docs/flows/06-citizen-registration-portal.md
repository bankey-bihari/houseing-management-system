# Flow: 06 — Citizen Registration Portal

**Features referenced:** F06-001 (OTP Registration), F06-002 (Profile, Login & Password), F06-003 (Published Inventory Search & Compare), F06-004 (Portal Shell & Ownership Isolation), F06-005 (Downloads & Status Tracking)

**Actors:** Citizen; Housing/Estate Officer (offline registration support); Auditor.

```mermaid
flowchart TD
    A[Citizen starts registration] --> B[OTP requested]
    B --> C{OTP verified?}
    C -->|Failed / Expired| B
    C -->|Success| D[Registration complete]
    D --> E[Sign in]
    E --> F[Personal portal landing]

    F --> G[Manage profile / password]
    F --> H[Search & compare published inventory]
    F --> I[My Housing: own applications, payments, documents]
    I --> J[Ownership check on every record]
    J -->|Owned| K[View / download]
    J -->|Not owned| L[Access denied, audited]

    H --> M[Select apply path] -.-> N[Module 07 application]
```

**Reading guide:** This is the Citizen Portal's own shell, distinct from every other module's officer-side flow — node J (ownership check) is the enforcement point behind F06-004 that this entire index's "V *(published only)* / F *(self)*" annotations in the roles matrix actually mean in practice: a citizen can search any published unit (H) but can only ever open records tied to their own citizen ID (I→J).
