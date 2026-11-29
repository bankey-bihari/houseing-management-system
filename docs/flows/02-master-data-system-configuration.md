# Flow: 02 — Master Data & System Configuration

**Features referenced:** F02-001 (Housing Structure Masters), F02-002 (Charges & Document Type Masters), F02-003 (Notification Templates & System Parameters), F02-004 (Approval Workflow Configuration), F02-005 (Activate/Deactivate/Export)

**Actors:** Super Administrator, Engineering Officer (create), Housing/Estate/Accounts/Registration/Possession Officers (view), Auditor.

```mermaid
flowchart TD
    A[Maintain master, template, or workflow draft] --> B{Approval configured for this master?}
    B -->|Yes| C[Validate & approve]
    B -->|No| D[Direct save, audited]
    C --> E[Activate]
    D --> E
    E --> F[Downstream modules consume the value]
    F --> G[Search / review usage impact]
    G --> H[Activate, deactivate, or export]
    H -.-> F
```

**Reading guide:** This module has no citizen-facing output of its own — every other module's dropdowns, charge heads, document types, and approval-level configuration are "downstream" of this one flow (F). The approval-workflow config (F02-004) is what defines the "configured approval" step that recurs across nearly every other module's diagram.
