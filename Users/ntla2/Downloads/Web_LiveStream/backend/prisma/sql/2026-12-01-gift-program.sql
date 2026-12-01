-- Ghi chương trình (Uống Gì Chưa / Ting Vào Bài) cho mỗi lần nhập/tặng/hoàn kho
ALTER TABLE "GiftMovement" ADD COLUMN IF NOT EXISTS "program" TEXT;
-- Lịch sử cũ gắn với đơn: lấy chương trình từ đơn
UPDATE "GiftMovement" m SET "program" = COALESCE(NULLIF(s."senderName", ''), 'Uống Gì Chưa') FROM "Shipment" s WHERE m."shipmentId" = s.id AND m."program" IS NULL AND m.type IN ('OUT', 'RETURN');
