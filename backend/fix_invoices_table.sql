-- Invoices tablosuna eksik sütunları ekle
-- Hangi sütunu eklediyseniz buraya yazın

-- Örnek: Eğer "test_column" adında bir sütun eklediyseniz:
ALTER TABLE invoices ADD COLUMN test_column TEXT;

-- Veya:
-- ALTER TABLE invoices ADD COLUMN yeni_sutun_adi INTEGER;
-- ALTER TABLE invoices ADD COLUMN baska_sutun VARCHAR(255);

-- Not: Eklediğiniz sütunun veri tipini metadata'daki data_type'a göre seçin:
-- string -> TEXT veya VARCHAR(255)
-- number -> INTEGER veya REAL
-- boolean -> BOOLEAN veya INTEGER (0/1)
-- date -> DATE
-- datetime -> DATETIME
