import { z } from 'zod'
import { getAllRawEnv, getRawEnv } from './env-provider'

let 非空字符串 = z.string().refine((值): boolean => 值.trim() !== '', '不能为空')
let 端口 = z.coerce.number().int().min(1).max(65535)

let 测试MCP环境模型 = z.object({
  TEST_MCP_ENABLED: z.enum(['true', 'false']),
  TEST_MCP_PORT: z.union([z.literal(''), 端口]),
})

export function 获得测试MCP配置(): { 启用: false } | { 启用: true; 端口: number } {
  let 配置 = getRawEnv(测试MCP环境模型)
  if (配置.TEST_MCP_ENABLED === 'false') return { 启用: false }
  if (配置.TEST_MCP_PORT === '') throw new Error('启用测试 MCP 时必须设置 TEST_MCP_PORT')
  return { 启用: true, 端口: 配置.TEST_MCP_PORT }
}

export type 调试AI配置项 = Readonly<{ id: string; baseUrl: string; apiKey: string; model: string }>

export function 列出调试AI配置(): 调试AI配置项[] {
  let 全部 = getAllRawEnv()
  let 前缀集合 = new Set<string>()
  for (let 键 of Object.keys(全部)) {
    if (键.endsWith('_BASE_URL')) 前缀集合.add(键.slice(0, -'_BASE_URL'.length))
  }
  let 结果: 调试AI配置项[] = []
  for (let 前缀 of [...前缀集合].sort()) {
    let baseUrl = 全部[`${前缀}_BASE_URL`]?.trim() ?? ''
    let apiKey = 全部[`${前缀}_API_KEY`]?.trim() ?? ''
    let model = 全部[`${前缀}_MODEL`]?.trim() ?? ''
    if (baseUrl !== '' && apiKey !== '' && model !== '') {
      结果.push({ id: 前缀, baseUrl, apiKey, model })
    }
  }
  return 结果
}

export function 获得调试AI配置(aiId?: string): 调试AI配置项 {
  let 列表 = 列出调试AI配置()
  if (列表.length === 0) {
    throw new Error('未在环境变量中找到任何成组的 *_BASE_URL / *_API_KEY / *_MODEL 配置')
  }
  if (aiId === undefined || aiId.trim() === '') {
    let 首个 = 列表[0]
    if (首个 === undefined) throw new Error('未找到可用的调试 AI 配置')
    return 首个
  }
  let 命中 = 列表.find((项) => 项.id === aiId)
  if (命中 === undefined) throw new Error(`未找到名为「${aiId}」的 AI 环境变量配置`)
  return 命中
}

let 环境变量模式 = z
  .object({
    CONFIG_ENCRYPTION: z.enum(['true', 'false']).transform((值): boolean => 值 === 'true'),
    // 环境名称
    NODE_ENV: z.enum(['development', 'production', 'test']),
    /**
     * 应用编译目标, 各模式运行时的文件结构不同:
     *
     * - development / test (web / pure-frontend / electron): 通过 tsx 直接运行源码, 代码在 src/ 下
     *   项目根/
     *   ├── src/server.ts    ← 入口
     *   ├── src/web/         ← 前端源码 (由 parcel dev server 代理)
     *   └── public/          ← 静态资源
     *
     * - production (web / electron): tsc 编译后运行, 代码在 dist/src/ 下, 多了一层 dist
     *   项目根/
     *   ├── dist/src/server.js    ← 入口 (web 用 node 运行)
     *   ├── dist/src/electron.js  ← 入口 (electron 由 electron-builder 打包)
     *   ├── dist/src/web/         ← parcel 编译后的前端产物
     *   └── public/               ← 静态资源
     *
     * - production (sea): 打包为单文件可执行程序, 没有项目根的概念
     *   任意目录/
     *   ├── app.exe          ← 入口 (所有后端代码打包在内)
     *   ├── dist/src/web/    ← 前端产物 (需要放在 exe 同级)
     *   └── public/          ← 静态资源 (需要放在 exe 同级)
     */
    BUILD_TARGET: z.enum(['web', 'electron', 'sea', 'pure-frontend']),
    // 调试名称
    DEBUG_NAME: 非空字符串,
    // 本地免登录模式
    LOCAL_MODE: z.enum(['true', 'false']).transform((值): boolean => 值 === 'true'),
    // 部署时是否允许工作区或暂存区包含未提交修改
    DEPLOY_ALLOW_DIRTY_GIT: z.enum(['true', 'false']).transform((值): boolean => 值 === 'true'),
    // ========= 数据库部分 开始 =========
    DB_TYPE: z.enum(['sqlite']),
    DB_PATH: 非空字符串,
    DB_BACKUP_PATH: 非空字符串,
    DB_BACKUP_PREFIX: 非空字符串,
    DB_BACKUP_AUTO_PREFIX: 非空字符串,
    DB_BACKUP_RETENTION_DAYS: z.coerce.number().int().positive(),
    // ========= 数据库部分 结束 =========
    // 应用端口
    APP_PORT: 端口,
    WEB_PORT: 端口,
    WEB_HMR_PORT: 端口,
    // 后端地址
    BACKEND_URL: z.string(),
    // MCP 浏览器中转
    MCP_RELAY_ENABLED: z.enum(['true', 'false']).transform((值): boolean => 值 === 'true'),
    MCP_RELAY_URL: z.string(),
    // 系统用户
    DEFAULT_SYSTEM_USER: 非空字符串,
    DEFAULT_SYSTEM_PWD: z.string(),
    // 文件上传
    UPLOAD_MAX_FILE_SIZE: z.coerce.number().finite().positive(),
    // JWT
    DEFAULT_JWT_SECRET: z.string(),
    JWT_EXPIRES_IN: 非空字符串,
    // bcrypt
    BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(31),
  })
  .passthrough()

let 已加载环境变量: z.infer<typeof 环境变量模式> | null = null

function 校验中转配置(配置: z.infer<typeof 环境变量模式>): void {
  if (配置.MCP_RELAY_ENABLED === false) return
  if (配置.BUILD_TARGET !== 'pure-frontend') throw new Error('MCP 中转仅供纯前端模式使用')
  let 地址 = new URL(z.string().url().parse(配置.MCP_RELAY_URL))
  if (
    地址.protocol !== 'https:' &&
    (地址.protocol !== 'http:' || ['localhost', '127.0.0.1'].includes(地址.hostname) === false)
  ) {
    throw new Error('MCP 中转必须使用 HTTPS，本机开发可使用 HTTP')
  }
  if (地址.username !== '' || 地址.password !== '' || 地址.search !== '' || 地址.hash !== '' || 地址.pathname !== '/') {
    throw new Error('MCP 中转地址必须是无凭据、参数和路径的站点地址')
  }
}

export function 获得环境变量(): z.infer<typeof 环境变量模式> {
  if (已加载环境变量 === null) {
    let 解析结果 = getRawEnv(环境变量模式)
    校验中转配置(解析结果)
    已加载环境变量 = 解析结果
  }
  return 已加载环境变量
}
