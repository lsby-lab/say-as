export type 常用服务商 = {
  名称: string
  url: string
  model: string
  models: string[]
  apikeyUrl?: string
  浏览器兼容说明: string
}

export let 常用服务商列表: 常用服务商[] = [
  {
    名称: 'OpenAI',
    浏览器兼容说明: '',
    url: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1', 'o4-mini'],
    apikeyUrl: 'https://platform.openai.com/api-keys',
  },
  {
    名称: 'DeepSeek',
    浏览器兼容说明: '',
    url: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    apikeyUrl: 'https://platform.deepseek.com/api_keys',
  },
  {
    名称: '阿里通义',
    浏览器兼容说明: '',
    url: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-plus',
    models: ['qwen-plus', 'qwen-max', 'qwen-turbo', 'qwen-long'],
    apikeyUrl: 'https://bailian.console.aliyun.com/cn-beijing?tab=model#/api-key',
  },
  {
    名称: '小米 MiMo',
    浏览器兼容说明: '',
    url: 'https://api.xiaomimimo.com/v1',
    model: 'mimo-v2.5-pro',
    models: ['mimo-v2.5', 'mimo-v2.5-pro'],
    apikeyUrl: 'https://platform.xiaomimimo.com/console/api-keys',
  },
  {
    名称: '硅基流动',
    浏览器兼容说明: '纯网页模式可能受浏览器跨域（CORS）限制',
    url: 'https://api.siliconflow.cn/v1',
    model: 'deepseek-ai/DeepSeek-V3',
    models: [
      'deepseek-ai/DeepSeek-V3',
      'deepseek-ai/DeepSeek-R1',
      'Qwen/Qwen2.5-72B-Instruct',
      'Pro/deepseek-ai/DeepSeek-V3',
      'Pro/deepseek-ai/DeepSeek-R1',
    ],
    apikeyUrl: 'https://cloud.siliconflow.cn/account/ak',
  },
  {
    名称: '智谱',
    浏览器兼容说明: '纯网页模式可能受浏览器跨域（CORS）限制',
    url: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4-flash',
    models: ['glm-4-plus', 'glm-4-flash', 'glm-4-flashx', 'glm-4.6v-flash'],
    apikeyUrl: 'https://bigmodel.cn/apikey/platform',
  },
  {
    名称: '月之暗面',
    浏览器兼容说明: '纯网页模式可能受浏览器跨域（CORS）限制',
    url: 'https://api.moonshot.cn/v1',
    model: 'moonshot-v1-32k',
    models: ['moonshot-v1-8k', 'moonshot-v1-32k', 'moonshot-v1-128k'],
    apikeyUrl: 'https://platform.moonshot.cn/console/api-keys',
  },
  {
    名称: 'Kimi Code',
    浏览器兼容说明: '纯网页模式可能受浏览器跨域（CORS）限制',
    url: 'https://api.kimi.com/coding/v1',
    model: 'kimi-for-coding',
    models: ['kimi-for-coding'],
    apikeyUrl: 'https://www.kimi.com/code/console',
  },
  {
    名称: '本地 (Ollama)',
    浏览器兼容说明: '需在本地 Ollama 开启 CORS 允许当前页面域名',
    url: 'http://127.0.0.1:11434/v1',
    model: '',
    models: [],
  },
]

export function 按地址查找服务商(地址: string): 常用服务商 | undefined {
  let 规范化 = 地址.trim().replace(/\/+$/u, '')
  return 常用服务商列表.find((项): boolean => 项.url === 规范化)
}
