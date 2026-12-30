/*
  Warnings:

  - You are about to drop the column `final_ir` on the `writing_task` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_writing_task" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "user_id" TEXT NOT NULL,
    "request" TEXT NOT NULL,
    "previous_task_id" TEXT,
    "existing_text" TEXT,
    "status" TEXT NOT NULL,
    "flow" TEXT,
    "text" TEXT,
    "ir" TEXT,
    "error" TEXT,
    "elapsed_ms" INTEGER,
    CONSTRAINT "writing_task_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
INSERT INTO "new_writing_task" ("created_at", "elapsed_ms", "error", "flow", "id", "previous_task_id", "request", "status", "text", "updated_at", "user_id") SELECT "created_at", "elapsed_ms", "error", "flow", "id", "previous_task_id", "request", "status", "text", "updated_at", "user_id" FROM "writing_task";
DROP TABLE "writing_task";
ALTER TABLE "new_writing_task" RENAME TO "writing_task";
CREATE INDEX "writing_task_user_id_created_at_idx" ON "writing_task"("user_id", "created_at");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- Migrate legacy task statuses
UPDATE "writing_task" SET "status" = '未完成' WHERE "status" = '已中断';
