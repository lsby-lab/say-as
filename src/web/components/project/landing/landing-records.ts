type 公安备案配置 = { 编号: string; 链接: string }

export type 域名备案配置 = { 根域名: string; ICP备案编号: string; 公安备案: 公安备案配置 | null }

let 域名备案配置列表: 域名备案配置[] = [
  {
    根域名: 'hbybyyang.cn',
    ICP备案编号: '新ICP备2026003876号-1',
    公安备案: {
      编号: '新公网安备65010402002238号',
      链接: 'https://beian.mps.gov.cn/#/query/webSearch?code=65010402002238',
    },
  },
  {
    根域名: 'nuggetprotocol.site',
    ICP备案编号: '苏ICP备2026017024号-3',
    公安备案: {
      编号: '苏公网安备32100302011687号',
      链接: 'https://beian.mps.gov.cn/#/query/webSearch?code=32100302011687',
    },
  },
]

export function 查找域名备案配置(主机名: string): 域名备案配置 {
  let 规范主机名 = 主机名.toLowerCase().replace(/\.$/u, '')
  for (let 配置 of 域名备案配置列表) {
    if (规范主机名 === 配置.根域名 || 规范主机名.endsWith(`.${配置.根域名}`)) return 配置
  }
  let 默认配置 = 域名备案配置列表[0]
  if (默认配置 === undefined) throw new Error('意外的空值')
  return 默认配置
}
