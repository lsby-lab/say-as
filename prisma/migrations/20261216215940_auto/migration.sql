-- CreateTable
CREATE TABLE "style_example" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "user_id" TEXT NOT NULL,
    "role_id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    CONSTRAINT "style_example_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "style_role" ("id") ON DELETE CASCADE ON UPDATE RESTRICT
);
