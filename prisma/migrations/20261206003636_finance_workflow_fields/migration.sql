-- AlterTable
ALTER TABLE "Expense" ADD COLUMN     "proofName" TEXT,
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'paid';

-- AlterTable
ALTER TABLE "OtherIncome" ADD COLUMN     "proofName" TEXT;

-- AlterTable
ALTER TABLE "PayrollPayment" ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'paid';
