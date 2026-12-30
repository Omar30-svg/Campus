# FixIt Campus — Demo Script (6–8 minutes)

1. **Intro & Security (1 min)**
   - Show Swagger `/api/docs` and explain `JwtAuthGuard` + `RolesGuard` + `HttpOnly` refresh cookie rotation.
   - Sign in as `user1@fixit.campus` (`Password123!`).

2. **Reporting & Explainable Priority (1.5 min)**
   - Open **Nouveau signalement**, choose **Bâtiment Sciences A → Amphi A1 → Projecteur Epson**.
   - Show the **« Moi aussi »** duplicate banner detecting `FIX-YYYY-0001`.
   - Create a fresh ticket and show the **« Pourquoi CRITIQUE ? »** score breakdown panel.

3. **Manager Assignment (1.5 min)**
   - Sign in as `manager1@fixit.campus`.
   - Open the `OPEN` ticket (`FIX-YYYY-0003`), use **Suggestion de technicien**, assign it.
   - Show **Tableau Kanban** and **Vue Campus**.

4. **Technician Workflow (1.5 min)**
   - Sign in as `tech.elec@fixit.campus`.
   - Start ticket (`ASSIGNED → IN_PROGRESS`).
   - Show that resolving without an intervention is blocked (`409 Conflict`), then add an intervention and resolve.

5. **SLA, Analytics & Admin QR (1.5 min)**
   - Show **Statistiques & SLA** charts and click **Exporter CSV**.
   - Sign in as `admin@fixit.campus`, open **Équipements**, and display a printable **QR code**.
   - Trigger `POST /api/scheduler/demo-overdue/:ticketId` in Swagger and show the overdue alert notification.
