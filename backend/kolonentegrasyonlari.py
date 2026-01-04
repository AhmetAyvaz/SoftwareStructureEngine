"""
Kolon Entegrasyonları
Column Integration Functions

Bu dosya sadece kolon veri kaynağı entegrasyonları için kullanılır.
Buton fonksiyonları için ozelbutonolustur.py kullanın.

Data Source Types:
- MANUAL: Kullanıcı manuel doldurur
- AUTO_FUNC: Otomatik fonksiyon (bu dosyadaki fonksiyonlar)
- EXTERNAL_READONLY: Harici API (salt okunur)
- DYNAMIC_SELECT: Dinamik seçim dropdown
"""

from datetime import datetime, timedelta
import random
import json


# ===========================
# 🆕 INTEGRATION_ID SİSTEMİ - YENİ YAPILANMA
# ===========================

def get_iot_temperature_with_integration_id(row_id, request_data, db_alias='default'):
    """
    🆕 YENİ SİSTEM: integration_id kullanarak veri eşleştirme

    Nasıl Çalışır:
    --------------
    1. Kolon oluştururken "Veri Kaynağı: Salt Okunur" seçilir
    2. Otomatik integration_id oluşturulur:
       - Örnek: "sicaklik_external_readonly"
       - Örnek: "nem_external_readonly"

    3. Bu fonksiyon çağrıldığında, integration_mapping döndürür
    4. Backend otomatik olarak integration_id'leri eşleştirir

    Kullanım Örneği:
    ----------------
    # Admin panelde iki kolon oluştur:

    Kolon 1:
    - Sütun Adı: sicaklik
    - Veri Kaynağı: Salt Okunur
    - Fonksiyon: get_iot_temperature_with_integration_id
    → Otomatik integration_id: "sicaklik_external_readonly"

    Kolon 2:
    - Sütun Adı: nem
    - Veri Kaynağı: Salt Okunur
    - Fonksiyon: get_iot_temperature_with_integration_id
    → Otomatik integration_id: "nem_external_readonly"

    Bu fonksiyon her ikisi için de çalışır!
    """

    # Simüle edilmiş IoT sensör verisi
    # Gerçek kullanımda burası API call olacak:
    # response = requests.get('http://iot-device.local/api/sensor/temperature')
    # sensor_data = response.json()

    import random
    sensor_data = {
        'temperature': round(random.uniform(20, 30), 1),
        'humidity': round(random.uniform(40, 80), 1),
        'pressure': round(random.uniform(1000, 1020), 1),
        'timestamp': datetime.now().isoformat()
    }

    return {
        'status': 'success',
        'integration_mapping': {
            # integration_id → değer eşleştirmesi
            # Backend otomatik olarak doğru kolona atayacak
            'sicaklik_external_readonly': sensor_data['temperature'],
            'nem_external_readonly': sensor_data['humidity'],
            'basinc_external_readonly': sensor_data['pressure'],
            'okuma_zamani_external_readonly': sensor_data['timestamp'],
        },
        # Ek meta data (opsiyonel)
        'metadata': {
            'sensor_id': 'SENSOR_001',
            'location': 'Depo A',
            'last_calibration': '2025-01-15'
        }
    }


def get_currency_rates_with_integration_id(row_id, request_data, db_alias='default'):
    """
    🆕 Döviz kurları - integration_id sistemi

    Kullanım:
    ---------
    # Üç kolon oluştur:

    1. Kolon: dolar_kuru
       Veri Kaynağı: Salt Okunur
       → integration_id: "dolar_kuru_external_readonly"

    2. Kolon: euro_kuru
       Veri Kaynağı: Salt Okunur
       → integration_id: "euro_kuru_external_readonly"

    3. Kolon: sterlin_kuru
       Veri Kaynağı: Salt Okunur
       → integration_id: "sterlin_kuru_external_readonly"

    Hepsi aynı fonksiyonu kullanır!
    """
    import random

    # Simüle edilmiş döviz kurları
    # Gerçek: response = requests.get('https://api.exchangerate.com/v4/latest/TRY')

    return {
        'status': 'success',
        'integration_mapping': {
            'dolar_kuru_external_readonly': round(random.uniform(32, 34), 2),
            'euro_kuru_external_readonly': round(random.uniform(36, 38), 2),
            'sterlin_kuru_external_readonly': round(random.uniform(42, 44), 2),
        }
    }


def calculate_price_with_integration_id(row_id, request_data, db_alias='default'):
    """
    🆕 Otomatik fiyat hesaplama - integration_id sistemi

    Kullanım:
    ---------
    # Manuel kolonlar (kullanıcı doldurur):
    - birim_fiyat (manual)
    - miktar (manual)

    # Otomatik kolonlar (fonksiyon doldurur):
    1. Kolon: toplam_fiyat
       Veri Kaynağı: Otomatik Fonksiyon
       Fonksiyon: calculate_price_with_integration_id
       → integration_id: "toplam_fiyat_auto_func"

    2. Kolon: kdv_tutari
       Veri Kaynağı: Otomatik Fonksiyon
       Fonksiyon: calculate_price_with_integration_id
       → integration_id: "kdv_tutari_auto_func"

    3. Kolon: genel_toplam
       Veri Kaynağı: Otomatik Fonksiyon
       Fonksiyon: calculate_price_with_integration_id
       → integration_id: "genel_toplam_auto_func"
    """
    user_data = request_data.get('user_data', {})

    # Kullanıcının girdiği değerler
    birim_fiyat = float(user_data.get('birim_fiyat', 0) or 0)
    miktar = float(user_data.get('miktar', 0) or 0)

    # Hesaplamalar
    toplam = birim_fiyat * miktar
    kdv = toplam * 0.20  # %20 KDV
    genel_toplam = toplam + kdv

    return {
        'status': 'success',
        'integration_mapping': {
            'toplam_fiyat_auto_func': round(toplam, 2),
            'kdv_tutari_auto_func': round(kdv, 2),
            'genel_toplam_auto_func': round(genel_toplam, 2),
        }
    }


# ===========================
# TIMESTAMP & DATE FUNCTIONS
# ===========================

def get_current_timestamp(row_id, request_data, db_alias='default'):
    """
    Mevcut timestamp'i döndürür

    Kullanım:
    - created_at kolonu için
    - updated_at kolonu için

    Field Mapping:
    {
        "timestamp": "created_at",
        "date": "kayit_tarihi",
        "time": "kayit_saati"
    }
    """
    now = datetime.now()

    return {
        'status': 'success',
        'data': {
            'timestamp': now.isoformat(),
            'date': now.strftime('%Y-%m-%d'),
            'time': now.strftime('%H:%M:%S'),
            'datetime_tr': now.strftime('%d.%m.%Y %H:%M'),
            'year': now.year,
            'month': now.month,
            'day': now.day,
            'weekday': now.strftime('%A'),
            'weekday_tr': ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'][now.weekday()]
        }
    }


def get_month_start_end(row_id, request_data, db_alias='default'):
    """
    Mevcut ayın başlangıç ve bitiş tarihlerini döndürür

    Kullanım:
    - Ay başı/sonu raporları için

    Field Mapping:
    {
        "month_start": "ay_basi",
        "month_end": "ay_sonu"
    }
    """
    now = datetime.now()
    month_start = now.replace(day=1)

    # Next month's first day - 1 day = this month's last day
    if now.month == 12:
        month_end = now.replace(year=now.year + 1, month=1, day=1) - timedelta(days=1)
    else:
        month_end = now.replace(month=now.month + 1, day=1) - timedelta(days=1)

    return {
        'status': 'success',
        'data': {
            'month_start': month_start.strftime('%Y-%m-%d'),
            'month_end': month_end.strftime('%Y-%m-%d'),
            'month_name': now.strftime('%B'),
            'month_name_tr': ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
                             'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'][now.month - 1]
        }
    }


# ===========================
# USER & SESSION FUNCTIONS
# ===========================

def get_current_user_info(row_id, request_data, db_alias='default'):
    """
    Mevcut kullanıcı bilgilerini döndürür

    Kullanım:
    - created_by kolonu için
    - user_id kolonu için

    Field Mapping:
    {
        "user_id": "created_by",
        "username": "created_by_username",
        "email": "created_by_email"
    }
    """
    # request_data'dan user bilgisi alınabilir (şimdilik mock)
    # Gerçek uygulamada: request.user bilgisi gelecek

    return {
        'status': 'success',
        'data': {
            'user_id': 1,
            'username': 'süperadmin',
            'email': 'admin@megayapi.com',
            'full_name': 'Süper Admin',
            'role': 'admin',
            'department': 'IT'
        }
    }


def get_user_ip_location(row_id, request_data, db_alias='default'):
    """
    Kullanıcının IP adresinden konum bilgisi döndürür

    Kullanım:
    - Kullanıcı konumu tracking
    - Güvenlik logları

    Field Mapping:
    {
        "ip": "kullanici_ip",
        "city": "kullanici_sehir",
        "country": "kullanici_ulke"
    }
    """
    # Gerçek uygulamada: ipapi.co veya ipstack.com kullanılır
    # import requests
    # response = requests.get('https://ipapi.co/json/')
    # data = response.json()

    # Mock data
    return {
        'status': 'success',
        'data': {
            'ip': '85.34.78.112',
            'city': 'Istanbul',
            'country': 'Turkey',
            'country_code': 'TR',
            'region': 'Marmara',
            'latitude': 41.0082,
            'longitude': 28.9784,
            'timezone': 'Europe/Istanbul',
            'isp': 'Turk Telekom'
        }
    }


# ===========================
# CALCULATION FUNCTIONS
# ===========================

def calculate_discount_price(row_id, request_data, db_alias='default'):
    """
    İndirimli fiyat hesaplar

    Kullanım:
    - E-ticaret fiyatlandırması
    - Kampanya hesaplamaları

    Gerekli User Data:
    - price (fiyat)
    - discount_percent (indirim oranı)

    Field Mapping:
    {
        "discounted_price": "indirimli_fiyat",
        "discount_amount": "indirim_tutari"
    }
    """
    user_data = request_data.get('user_data', {})

    try:
        original_price = float(user_data.get('price', 0) or 0)
        discount_percent = float(user_data.get('discount_percent', 0) or 0)

        discount_amount = original_price * (discount_percent / 100)
        discounted_price = original_price - discount_amount

        return {
            'status': 'success',
            'data': {
                'original_price': round(original_price, 2),
                'discount_percent': discount_percent,
                'discount_amount': round(discount_amount, 2),
                'discounted_price': round(discounted_price, 2),
                'savings': round(discount_amount, 2),
                'final_price_with_vat': round(discounted_price * 1.20, 2)  # KDV dahil
            }
        }
    except (ValueError, TypeError) as e:
        return {
            'status': 'error',
            'message': f'Fiyat hesaplama hatası: {str(e)}',
            'data': {}
        }


def calculate_vat(row_id, request_data, db_alias='default'):
    """
    KDV hesaplaması

    Kullanım:
    - Fatura toplam hesaplaması

    Gerekli User Data:
    - amount (tutar)
    - vat_rate (KDV oranı, varsayılan: 20)

    Field Mapping:
    {
        "vat_amount": "kdv_tutari",
        "total_with_vat": "kdv_dahil_toplam"
    }
    """
    user_data = request_data.get('user_data', {})

    try:
        amount = float(user_data.get('amount', 0) or 0)
        vat_rate = float(user_data.get('vat_rate', 20) or 20)

        vat_amount = amount * (vat_rate / 100)
        total_with_vat = amount + vat_amount

        return {
            'status': 'success',
            'data': {
                'base_amount': round(amount, 2),
                'vat_rate': vat_rate,
                'vat_amount': round(vat_amount, 2),
                'total_with_vat': round(total_with_vat, 2)
            }
        }
    except (ValueError, TypeError) as e:
        return {
            'status': 'error',
            'message': f'KDV hesaplama hatası: {str(e)}',
            'data': {}
        }


def calculate_total_from_items(row_id, request_data, db_alias='default'):
    """
    Miktar ve birim fiyattan toplam hesaplar

    Kullanım:
    - Sipariş toplam hesaplaması
    - Fatura satır toplamı

    Gerekli User Data:
    - quantity (miktar)
    - unit_price (birim fiyat)

    Field Mapping:
    {
        "total": "toplam",
        "subtotal": "ara_toplam"
    }
    """
    user_data = request_data.get('user_data', {})

    try:
        quantity = float(user_data.get('quantity', 0) or 0)
        unit_price = float(user_data.get('unit_price', 0) or 0)

        subtotal = quantity * unit_price
        vat = subtotal * 0.20
        total = subtotal + vat

        return {
            'status': 'success',
            'data': {
                'quantity': quantity,
                'unit_price': round(unit_price, 2),
                'subtotal': round(subtotal, 2),
                'vat': round(vat, 2),
                'total': round(total, 2)
            }
        }
    except (ValueError, TypeError) as e:
        return {
            'status': 'error',
            'message': f'Toplam hesaplama hatası: {str(e)}',
            'data': {}
        }


# ===========================
# EXTERNAL API FUNCTIONS
# ===========================

def get_currency_rates(row_id, request_data, db_alias='default'):
    """
    Güncel döviz kurlarını döndürür

    Kullanım:
    - Fiyat listelerinde döviz kurları
    - Muhasebe kayıtları

    Gerçek API için: https://api.exchangerate-api.com/v4/latest/TRY

    Field Mapping:
    {
        "USD": "dolar_kuru",
        "EUR": "euro_kuru",
        "GBP": "sterlin_kuru"
    }
    """
    # Gerçek API kullanımı:
    # import requests
    # response = requests.get('https://api.exchangerate-api.com/v4/latest/TRY')
    # rates = response.json()['rates']

    # Mock data
    return {
        'status': 'success',
        'data': {
            'USD': round(random.uniform(33.5, 34.5), 2),
            'EUR': round(random.uniform(37.0, 38.0), 2),
            'GBP': round(random.uniform(42.0, 43.0), 2),
            'CHF': round(random.uniform(38.0, 39.0), 2),
            'updated_at': datetime.now().isoformat(),
            'base_currency': 'TRY'
        }
    }


def get_weather_data(row_id, request_data, db_alias='default'):
    """
    Hava durumu bilgisi

    Kullanım:
    - Tarım uygulamaları
    - Lojistik planlama

    API: https://openweathermap.org/api

    Field Mapping:
    {
        "temperature": "sicaklik",
        "humidity": "nem",
        "description": "hava_durumu"
    }
    """
    user_data = request_data.get('user_data', {})
    city = user_data.get('city', 'Istanbul')

    # Gerçek API:
    # api_key = os.environ.get('OPENWEATHER_API_KEY')
    # url = f'https://api.openweathermap.org/data/2.5/weather?q={city}&appid={api_key}&units=metric'
    # response = requests.get(url)
    # data = response.json()

    # Mock data
    return {
        'status': 'success',
        'data': {
            'city': city,
            'temperature': round(random.uniform(15.0, 25.0), 1),
            'feels_like': round(random.uniform(14.0, 24.0), 1),
            'humidity': random.randint(40, 80),
            'pressure': random.randint(1000, 1020),
            'description': random.choice(['Açık', 'Parçalı Bulutlu', 'Kapalı', 'Yağmurlu']),
            'wind_speed': round(random.uniform(5.0, 15.0), 1),
            'updated_at': datetime.now().isoformat()
        }
    }


def get_iot_sensor_data(row_id, request_data, db_alias='default'):
    """
    IoT sensör verisi

    Kullanım:
    - Üretim takibi
    - Depo sıcaklık kontrolü
    - Çevre izleme

    Field Mapping:
    {
        "temperature": "sicaklik",
        "humidity": "nem",
        "pressure": "basinc"
    }
    """
    user_data = request_data.get('user_data', {})
    sensor_id = user_data.get('sensor_id', 'SENSOR_001')

    # Gerçek IoT API:
    # response = requests.get(f'http://iot-device.local/api/sensor/{sensor_id}')
    # data = response.json()

    # Mock data
    return {
        'status': 'success',
        'data': {
            'sensor_id': sensor_id,
            'temperature': round(random.uniform(18.0, 28.0), 2),
            'humidity': round(random.uniform(30.0, 70.0), 2),
            'pressure': round(random.uniform(980.0, 1020.0), 2),
            'battery_level': random.randint(60, 100),
            'signal_strength': random.randint(70, 100),
            'last_update': datetime.now().isoformat(),
            'status': 'online'
        }
    }


# ===========================
# ERP & STOCK FUNCTIONS
# ===========================

def get_stock_quantity(row_id, request_data, db_alias='default'):
    """
    ERP sisteminden stok miktarını çeker

    Kullanım:
    - Sipariş girerken stok kontrolü
    - Ürün kartlarında anlık stok

    Gerekli User Data:
    - product_id (ürün kodu)

    Field Mapping:
    {
        "quantity": "stok_miktari",
        "warehouse": "depo_adi"
    }
    """
    user_data = request_data.get('user_data', {})
    product_id = user_data.get('product_id', 'UNKNOWN')

    # Gerçek ERP API:
    # response = requests.get(f'http://erp.local/api/stock/{product_id}')
    # data = response.json()

    # Mock data
    return {
        'status': 'success',
        'data': {
            'product_id': product_id,
            'quantity': random.randint(0, 500),
            'reserved': random.randint(0, 50),
            'available': random.randint(0, 450),
            'warehouse': random.choice(['Merkez Depo', 'Şube 1', 'Şube 2']),
            'warehouse_code': random.choice(['W01', 'W02', 'W03']),
            'reorder_point': 50,
            'last_update': datetime.now().isoformat(),
            'status': random.choice(['in_stock', 'low_stock', 'out_of_stock'])
        }
    }


def get_product_price(row_id, request_data, db_alias='default'):
    """
    Ürün fiyatını ERP'den çeker

    Kullanım:
    - Sipariş girişinde otomatik fiyat
    - Teklif oluşturma

    Gerekli User Data:
    - product_id (ürün kodu)
    - customer_type (müşteri tipi: retail/wholesale)

    Field Mapping:
    {
        "price": "birim_fiyat",
        "currency": "para_birimi"
    }
    """
    user_data = request_data.get('user_data', {})
    product_id = user_data.get('product_id', 'UNKNOWN')
    customer_type = user_data.get('customer_type', 'retail')

    # Gerçek ERP:
    # response = requests.get(f'http://erp.local/api/price/{product_id}?type={customer_type}')

    # Mock data
    base_price = random.uniform(100.0, 1000.0)
    wholesale_discount = 0.85 if customer_type == 'wholesale' else 1.0

    return {
        'status': 'success',
        'data': {
            'product_id': product_id,
            'customer_type': customer_type,
            'price': round(base_price * wholesale_discount, 2),
            'base_price': round(base_price, 2),
            'currency': 'TRY',
            'vat_rate': 20,
            'price_with_vat': round(base_price * wholesale_discount * 1.20, 2),
            'last_update': datetime.now().isoformat()
        }
    }


# ===========================
# DYNAMIC SELECT FUNCTIONS
# ===========================

def search_products(row_id, request_data, db_alias='default'):
    """
    Ürün arama - Dinamik dropdown için

    Kullanım:
    - Sipariş formunda ürün seçimi
    - Fatura satırlarında ürün

    Data Source Type: dynamic_select
    """
    search_query = request_data.get('user_data', {}).get('search', '')

    # Gerçek uygulamada database'den:
    # from apps.products.models import Product
    # products = Product.objects.filter(name__icontains=search_query)[:20]

    # Mock data
    all_products = [
        {'value': 'PROD001', 'label': 'Laptop - Dell XPS 13 (13.500 TL)'},
        {'value': 'PROD002', 'label': 'Laptop - MacBook Pro M3 (45.000 TL)'},
        {'value': 'PROD003', 'label': 'Mouse - Logitech MX Master 3 (2.500 TL)'},
        {'value': 'PROD004', 'label': 'Keyboard - Keychron K2 (3.200 TL)'},
        {'value': 'PROD005', 'label': 'Monitor - LG UltraWide 34" (18.000 TL)'},
        {'value': 'PROD006', 'label': 'Webcam - Logitech C920 (1.800 TL)'},
        {'value': 'PROD007', 'label': 'Headset - Sony WH-1000XM5 (8.500 TL)'},
        {'value': 'PROD008', 'label': 'SSD - Samsung 970 EVO 1TB (3.500 TL)'},
        {'value': 'PROD009', 'label': 'RAM - Corsair 32GB DDR4 (4.200 TL)'},
        {'value': 'PROD010', 'label': 'Graphics Card - RTX 4070 (28.000 TL)'},
    ]

    # Filter by search
    if search_query:
        filtered = [
            p for p in all_products
            if search_query.lower() in p['label'].lower()
        ]
    else:
        filtered = all_products

    return {
        'status': 'success',
        'data': {
            'options': filtered
        }
    }


def search_customers(row_id, request_data, db_alias='default'):
    """
    Müşteri arama - Dinamik dropdown için

    Kullanım:
    - Sipariş formunda müşteri seçimi
    - Fatura kesme

    Data Source Type: dynamic_select
    """
    search_query = request_data.get('user_data', {}).get('search', '')

    # Mock data
    all_customers = [
        {'value': 'CUST001', 'label': 'ABC Teknoloji Ltd. - Istanbul'},
        {'value': 'CUST002', 'label': 'XYZ Yazılım A.Ş. - Ankara'},
        {'value': 'CUST003', 'label': 'MegaCorp International - Izmir'},
        {'value': 'CUST004', 'label': 'TechStore Perakende - Bursa'},
        {'value': 'CUST005', 'label': 'Digital Solutions - Antalya'},
    ]

    if search_query:
        filtered = [
            c for c in all_customers
            if search_query.lower() in c['label'].lower()
        ]
    else:
        filtered = all_customers

    return {
        'status': 'success',
        'data': {
            'options': filtered
        }
    }


def get_warehouse_list(row_id, request_data, db_alias='default'):
    """
    Depo listesi - Dinamik select için

    Kullanım:
    - Stok transfer formunda
    - Sevkiyat kaydında

    Data Source Type: dynamic_select
    """
    return {
        'status': 'success',
        'data': {
            'options': [
                {'value': 'W01', 'label': 'Merkez Depo - Istanbul (5000m²)'},
                {'value': 'W02', 'label': 'Bölge Deposu - Ankara (2000m²)'},
                {'value': 'W03', 'label': 'Bölge Deposu - Izmir (1500m²)'},
                {'value': 'W04', 'label': 'Transit Deposu - Bursa (800m²)'},
                {'value': 'W05', 'label': 'Soğuk Hava Deposu - Antalya (1200m²)'},
            ]
        }
    }


# ===========================
# SEQUENCE & COUNTER FUNCTIONS
# ===========================

def generate_invoice_number(row_id, request_data, db_alias='default'):
    """
    Otomatik fatura numarası oluşturur

    Kullanım:
    - Fatura kaydı
    - Sipariş numarası

    Format: INV-2025-00001

    Field Mapping:
    {
        "invoice_number": "fatura_no"
    }
    """
    # Gerçek uygulamada database'den son numara çekilir ve +1 yapılır
    # SELECT MAX(invoice_number) FROM invoices WHERE YEAR(created_at) = 2025

    year = datetime.now().year
    sequence = random.randint(1, 9999)

    return {
        'status': 'success',
        'data': {
            'invoice_number': f'INV-{year}-{sequence:05d}',
            'year': year,
            'sequence': sequence,
            'prefix': 'INV',
            'formatted': f'INV-{year}-{sequence:05d}'
        }
    }


def generate_order_number(row_id, request_data, db_alias='default'):
    """
    Otomatik sipariş numarası

    Format: ORD-20251222-00001
    """
    now = datetime.now()
    date_str = now.strftime('%Y%m%d')
    sequence = random.randint(1, 9999)

    return {
        'status': 'success',
        'data': {
            'order_number': f'ORD-{date_str}-{sequence:05d}',
            'date': date_str,
            'sequence': sequence
        }
    }


# ===========================
# VALIDATION FUNCTIONS
# ===========================

def validate_turkish_phone(row_id, request_data, db_alias='default'):
    """
    Türk telefon numarasını doğrular ve formatlar

    Kullanım:
    - Telefon numarası girişlerinde otomatik format

    Gerekli User Data:
    - phone (örn: 5551234567)

    Field Mapping:
    {
        "formatted_phone": "telefon",
        "is_valid": "telefon_gecerli"
    }
    """
    user_data = request_data.get('user_data', {})
    phone = str(user_data.get('phone', ''))

    # Sadece rakamları al
    digits = ''.join(filter(str.isdigit, phone))

    # Türk telefon: 10 hane, 5 ile başlar
    is_valid = len(digits) == 10 and digits.startswith('5')

    if is_valid:
        formatted = f'+90 ({digits[:3]}) {digits[3:6]} {digits[6:8]} {digits[8:10]}'
    else:
        formatted = phone

    return {
        'status': 'success',
        'data': {
            'original': phone,
            'formatted_phone': formatted,
            'international': f'+90{digits}' if is_valid else phone,
            'is_valid': is_valid,
            'digits': digits
        }
    }


def validate_tc_kimlik(row_id, request_data, db_alias='default'):
    """
    TC Kimlik numarası doğrulama

    Gerekli User Data:
    - tc_no (11 haneli)
    """
    user_data = request_data.get('user_data', {})
    tc_no = str(user_data.get('tc_no', ''))

    # TC kimlik algoritması
    is_valid = False
    if len(tc_no) == 11 and tc_no.isdigit() and tc_no[0] != '0':
        digits = [int(d) for d in tc_no]
        # 10. hane kontrolü
        check1 = (sum(digits[0:9:2]) * 7 - sum(digits[1:8:2])) % 10
        # 11. hane kontrolü
        check2 = sum(digits[0:10]) % 10

        is_valid = digits[9] == check1 and digits[10] == check2

    return {
        'status': 'success',
        'data': {
            'tc_no': tc_no,
            'is_valid': is_valid,
            'length': len(tc_no)
        }
    }


# ===========================
# HELPER INFO
# ===========================

def get_available_functions():
    """
    Tüm kullanılabilir entegrasyon fonksiyonlarını listeler

    Admin panelde fonksiyon seçimi için yardımcı
    """
    import inspect

    functions = []
    for name, obj in globals().items():
        if callable(obj) and not name.startswith('_') and name != 'get_available_functions':
            # Docstring'den açıklama al
            doc = inspect.getdoc(obj) or ''
            first_line = doc.split('\n')[0] if doc else name

            functions.append({
                'name': name,
                'description': first_line,
                'category': _categorize_function(name)
            })

    return {
        'status': 'success',
        'data': {
            'functions': sorted(functions, key=lambda x: x['name'])
        }
    }


def _categorize_function(func_name):
    """Fonksiyonu kategorize et"""
    if 'timestamp' in func_name or 'date' in func_name:
        return 'Tarih & Zaman'
    elif 'user' in func_name or 'ip' in func_name:
        return 'Kullanıcı & Session'
    elif 'calculate' in func_name or 'vat' in func_name or 'discount' in func_name:
        return 'Hesaplamalar'
    elif 'currency' in func_name or 'weather' in func_name or 'iot' in func_name:
        return 'Harici API'
    elif 'stock' in func_name or 'price' in func_name:
        return 'ERP & Stok'
    elif 'search' in func_name or 'list' in func_name:
        return 'Dinamik Seçim'
    elif 'generate' in func_name or 'number' in func_name:
        return 'Otomatik Numaralandırma'
    elif 'validate' in func_name:
        return 'Doğrulama'
    elif 'test' in func_name:
        return 'Test & Demo'
    else:
        return 'Diğer'


# ===========================
# GENERAL JSON-BASED INTEGRATION
# ===========================

def get_data_from_json(row_id, request_data, db_alias='default'):
    """
    🎯 GENEL JSON TABANLI ENTEGRASYON FONKSİYONU

    Bu fonksiyon TÜM entegrasyonlar için kullanılabilir!

    JSON kaynağı Integration kaydında tanımlanır:
    - json_file_path: Harici JSON dosya yolu
    - json_data: Admin panelden direkt JSON

    Nasıl Kullanılır:
    -----------------

    **Yöntem 1: Harici JSON Dosyası**

    1. Backend klasöründe JSON dosyası oluştur:
       `backend/integration_data/test_kolon6.json`

       {
         "1": {
           "ahmet": "Kayıt 1 için ahmet verisi",
           "tunahan": "Kayıt 1 için tunahan verisi"
         },
         "2": {
           "ahmet": "Kayıt 2 için ahmet verisi"
         },
         "5": {
           "ahmet": "Kayıt 5 için VIP veri"
         }
       }

    2. Admin Panelde Integration Oluştur:
       - Function Name: get_data_from_json
       - JSON File Path: integration_data/test_kolon6.json
       - Key Path: ahmet
       - Use Row Context: ✓

    **Yöntem 2: Inline JSON (Admin Panelden)**

    Admin Panelde Integration Oluştur:
    - Function Name: get_data_from_json
    - JSON Data: {"1": {"ahmet": "veri1"}, "2": {"ahmet": "veri2"}}
    - Key Path: ahmet
    - Use Row Context: ✓

    **Öncelik Sırası:**
    1. json_file_path varsa önce o okunur
    2. Yoksa json_data kullanılır

    **Parametreler:**
    - row_id: Otomatik gönderilir (kayıt ID'si)
    - request_data: Kayıt verileri (opsiyonel)

    **Dönen Değer:**
    Direkt JSON'dan okunan veri döner. key_path ile filtrelenebilir.
    """
    from apps.metadata.models import Integration

    # Integration kaydını bul
    # NOT: Bu fonksiyon çağrıldığında Integration ID'si request_data'da olmalı
    integration_id = request_data.get('integration_id')

    if not integration_id:
        # Integration ID yoksa, function_name ile bul (fallback)
        # Bu durumda sadece ilk bulunan integration kullanılır
        print("⚠️  Integration ID yok, function_name ile aranıyor...")
        return {
            'status': 'error',
            'message': 'Integration ID bulunamadı. Bu fonksiyon doğrudan kullanılmamalı.',
            'data': {}
        }

    try:
        integration = Integration.objects.get(id=integration_id)
    except Integration.DoesNotExist:
        return {
            'status': 'error',
            'message': f'Integration ID {integration_id} bulunamadı',
            'data': {}
        }

    # JSON kaynağından veri al
    from apps.metadata.services import get_data_from_json_source
    data = get_data_from_json_source(integration, row_id)

    return {
        'status': 'success',
        'data': data
    }


# ===========================
# TEST & DEMO FUNCTIONS
# ===========================

def get_test_entegrasyon(row_id, request_data, db_alias='default'):
    """
    🧪 TEST ENTEGRASYONU - Demo Amaçlı

    ✨ YENİ: ROW_ID DESTEĞI!
    Bu fonksiyon artık her kayıt için FARKLI değer döndürür.

    Parametreler:
    -------------
    - row_id: Kaydın ID'si (örn: 1, 2, 3, ...)
    - request_data: Kayıtın tüm verileri
    - db_alias: Veritabanı alias'ı

    Nasıl Çalışır:
    --------------
    Row ID'ye göre farklı değerler döner:
    - Row ID=1 için: "Row 1 için test verisi"
    - Row ID=2 için: "Row 2 için test verisi"
    - Row ID=5 için: "Row 5 için test verisi"

    Kullanım Örneği:
    ----------------

    Admin Panelde Entegrasyon Oluştur:
    1. Tablo: test
    2. Kolon: kolon6
    3. Fonksiyon: get_test_entegrasyon
    4. Key Path: ahmet
    5. Trigger: on_interval
    6. Refresh Interval: 45 saniye
    7. **Kayıt Filtresi**: {"id": 5}  ← Sadece ID=5 olan kayda uygula
    8. Use Row Context: ✓ (işaretli)

    Sonuç:
    - Sadece ID=5 olan kayıt güncellenecek
    - kolon6 kolonuna "Row 5 için ahmet verisi" yazılacak
    - Her 45 saniyede bir yenilenecek

    **Dönen Veri Yapısı:**
    {
        "ahmet": "Row 5 için ahmet verisi",
        "tunahan": "Row 5 için tunahan verisi",
        "ayvaz": "Row 5 için ayvaz verisi",
        "timestamp": "2025-12-24 15:30:45",
        "row_id": 5
    }
    """
    import time

    # Her çağrıda farklı bir counter için timestamp kullan
    counter = int(time.time()) % 100

    # ROW ID bilgisini kullan
    row_id_str = row_id if row_id else "UNKNOWN"

    return {
        'status': 'success',
        'data': {
            # 3 Farklı Kişi Verisi - ROW ID'ye göre özelleştirilmiş
            'ahmet': f'Row {row_id_str} için ahmet verisi (#{counter})',
            'tunahan': f'Row {row_id_str} için tunahan verisi (#{counter})',
            'ayvaz': f'Row {row_id_str} için ayvaz verisi (#{counter})',

            # Ek Meta Veriler
            'timestamp': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
            'counter': counter,
            'row_id': row_id,
            'message': f'Row {row_id_str} için test entegrasyonu #{counter} başarıyla çalıştı!',

            # Nested data örneği
            'team': {
                'leader': 'ahmet',
                'members': ['tunahan', 'ayvaz'],
                'count': 3,
                'row_context': row_id
            }
        }
    }
