-- CreateTable
CREATE TABLE "writing_task_message" (
    "task_id" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "created_at" DATETIME NOT NULL,
    "node_name" TEXT,
    "role" TEXT NOT NULL,
    "note" TEXT,
    "content" TEXT NOT NULL,

    PRIMARY KEY ("task_id", "seq"),
    CONSTRAINT "writing_task_message_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "writing_task" ("id") ON DELETE CASCADE ON UPDATE RESTRICT
);
