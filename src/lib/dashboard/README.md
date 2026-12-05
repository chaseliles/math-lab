# Dashboard panel system

Reusable panels for instructor and student dashboards. Users turn panels on/off, reorder them, and choose main/side/full span via **Configure dashboard**. Layouts persist in `User.prefsJson`.

## Add a new panel

1. **Register** in `registry.ts` (`PANEL_CATALOG`):
   - Stable `id` (never rename without migrating prefs)
   - `title`, `description`
   - `surfaces` (e.g. `instructor_class`, `student_progress`)
   - `defaultEnabled`, `defaultOrder`, `defaultSpan`
   - `data`: `class` | `student` | `none`

2. **Implement** UI under `components/dashboard/panels/`.

3. **Map** `id → <Component />` in:
   - `ConfigurableClassBoard.tsx` and/or
   - `ConfigurableStudentDashboard.tsx`

4. Optionally add a new **surface** (home dashboards, etc.) and call `getUserDashboardLayout(userId, surface)` on that page.

## Surfaces today

| Surface | Page |
|---------|------|
| `instructor_class` | `/instructor/students` |
| `student_progress` | `/app` (student home), instructor student detail |

## Layout storage

```json
{
  "dashboards": {
    "instructor_class": {
      "version": 1,
      "panels": [
        { "id": "class_ranking", "enabled": true, "order": 10, "span": "side" }
      ]
    }
  }
}
```

API: `GET/PUT /api/users/me/dashboard?surface=…`
