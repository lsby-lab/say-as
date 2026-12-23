/*
  Warnings:

  - You are about to drop the `ai_provider_config` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `style_example` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `style_role` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the column `role_prompt` on the `user_config` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "ai_provider_config_user_id_key";

-- DropIndex
DROP INDEX "style_role_user_id_name_key";

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "ai_provider_config";
PRAGMA foreign_keys=on;

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "style_example";
PRAGMA foreign_keys=on;

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "style_role";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "writing_task" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "user_id" TEXT NOT NULL,
    "request" TEXT NOT NULL,
    "previous_task_id" TEXT,
    "status" TEXT NOT NULL,
    "flow" TEXT,
    "text" TEXT,
    "final_ir" TEXT,
    "error" TEXT,
    "elapsed_ms" INTEGER,
    CONSTRAINT "writing_task_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_user_config" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "user_id" TEXT NOT NULL,
    "theme" TEXT NOT NULL,
    CONSTRAINT "user_config_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
INSERT INTO "new_user_config" ("created_at", "id", "theme", "user_id") SELECT "created_at", "id", "theme", "user_id" FROM "user_config";
DROP TABLE "user_config";
ALTER TABLE "new_user_config" RENAME TO "user_config";
CREATE UNIQUE INDEX "user_config_user_id_key" ON "user_config"("user_id");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "writing_task_user_id_created_at_idx" ON "writing_task"("user_id", "created_at");
