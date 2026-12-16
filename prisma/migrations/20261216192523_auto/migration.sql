-- CreateTable
CREATE TABLE "ai_provider_config" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "user_id" TEXT NOT NULL,
    "base_url" TEXT NOT NULL,
    "api_key" TEXT NOT NULL,
    "model_name" TEXT NOT NULL,
    "supports_tool_call" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "ai_provider_config_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

-- CreateIndex
CREATE UNIQUE INDEX "ai_provider_config_user_id_key" ON "ai_provider_config"("user_id");
