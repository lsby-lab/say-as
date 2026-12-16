import type { ColumnType } from "kysely";
export type Generated<T> = T extends ColumnType<infer S, infer I, infer U>
  ? ColumnType<S, I | undefined, U>
  : ColumnType<T, T | undefined, T>;
export type Timestamp = ColumnType<Date, Date | string, Date | string>;

export type ai_provider_config = {
    id: string;
    created_at: Generated<string>;
    updated_at: string;
    user_id: string;
    base_url: string;
    api_key: string;
    model_name: string;
    supports_tool_call: Generated<number>;
};
export type ir_writing_session = {
    id: string;
    created_at: Generated<string>;
    updated_at: string;
    user_id: string;
    snapshot: string;
};
export type style_example = {
    id: string;
    created_at: Generated<string>;
    user_id: string;
    role_id: string;
    content: string;
};
export type style_role = {
    id: string;
    created_at: Generated<string>;
    updated_at: string;
    user_id: string;
    name: string;
    description: string;
    style_params: string;
};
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
    role_prompt: Generated<string>;
};
export type DB = {
    ai_provider_config: ai_provider_config;
    ir_writing_session: ir_writing_session;
    style_example: style_example;
    style_role: style_role;
    system_config: system_config;
    user: user;
    user_config: user_config;
};
