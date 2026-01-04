-- "bakalim" tablosunu oluştur
CREATE TABLE IF NOT EXISTS bakalim (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Örnek veri ekle
INSERT INTO bakalim (name, description) VALUES
('Test 1', 'İlk test'),
('Test 2', 'İkinci test'),
('Test 3', 'Üçüncü test');
