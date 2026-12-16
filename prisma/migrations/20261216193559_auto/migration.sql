-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ai_provider_config" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "user_id" TEXT NOT NULL,
    "base_url" TEXT NOT NULL,
    "api_key" TEXT NOT NULL,
    "model_name" TEXT NOT NULL,
    "supports_tool_call" BOOLEAN NOT NULL DEFAULT true,
    "role_prompt" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "ai_provider_config_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
INSERT INTO "new_ai_provider_config" ("api_key", "base_url", "created_at", "id", "model_name", "supports_tool_call", "updated_at", "user_id") SELECT "api_key", "base_url", "created_at", "id", "model_name", "supports_tool_call", "updated_at", "user_id" FROM "ai_provider_config";
DROP TABLE "ai_provider_config";
ALTER TABLE "new_ai_provider_config" RENAME TO "ai_provider_config";
CREATE UNIQUE INDEX "ai_provider_config_user_id_key" ON "ai_provider_config"("user_id");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
