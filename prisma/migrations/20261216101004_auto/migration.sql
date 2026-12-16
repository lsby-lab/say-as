/*
  Warnings:

  - You are about to drop the `style_example` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the column `lens_summary` on the `style_role` table. All the data in the column will be lost.
  - Added the required column `style_params` to the `style_role` table without a default value. This is not possible if the table is not empty.

*/
-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "style_example";
PRAGMA foreign_keys=on;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_style_role" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "style_params" TEXT NOT NULL,
    CONSTRAINT "style_role_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
INSERT INTO "new_style_role" ("created_at", "description", "id", "name", "updated_at", "user_id") SELECT "created_at", "description", "id", "name", "updated_at", "user_id" FROM "style_role";
DROP TABLE "style_role";
ALTER TABLE "new_style_role" RENAME TO "style_role";
CREATE UNIQUE INDEX "style_role_user_id_name_key" ON "style_role"("user_id", "name");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
