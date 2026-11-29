# Flow: 14 — Analytics Dashboards & Reports

**Features referenced:** F14-001 (Analytics Shell & Role-Based Views), F14-002 (Management Dashboard), F14-003 (Engineering Dashboard), F14-004 (Accounts Dashboard), F14-005 (Citizen Dashboard), F14-006 (Standard Operational Reports), F14-007 (Financial/Refund/Cancellation Reports), F14-008 (PDF/Excel Export Framework)

**Actors:** Super Administrator (config), Engineering/Accounts Officers (own dashboard), Approver (Management dashboard), Registration/Possession Officers, Auditor, Citizen (own data only).

```mermaid
flowchart TD
    A[Open role-based dashboard] --> B[Apply filters — project, date, status]
    B --> C[Review KPI cards, trends, distributions]
    C --> D[Drill through to authorised source register]

    A --> E[Select standard or financial report]
    E --> F[Filter]
    F --> G[Retrieve & reconcile against source records]
    G --> H[Export PDF / Excel]
    H --> I[Export event audited]
```

**Reading guide:** Which dashboard renders at node A is entirely identity-driven — Management (Super Admin/Approver), Engineering, Accounts, or Citizen — per the Dashboard Ownership table in `docs/01-ROLES-AND-POSTS-MATRIX.md` §5. Every KPI here reads from the same source registers the other 14 modules' flows produce; this module never originates data, only reconciles and presents it.
