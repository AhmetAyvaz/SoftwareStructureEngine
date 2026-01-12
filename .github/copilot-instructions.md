# Copilot Instructions for MegaYapı

## Architecture: Metadata-Driven Dynamic Application Engine

The frontend **never hardcodes UI structures**. Everything renders dynamically from Django admin metadata.

```
React Frontend (Vite + TypeScript + TanStack Query)
        │ REST API (/api/...)
Django Backend (DRF)
├── apps/metadata/ - UI schema (TableMetadata, ColumnMetadata, ButtonMetadata)
├── apps/action_dispatcher/ - routes button clicks → ozelbutonolustur.py functions
├── apps/database_manager/ - multi-tenant DB routing (thread-local)
├── ozelbutonolustur.py - ALL button business logic (~2500 lines)
└── kolonentegrasyonlari.py - Column data source integrations (IoT, API)
```

## Critical Conventions

### 1. Button Functions: `ozelbutonolustur.py` ONLY

**Never create new view files for button actions.** All go in `backend/ozelbutonolustur.py`:

```python
def my_function(row_id, request_data, db_alias='default'):
    """
    row_id: int - target row ID (or list for bulk actions)
    request_data: dict with 'user', 'params', 'table_name', 'button_name', 'button'
    db_alias: str - database alias from multi-tenant router
    """
    with connections[db_alias].cursor() as cursor:
        cursor.execute("UPDATE my_table SET status=%s WHERE id=%s", ['done', row_id])
    return {'status': 'success', 'message': 'İşlem tamamlandı', 'data': {'row_id': row_id}}
```

Register by adding `ButtonMetadata` in admin with `function_name` matching exactly.

### 2. Column Integrations: `kolonentegrasyonlari.py`

For auto-populating columns (IoT sensors, external APIs), add functions here with `integration_mapping`:

```python
def get_sensor_data(row_id, request_data, db_alias='default'):
    return {
        'status': 'success',
        'integration_mapping': {
            'sicaklik_external_readonly': 25.5,  # Maps to column by integration_id
            'nem_external_readonly': 60.2,
        }
    }
```

### 3. Multi-Database Routing (Thread-Local)

```python
from apps.database_manager.router import set_db_for_request
set_db_for_request('company_code')  # Sets thread-local context
# Now all raw SQL uses company_code database
```

Master apps (`metadata`, `database_manager`, `auth`) always use `default` DB.

### 4. Frontend: Component Patterns

| Component | Purpose |
|-----------|---------|
| `DynamicTable.tsx` | Metadata-driven table (filtering, sorting, pagination, conditional buttons) |
| `DynamicDialog.tsx` | Auto-configuring modal from `DialogMetadata` |
| `GenelButtonDialog.tsx` | Dialog for "genel" (global) buttons |
| `evaluateCondition.ts` | Parses `show_condition` and `visibility_rules` |

**API Client**: Always use `@/services/api.ts`, never raw axios:
```typescript
import apiClient from '@/services/api';
const data = await apiClient.getTableData('invoices', { page: 1 });
```

### 5. Button Visibility: Two Systems

**Legacy** (`show_condition` string):
```python
show_condition = "status==pending"  # Simple field==value
```

**New** (`visibility_rules` JSON array):
```python
visibility_rules = [
    {"field": "status", "operator": "==", "value": "pending"},
    {"field": "amount", "operator": ">", "value": "1000", "logicOperator": "AND"}
]
```

### 6. Data Source Types

| `data_source` | Behavior | Admin Setup |
|---------------|----------|-------------|
| `manual` | User input | Default |
| `auto_func` | Python fills on trigger | Set `source_function` |
| `external_readonly` | IoT/API data | `kolonentegrasyonlari.py` function |
| `dynamic_select` | API-backed dropdown | Set `options_source` URL |

## Development Workflow

```bash
# Backend (SQLite locally, PostgreSQL in Docker)
cd backend && python -m venv venv && source venv/bin/activate
pip install -r requirements.txt && python manage.py migrate
python manage.py runserver  # :8000

# Frontend
cd frontend && npm install && npm run dev  # :5173

# Docker (full stack with PostgreSQL)
docker compose up --build  # Backend :8000, Frontend :3000, Adminer :8080

# Tests
cd backend && pytest  # Markers: @pytest.mark.unit, @pytest.mark.integration
```

## Key Files

| File | Purpose |
|------|---------|
| `backend/ozelbutonolustur.py` | ALL button action functions |
| `backend/kolonentegrasyonlari.py` | Column data source integrations |
| `backend/apps/metadata/models.py` | TableMetadata, ColumnMetadata, ButtonMetadata (~4100 lines) |
| `backend/apps/action_dispatcher/views.py` | `dispatch_action` routes buttons → functions |
| `frontend/src/components/DynamicTable.tsx` | Core table component (~1100 lines) |
| `frontend/src/types/index.ts` | TypeScript type definitions |
| `backend/core/settings.py` | Auto-switches SQLite ↔ PostgreSQL via `DB_HOST` env |

## Debugging

- **Errors auto-log**: `ErrorLoggingMiddleware` → check `ErrorLog` in admin
- **Action logs**: `ActionLog` model tracks all button dispatches
- **Button not appearing?** Check `show_condition` syntax or `visibility_rules` JSON
- **API 500s**: `/api/errors/logs/` (admin only)

## Language

User-facing strings and some function names are **Turkish**. Variable names and docs are English.
