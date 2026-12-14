/*
  Warnings:

  - You are about to drop the column `pinned` on the `style_example` table. All the data in the column will be lost.
  - You are about to drop the column `threshold` on the `style_role` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_style_example" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "role_id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "source_type" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "style_example_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "style_role" ("id") ON DELETE CASCADE ON UPDATE RESTRICT
);
INSERT INTO "new_style_example" ("content", "created_at", "enabled", "id", "role_id", "source_type") SELECT "content", "created_at", "enabled", "id", "role_id", "source_type" FROM "style_example";
DROP TABLE "style_example";
ALTER TABLE "new_style_example" RENAME TO "style_example";
CREATE TABLE "new_style_role" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "lens_summary" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "style_role_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
INSERT INTO "new_style_role" ("created_at", "description", "id", "lens_summary", "name", "updated_at", "user_id") SELECT "created_at", "description", "id", "lens_summary", "name", "updated_at", "user_id" FROM "style_role";
DROP TABLE "style_role";
ALTER TABLE "new_style_role" RENAME TO "style_role";
CREATE UNIQUE INDEX "style_role_user_id_name_key" ON "style_role"("user_id", "name");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
