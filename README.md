# MegaYapı - Metadata-Driven Dynamic Application Engine

A fully configurable, metadata-driven application engine that adapts to any industry without touching frontend code. Manage everything through database configuration and centralized Python functions.

## Features

### Backend (Django + Python)
- **Multi-Database Management**: Separate database for each company or connect to external databases (PostgreSQL, MySQL, MSSQL)
- **Metadata Engine**: JSON schema-based API that defines how the frontend should render
- **Dynamic Python Functions** (`ozelbutonolustur.py`): Custom business logic triggered by UI buttons
- **Comprehensive Error Logging**: All errors logged with full traceback, user-friendly messages for end users
- **Database Router**: Intelligent routing to correct database based on request context

### Frontend (React + TypeScript)
- **DynamicTable Component**: Metadata-driven table with:
  - Column-based filtering (hover to filter)
  - Sorting
  - Conditional row actions
  - Global actions (PDF/Excel export, view settings)
  - Session-based column visibility
- **State-Machine UI**: Buttons shown/hidden based on row data (e.g., `status==active`)
- **DynamicDialog**: Auto-configuring modal (table view, form view, or plain text)
- **Animated Layout**: Framer Motion-powered sidebar and transitions

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    React Frontend (Vite)                     │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────┐       │
│  │ DynamicTable│  │ DynamicDialog│  │    Layout    │       │
│  └─────────────┘  └──────────────┘  └──────────────┘       │
└────────────────────────┬────────────────────────────────────┘
                         │
                         │ HTTP/REST API
                         │
┌────────────────────────┴────────────────────────────────────┐
│                    Django Backend                            │
│  ┌─────────────┐  ┌─────────────┐  ┌──────────────────┐    │
│  │  Metadata   │  │   Action    │  │   Database       │    │
│  │   Engine    │  │ Dispatcher  │  │   Manager        │    │
│  └─────────────┘  └─────────────┘  └──────────────────┘    │
│                                                              │
│  ozelbutonolustur.py (Custom Business Logic)                │
└────────────┬─────────────────────┬───────────────────────────┘
             │                     │
     ┌───────┴──────┐      ┌──────┴──────┐
     │ Master DB    │      │ Company DBs │
     │ (PostgreSQL) │      │ (Multi-DB)  │
     └──────────────┘      └─────────────┘
```

## Quick Start

### Prerequisites
- Python 3.10+
- Node.js 18+
- PostgreSQL 14+ (or MySQL/MSSQL)

### Backend Setup

1. **Create Virtual Environment**
   ```bash
   cd backend
   python -m venv venv
   source venv/bin/activate  # Windows: venv\Scripts\activate
   ```

2. **Install Dependencies**
   ```bash
   pip install -r requirements.txt
   ```

3. **Configure Environment**
   ```bash
   cp .env.example .env
   # Edit .env with your database credentials
   ```

4. **Run Migrations**
   ```bash
   python manage.py makemigrations
   python manage.py migrate
   ```

5. **Create Superuser**
   ```bash
   python manage.py createsuperuser
   ```

6. **Start Development Server**
   ```bash
   python manage.py runserver
   ```

   Backend will be available at: http://localhost:8000
   Admin panel: http://localhost:8000/admin

### Frontend Setup

1. **Install Dependencies**
   ```bash
   cd frontend
   npm install
   ```

2. **Start Development Server**
   ```bash
   npm run dev
   ```

   Frontend will be available at: http://localhost:5173

## Configuration

### 1. Add a Company Database

Navigate to Django Admin → Database Manager → Company Databases:

```python
Company Name: ACME Corp
Company Code: acme_corp
DB Engine: PostgreSQL
DB Name: acme_database
DB Host: localhost
DB Port: 5432
DB User: acme_user
DB Password: acme_password
Is Active: ✓
```

### 2. Define Table Metadata

Navigate to Django Admin → Metadata Engine → Table Metadata:

```python
Table Name: invoices
Display Name: Faturalar
Database Alias: acme_corp  # Company code
Default Page Size: 25
Allow Export PDF: ✓
Allow Export Excel: ✓
Form Mode: dialog
```

### 3. Add Column Metadata

For each column in your table:

```python
Column Name: invoice_no
Display Name: Fatura No
Data Type: string
Input Type: text
Is Visible in Table: ✓
Is Visible in Form: ✓
Is Sortable: ✓
Is Filterable: ✓
Is Required: ✓
Order: 1
```

### 4. Add Button Metadata

Define actions for rows:

```python
Button Name: approve
Display Text: Onayla
Button Type: row
Button Style: success
Function Name: kayit_onayla  # Must exist in ozelbutonolustur.py
Show Condition: status==pending
Requires Confirmation: ✓
Confirmation Message: Bu kaydı onaylamak istediğinizden emin misiniz?
Order: 1
```

### 5. Create Custom Functions

Edit `backend/ozelbutonolustur.py`:

```python
def kayit_onayla(row_id, request_data, db_alias='default'):
    """
    Approve a record
    """
    try:
        with connections[db_alias].cursor() as cursor:
            cursor.execute(
                "UPDATE invoices SET status = 'approved' WHERE id = %s",
                [row_id]
            )

        return {
            'status': 'success',
            'message': 'Kayıt başarıyla onaylandı',
            'data': {'row_id': row_id}
        }
    except Exception as e:
        return {
            'status': 'error',
            'message': f'Hata: {str(e)}'
        }
```

## API Endpoints

### Metadata API
- `GET /api/metadata/tables/` - List all tables
- `GET /api/metadata/tables/{table_name}/schema/` - Get table schema
- `GET /api/metadata/tables/{table_name}/data/` - Get table data
- `GET /api/metadata/tables/{table_name}/row/?id={id}` - Get single row

### Action Dispatcher API
- `POST /api/actions/dispatch/` - Dispatch action to function
- `GET /api/actions/functions/` - List available functions

### Database Management API
- `GET /api/database/companies/` - List company databases
- `POST /api/database/companies/{code}/test_connection/` - Test connection
- `POST /api/database/companies/reload_databases/` - Reload all databases

### Error Logging API
- `GET /api/errors/logs/` - List error logs (admin only)
- `GET /api/errors/logs/stats/` - Error statistics
- `POST /api/errors/logs/{id}/resolve/` - Mark error as resolved

## Project Structure

```
MegaYapı/
├── backend/
│   ├── core/                      # Django project settings
│   │   ├── settings.py
│   │   ├── urls.py
│   │   └── ...
│   ├── apps/
│   │   ├── metadata/              # Metadata Engine
│   │   │   ├── models.py          # Table/Column/Button metadata
│   │   │   ├── views.py           # API endpoints
│   │   │   └── ...
│   │   ├── database_manager/      # Multi-DB management
│   │   │   ├── models.py          # CompanyDatabase model
│   │   │   ├── router.py          # DynamicDatabaseRouter
│   │   │   └── ...
│   │   ├── action_dispatcher/     # Action execution
│   │   │   ├── views.py           # dispatch_action endpoint
│   │   │   └── ...
│   │   └── error_logging/         # Error tracking
│   │       ├── models.py          # ErrorLog model
│   │       ├── handlers.py        # Custom exception handler
│   │       └── middleware.py      # Error logging middleware
│   ├── ozelbutonolustur.py        # Custom business functions
│   ├── manage.py
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── DynamicTable.tsx   # Metadata-driven table
│   │   │   ├── DynamicDialog.tsx  # Self-configuring modal
│   │   │   └── Layout.tsx         # Animated layout
│   │   ├── services/
│   │   │   └── api.ts             # API client
│   │   ├── types/
│   │   │   └── index.ts           # TypeScript types
│   │   ├── utils/
│   │   │   ├── cn.ts              # Class name utility
│   │   │   └── evaluateCondition.ts
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── index.css
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
│
├── pdfs/                          # PDF storage
└── README.md
```

## Key Concepts

### 1. Metadata-Driven UI
The frontend never hardcodes table structures. Everything is driven by metadata from the backend.

### 2. Dynamic Function Dispatch
Functions in `ozelbutonolustur.py` are called dynamically using `getattr()`. Add new functions without changing framework code.

### 3. Multi-Database Routing
`DynamicDatabaseRouter` routes queries to the correct database based on `set_db_for_request()`.

### 4. Conditional Button Visibility
Buttons can be shown/hidden based on row data:
```python
show_condition: "status==pending"
show_condition: "amount>1000"
show_condition: "is_approved==true"
```

### 5. Session-Based View Settings
Column visibility is stored in `sessionStorage` per table, not in database.

## Advanced Features

### Custom Input Types
Support for various input types in forms:
- Text, Textarea, Number, Email, Password
- Date, DateTime
- Select, MultiSelect
- Checkbox, Radio
- File Upload, Color Picker
- Rich Text Editor

### Data Type Formatting
Automatic formatting based on data type:
- Dates: `dd.MM.yyyy`
- Numbers: Locale-aware formatting
- Booleans: Evet/Hayır

### Error Handling
Two-tier error messaging:
- **Admin users**: Full error details + traceback
- **Regular users**: Generic user-friendly message
- All errors logged to `ErrorLog` table

### PDF/Excel Export
(To be implemented)
```python
GET /api/metadata/tables/{table_name}/export/pdf/
GET /api/metadata/tables/{table_name}/export/excel/
```

## Technology Stack

### Backend
- Django 5.0
- Django REST Framework
- PostgreSQL / MySQL / MSSQL
- Python 3.10+

### Frontend
- React 18
- TypeScript
- Vite
- TanStack Table (React Table v8)
- TanStack Query (React Query)
- Radix UI
- Tailwind CSS
- Framer Motion

## Development

### Adding a New Function

1. Add function to `ozelbutonolustur.py`:
```python
def my_custom_function(row_id, request_data, db_alias='default'):
    # Your logic here
    return {
        'status': 'success',
        'message': 'Done!',
        'data': {}
    }
```

2. Create button in admin with `function_name = my_custom_function`

3. That's it! The function will be called when the button is clicked.

### Adding a New Table

1. Create/migrate the table in your company database
2. Add Table Metadata in admin
3. Add Column Metadata for each column
4. Add Button Metadata for actions
5. The table will automatically appear in frontend

## Security Considerations

- All database passwords should be encrypted in production
- Use environment variables for sensitive data
- Enable CSRF protection
- Use HTTPS in production
- Implement proper authentication/authorization
- Sanitize user inputs

## Performance Tips

- Use database indexes on filtered columns
- Enable query caching
- Implement pagination (already built-in)
- Use connection pooling for multi-database setups
- Optimize large table queries

## Troubleshooting

### Database Connection Issues
```bash
# Test database connection
curl -X POST http://localhost:8000/api/database/companies/acme_corp/test_connection/
```

### Reload Databases
```bash
curl -X POST http://localhost:8000/api/database/companies/reload_databases/
```

### View Available Functions
```bash
curl http://localhost:8000/api/actions/functions/
```

### Check Error Logs
Navigate to: http://localhost:8000/admin → Error Logging → Error Logs

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is proprietary and confidential.

## Support

For issues and questions, please contact the development team.

---

**MegaYapı** - Built with Django + React + TypeScript
