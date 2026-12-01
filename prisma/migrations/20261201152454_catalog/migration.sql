-- CreateTable
CREATE TABLE "Category" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameSortKey" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "image" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "amount" INTEGER NOT NULL,
    "date" TIMESTAMPTZ(3) NOT NULL,
    "categoryId" INTEGER NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- ===== Własny SQL (Lab 08) - dopisany przed pierwszym zastosowaniem migracji =====

-- Klucz sortowania porównywany bajtowo (UTF-8), zgodnie z Buffer.compare z Lab 06.
-- Ustawione PRZED utworzeniem indeksu na tej kolumnie, żeby indeks używał "C".
ALTER TABLE "Product"
  ALTER COLUMN "nameSortKey" TYPE TEXT COLLATE "C";

-- Kategorie: tylko cztery stabilne kody z kontraktu, niepusta nazwa.
ALTER TABLE "Category"
  ADD CONSTRAINT "category_code_allowed" CHECK ("code" IN ('cpu', 'gpu', 'ram', 'disk')),
  ADD CONSTRAINT "category_name_nonempty" CHECK (length(btrim("name")) > 0);

-- Produkty: ograniczenia działające także przy zapisie z pominięciem aplikacji.
-- Górną granicę 2147483647 dla id, price i amount zapewnia typ INTEGER.
ALTER TABLE "Product"
  ADD CONSTRAINT "product_id_positive" CHECK ("id" > 0),
  ADD CONSTRAINT "product_price_nonnegative" CHECK ("price" >= 0),
  ADD CONSTRAINT "product_amount_nonnegative" CHECK ("amount" >= 0),
  ADD CONSTRAINT "product_code_format" CHECK ("code" ~ '^[A-Z0-9]{10}$'),
  ADD CONSTRAINT "product_name_nonempty" CHECK (length(btrim("name")) > 0);

-- ===== Koniec własnego SQL =====

-- CreateIndex
CREATE UNIQUE INDEX "Category_code_key" ON "Category"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Product_code_key" ON "Product"("code");

-- CreateIndex
CREATE INDEX "Product_categoryId_idx" ON "Product"("categoryId");

-- CreateIndex
CREATE INDEX "Product_nameSortKey_id_idx" ON "Product"("nameSortKey", "id");

-- CreateIndex
CREATE INDEX "Product_date_id_idx" ON "Product"("date" DESC, "id");

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
