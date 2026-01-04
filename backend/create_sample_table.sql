-- Örnek: Employees (Çalışanlar) Tablosu
CREATE TABLE IF NOT EXISTS employees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    department TEXT,
    salary REAL,
    hire_date DATE,
    is_active BOOLEAN DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Örnek veri ekle
INSERT INTO employees (name, email, department, salary, hire_date) VALUES
('Ahmet Yılmaz', 'ahmet@megayapi.com', 'IT', 15000, '2024-01-15'),
('Ayşe Demir', 'ayse@megayapi.com', 'HR', 12000, '2024-02-20'),
('Mehmet Kaya', 'mehmet@megayapi.com', 'Sales', 13000, '2024-03-10');
