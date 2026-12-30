import type { ColumnType } from "kysely";
export type Generated<T> = T extends ColumnType<infer S, infer I, infer U>
  ? ColumnType<S, I | undefined, U>
  : ColumnType<T, T | undefined, T>;
export type Timestamp = ColumnType<Date, Date | string, Date | string>;

export type system_config = {
    id: Generated<string>;
    created_at: Generated<string>;
    is_initialized: Generated<number>;
    enable_register: number;
    enable_get_interface_type: Generated<number>;
    version: string;
    jwt_secret: string;
};
export type user = {
    id: string;
    created_at: Generated<string>;
    name: string;
    pwd: string;
    is_admin: number;
};
export type user_config = {
    id: string;
    created_at: Generated<string>;
    user_id: string;
    theme: string;
};
export type writing_task = {
    id: string;
    created_at: Generated<string>;
    updated_at: string;
    user_id: string;
    request: string;
    previous_task_id: string | null;
    existing_text: string | null;
    status: string;
    flow: string | null;
    text: string | null;
    ir: string | null;
    error: string | null;
    elapsed_ms: number | null;
};
export type writing_task_message = {
    task_id: string;
    seq: number;
    created_at: string;
    node_name: string | null;
    role: string;
    note: string | null;
    content: string;
};
export type DB = {
    system_config: system_config;
    user: user;
    user_config: user_config;
    writing_task: writing_task;
    writing_task_message: writing_task_message;
};
