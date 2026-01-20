# PostgreSQL Veritabanı Yönetimi

Bu klasör PostgreSQL veritabanı ile ilgili tüm dosyaları içerir.

## 📁 Klasör Yapısı

```
db/
├── README.md                    # Bu dosya
├── POSTGRESQL_MIGRATION.md      # PostgreSQL geçiş dokümantasyonu
├── migration_log.txt            # Migration log kayıtları
├── migrations/                  # SQLite → PostgreSQL migration scriptleri
│   ├── migrate_all_data.py
│   ├── migrate_final.py
│   ├── migrate_metadata.py
│   ├── migrate_sqlite_data.py
│   ├── migrate_sqlite_raw.py
│   ├── migrate_sqlite_to_postgres.py
│   ├── migrate_to_postgresql.sh
│   └── migrate_ultimate.py
└── backups/                     # Veritabanı yedekleri
    ├── metadata_backup.json
    ├── sqlite_data_backup.json
    ├── sqlite_full_backup.json
    └── sqlite_metadata_raw.json
```

## 🐘 PostgreSQL Bağlantı Bilgileri

| Ayar | Değer |
|------|-------|
| **Host** | `localhost` (local) / `db` (Docker) |
| **Port** | `5432` |
| **Database** | `megayapi_master` |
| **User** | `postgres` |
| **Password** | `postgres` |

## 🔧 Kullanım

### Docker ile Çalıştırma
```bash
docker compose up -d db
```

### Adminer (DB Yönetim UI)
```bash
docker compose up -d adminer
# http://localhost:8080 adresinden erişin
```

### PostgreSQL CLI
```bash
psql -h localhost -U postgres -d megayapi_master
```

## 📋 Migration Scriptleri

Bu scriptler SQLite'dan PostgreSQL'e geçiş için kullanıldı ve artık arşiv amaçlıdır:

- `migrate_to_postgresql.sh` - Ana migration shell scripti
- `migrate_all_data.py` - Tüm veriyi taşıma
- `migrate_metadata.py` - Metadata tablolarını taşıma
- `migrate_sqlite_to_postgres.py` - Detaylı migration

## 💾 Yedekler

`backups/` klasöründe eski SQLite veritabanından alınan yedekler bulunur.
Bu yedekler referans amaçlıdır ve gerektiğinde veri kurtarma için kullanılabilir.

---

**Not:** SQLite artık kullanılmıyor. Uygulama tamamen PostgreSQL üzerinde çalışıyor.
