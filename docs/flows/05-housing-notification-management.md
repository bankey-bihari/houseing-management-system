# Flow: 05 — Housing Notification Management

**Features referenced:** F05-001 (Create & Publish), F05-002 (Extend/Modify/Withdraw), F05-003 (Citizen Active-Notification Visibility)

**Actors:** Super Administrator, Housing/Estate Officer (create/full), Engineering Officer (view), Approver, Auditor, Citizen (active only).

```mermaid
flowchart TD
    A[Draft notification] --> B[Submit]
    B --> C[Configured approval]
    C -->|Rejected| A
    C -->|Approved| D[Publish]
    D --> E[Active within booking window]
    E --> F[Citizen portal evaluates eligibility]
    F -->|Eligible| G[Shown to citizen]
    F -->|Not eligible / window closed| H[Suppressed]

    E --> I{Extend, modify, or withdraw?}
    I -->|Yes| J[Review / approval]
    J --> E
```

**Reading guide:** A notification is the trigger that opens Module 07's application window for a project — "Active within booking window" (E) is what a citizen sees as "you can apply now," and it's the same node F03/F04's publish gates feed into upstream.
