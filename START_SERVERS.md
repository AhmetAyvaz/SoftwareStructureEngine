# 🚀 SERVİSLERİ BAŞLATMA REHBERİ

## ⚡ HIZLI BAŞLATMA - 3 Terminal Açın

### Terminal 1: BACKEND (Django)
```bash
cd /home/ahmetayvaz/Documents/SoftwareStructureEngine/backend

# Virtual environment aktif et
source venv/bin/activate

# Migration'ları çalıştır (İLK KEZ!)
python manage.py migrate authentication

# Sunucuyu başlat
python manage.py runserver 0.0.0.0:8000
```

**Çıktı göreceksiniz:**
```
✅ Super Admin created: username='superadmin', password='superadmin.123'
Django version 5.0, using settings 'core.settings'
Starting development server at http://0.0.0.0:8000/
```

---

### Terminal 2: FRONTEND (React + Vite)
```bash
cd /home/ahmetayvaz/Documents/SoftwareStructureEngine/frontend

# NPM dependencies kur (eğer yoksa)
npm install

# Development server başlat
npm run dev
```

**Çıktı göreceksiniz:**
```
VITE v5.x.x  ready in xxx ms

➜  Local:   http://localhost:5173/
➜  Network: http://xxx.xxx.xxx.xxx:5173/
```

---

### Terminal 3: CELERYWorker (Opsiyonel - Triggers için)
```bash
cd /home/ahmetayvaz/Documents/SoftwareStructureEngine/backend
source venv/bin/activate

celery -A core worker -l info
```

---

## 🌐 TARAYICIDA AÇ

**Frontend:** http://localhost:5173

**Backend Admin:** http://localhost:8000/admin

---

## 🔐 GİRİŞ BİLGİLERİ

### Süper Admin (Otomatik Oluşturuldu)
- **Username:** superadmin
- **Password:** superadmin.123

⚠️ **ÖNEMLİ:** İlk girişten sonra şifreyi değiştirin!

---

## ✅ TEST SENARYOSU

1. **Giriş Yap:** http://localhost:5173/login
   - Username: `superadmin`
   - Password: `superadmin.123`

2. **Kullanıcı Yönetimi Sayfasına Git**
   - Sol menüden "Kullanıcı Yönetimi" tıkla

3. **ROL OLUŞTUR**
   - "Roller" sekmesine geç
   - "Yeni Rol" butonuna tıkla
   - Rol Adı: **Muhasebe**
   - Sistem Yetkileri: ✓ Rapor Yönetimi, ✓ Veri Dışa Aktarma
   - Sayfa Yetkileri: ✓ Raporlar
   - Tablo Yetkileri: (Varsa) ✓ Faturalar (Görüntüle, Ekle, Güncelle)
   - Kaydet

4. **KULLANICI OLUŞTUR**
   - "Kullanıcılar" sekmesine geç
   - "Yeni Kullanıcı" butonuna tıkla
   - Username: **ahmet**
   - Password: **test123**
   - Roller: **Muhasebe** seçin
   - Kaydet

5. **TEST: Yeni Kullanıcıyla Giriş**
   - Çıkış yap
   - ahmet / test123 ile giriş yap
   - ➡️ Sadece Raporlar sayfası görünecek!

---

## 🐛 SORUN GİDERME

### Port Zaten Kullanılıyor?
```bash
# 8000 portunu kullanan process'i bul
lsof -ti:8000 | xargs kill -9

# 5173 portunu kullanan process'i bul
lsof -ti:5173 | xargs kill -9
```

### Migration Hatası?
```bash
# Tüm migration'ları sıfırla (DİKKAT: Veri kaybı!)
cd backend
source venv/bin/activate
python manage.py migrate authentication zero
python manage.py migrate authentication
```

### Module Import Hatası?
```bash
# Backend dependencies tekrar kur
cd backend
source venv/bin/activate
pip install -r requirements.txt
```

### Frontend Compile Hatası?
```bash
# Node modules temizle ve tekrar kur
cd frontend
rm -rf node_modules package-lock.json
npm install
```

---

## 📋 SİSTEM GEREKSİNİMLERİ

- ✅ Python 3.10+
- ✅ Node.js 18+
- ✅ NPM 9+
- ✅ SQLite (varsayılan) veya PostgreSQL

---

## 🎯 SONRAKİ ADIMLAR

1. ✅ Migration'ları çalıştır
2. ✅ Süper admin ile giriş yap
3. ✅ İlk rolü oluştur
4. ✅ İlk kullanıcıyı oluştur
5. ✅ Yetki sistemini test et

**SİSTEM HAZIR! İyi çalışmalar! 🚀**
