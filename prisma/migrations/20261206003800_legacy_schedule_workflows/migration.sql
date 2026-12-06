-- AlterTable
ALTER TABLE "MakeUpClass" ADD COLUMN     "leaveId" TEXT,
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'scheduled';

-- AlterTable
ALTER TABLE "TutorSession" ADD COLUMN     "level" "SchoolLevel";

-- AlterTable
ALTER TABLE "TutorSubstitution" ADD COLUMN     "confirmedAt" TIMESTAMP(3),
ADD COLUMN     "requestedAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "MakeUpClass_leaveId_key" ON "MakeUpClass"("leaveId");

-- AddForeignKey
ALTER TABLE "MakeUpClass" ADD CONSTRAINT "MakeUpClass_leaveId_fkey" FOREIGN KEY ("leaveId") REFERENCES "Attendance"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TutorSubstitution" ADD CONSTRAINT "TutorSubstitution_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "Schedule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TutorSubstitution" ADD CONSTRAINT "TutorSubstitution_currentTutorId_fkey" FOREIGN KEY ("currentTutorId") REFERENCES "Tutor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScheduleHistory" ADD CONSTRAINT "ScheduleHistory_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "Schedule"("id") ON DELETE CASCADE ON UPDATE CASCADE;
