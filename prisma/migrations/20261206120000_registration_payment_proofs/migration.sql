-- AlterTable
ALTER TABLE "Payment"
ADD COLUMN "proofData" BYTEA,
ADD COLUMN "proofMimeType" TEXT;
