# Flow: 01 — User & Role Management

**Features referenced:** F01-001 (Person–Post Mapping), F01-002 (Roles & Permission Sets), F01-003 (Post Master & Manager Mapping), F01-004 (Authentication & Session), F01-005 (Citizen Credential Linkage), F01-006 (Login History & Audit), F01-007 (Segregation of Duties)

**Actors:** Super Administrator, Auditor.

```mermaid
flowchart TD
    A[Create Person] --> B[Assign Person to Post]
    B --> C[Post carries one Role]
    C --> D{Maker-checker configured?}
    D -->|Yes| E[Second approver confirms]
    D -->|No| F[Direct save, audited]
    E --> F

    F --> G[Person signs in]
    G --> H[Resolve active Post]
    H --> I[Load Role permissions]
    I --> J[Session established]
    J --> K[Every access & action audited]

    K --> L{Segregation-of-duties conflict?}
    L -->|Yes| M[Block, or record approved exception]
    L -->|No| N[Action proceeds]

    G -.citizen sign-in.-> O[Module 06 verification]
    O --> P[Citizen credential linkage created/updated]
```

**Reading guide:** This is the module every other flow in this index quietly depends on — "Resolve active Post → Load Role permissions" (H→I) is the step that determines which badge (F/C/A/V) a user sees on every other screen. The segregation-of-duties check (L) is what stops one Post from both creating and approving the same record where that's disallowed.
