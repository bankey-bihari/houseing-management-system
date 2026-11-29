# Flow: 12 — Notification Service (SMS/Email/Portal Engine)

**Features referenced:** F12-001 (In-App & Portal Notification Framework), F12-002 (SMS Dispatch), F12-003 (Email Dispatch), F12-004 (OTP Notification Flow), F12-005 (Process/Event Alert Orchestration), F12-006 (Delivery Logging)

**Actors:** System (automated), Super Administrator (templates/config), Auditor, Citizen & BDA officers (own notifications).

```mermaid
flowchart TD
    A[BHMS event occurs in any module] --> B[Orchestration resolves recipient & channel]
    B --> C[In-app portal notification]
    B --> D[SMS dispatch]
    B --> E[Email dispatch]

    C --> F[Read / Archived]
    D --> G{Delivered?}
    E --> G
    G -->|Yes| H[Delivery logged]
    G -->|No| I[Failure logged, visible for retry]

    A -.OTP purpose.-> J[OTP dispatched — SMS/Email]
    J --> K[OTP verified or expired — feeds Module 01 / 06]
```

**Reading guide:** This module never initiates anything itself — node A ("event occurs in any module") is the entry point every other module's diagram implicitly calls into whenever it says "citizen notified" or "confirmation released." It is the one cross-cutting dependency shared by all 15 modules.
