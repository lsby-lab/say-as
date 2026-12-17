import { 项目标识 } from '../../../../app/meta-info'
import { 显示模态框 } from '../../../global/manager/modal-manager'
import { 创建元素 } from '../../../global/tools/create-element'
import { 主要按钮, 普通按钮 } from '../../general/base/base-button'
import { 创建图标 } from '../../general/base/icon'
import { 滚动容器 } from '../../general/base/scroll-container'

let 使用须知本地存储键 = `${项目标识}-notice-version`
let 当前使用须知版本 = '1'
let 当前首次弹窗任务: Promise<void> | null = null

let 须知条目列表: { 标题: string; 内容: string }[] = [
  {
    标题: '1. 纯本地运行，无后端服务器',
    内容: '本应用完全在您的浏览器本地运行（支持离线使用与本地版本留存），没有后台服务器。您的 API 密钥、模型配置、文风角色与参考例句等所有数据均仅保存在您自己的浏览器中，不会上传至应用服务器；仅在生成角色或例句时，相关请求会直接发送至您所配置的模型服务商。',
  },
  {
    标题: '2. 持续迭代与有限保证',
    内容: '应用仍在持续迭代完善中，升级前会自动备份并验证兼容性；但软件无法保证完全无故障或永久可用，涉及重要创作或生产使用时请自行核实并留档。',
  },
  {
    标题: '3. AI 生成内容仅供参考',
    内容: 'AI 自动生成的角色设定、风格参数、参考例句及 MCP 改写结果可能存在偏差、遗漏或幻觉，不构成专业建议。正式使用或发布前请自行审阅确认。',
  },
  {
    标题: '4. 本地数据保护与备份建议',
    内容: '清除站点数据、使用无痕模式、卸载浏览器或系统空间不足时浏览器自动回收存储，仍可能导致本地数据丢失。重要角色与配置建议定期通过「系统 → 关于 Say As → 维护与恢复」中的数据导出功能保存外部备份，请避免将单一浏览器作为唯一存储位置。',
  },
  {
    标题: '5. 导出本地独立运行版本',
    内容: '如果您需要脱离线上网站在本地单独运行，可前往「系统 → 关于 Say As → 下载离线版本」将当前版本打包为单文件独立运行程序，或在「维护与恢复」页面导出任意已缓存的历史版本。',
  },
]

export function 检查是否需要显示使用须知(): boolean {
  try {
    return window.localStorage.getItem(使用须知本地存储键) !== 当前使用须知版本
  } catch {
    return true
  }
}

export async function 检查并显示首次使用须知(): Promise<void> {
  if (检查是否需要显示使用须知() === false) return
  当前首次弹窗任务 ??= 显示使用须知弹窗(true).finally(() => {
    当前首次弹窗任务 = null
  })
  await 当前首次弹窗任务
}

function 记录已确认使用须知(): void {
  try {
    window.localStorage.setItem(使用须知本地存储键, 当前使用须知版本)
  } catch {
    // 忽略受限环境下的存储写入异常
  }
}

export function 创建使用须知按钮(): 普通按钮 {
  return new 普通按钮({
    文本: '使用须知',
    图标: 创建图标('info', 15),
    自动加载: false,
    点击处理函数: async (): Promise<void> => {
      await 显示使用须知弹窗(false)
    },
  })
}

export function 显示使用须知弹窗(首次进入: boolean): Promise<void> {
  return new Promise<void>((resolve) => {
    let 容器 = 创建元素('div', {
      style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-3)', minHeight: '0' },
    })

    let 导语 = 创建元素('p', {
      textContent: '欢迎使用 Say As。开始使用前，请仔细阅读以下免责提示与使用须知：',
      style: { margin: '0', fontSize: 'var(--字号-正文)', lineHeight: '1.6', color: 'var(--次要文字颜色)' },
    })
    容器.append(导语)

    let 列表滚动区 = new 滚动容器()
    列表滚动区.style.maxHeight = '52vh'
    列表滚动区.style.paddingRight = '4px'

    let 列表内容 = 创建元素('div', {
      style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-3)' },
      children: 须知条目列表.map((条目) =>
        创建元素('div', {
          style: { display: 'flex', flexDirection: 'column', gap: '4px' },
          children: [
            创建元素('div', {
              textContent: 条目.标题,
              style: { fontSize: 'var(--字号-正文)', fontWeight: '600', color: 'var(--文字颜色)' },
            }),
            创建元素('p', {
              textContent: 条目.内容,
              style: {
                margin: '0',
                paddingLeft: '12px',
                fontSize: '13px',
                lineHeight: '1.6',
                color: 'var(--次要文字颜色)',
              },
            }),
          ],
        }),
      ),
    })
    列表滚动区.append(列表内容)
    容器.append(列表滚动区)

    let 底部区域 = 创建元素('div', {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        paddingTop: 'var(--间距-3)',
        borderTop: '1px solid var(--边框颜色)',
      },
    })

    let 句柄 = 显示模态框(
      { 标题: '使用须知与免责提示', 可关闭: 首次进入 === false, 宽度: '560px', 关闭回调: (): void => resolve() },
      容器,
    )

    if (首次进入 === true) {
      let 勾选框 = 创建元素('input', {
        type: 'checkbox',
        style: { width: '16px', height: '16px', cursor: 'pointer', flexShrink: '0', accentColor: 'var(--主色调)' },
      })
      let 勾选行 = 创建元素('label', {
        style: {
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          fontSize: '13px',
          cursor: 'pointer',
          userSelect: 'none',
          color: 'var(--文字颜色)',
        },
        children: [
          勾选框,
          创建元素('span', { textContent: '我已阅读上述使用须知与免责提示，并理解和接受相关使用风险。' }),
        ],
      })

      let 确定按钮 = new 主要按钮({
        文本: '确认并继续',
        禁用: true,
        自动加载: false,
        点击处理函数: async (): Promise<void> => {
          if (勾选框.checked !== true) return
          记录已确认使用须知()
          await 句柄.关闭()
        },
      })
      确定按钮.style.width = '100%'

      勾选框.onchange = (): void => {
        确定按钮.设置禁用(勾选框.checked !== true)
      }

      底部区域.append(勾选行, 确定按钮)
    } else {
      let 提示 = 创建元素('div', {
        textContent: '您已确认过本须知，可随时关闭。',
        style: { fontSize: 'var(--字号-小)', color: 'var(--次要文字颜色)' },
      })
      let 关闭按钮 = new 普通按钮({
        文本: '我知道了',
        自动加载: false,
        点击处理函数: async (): Promise<void> => {
          await 句柄.关闭()
        },
      })
      关闭按钮.style.width = '100%'
      底部区域.append(提示, 关闭按钮)
    }

    容器.append(底部区域)
  })
}
