import { 项目标识 } from '../../../../app/meta-info'
import { 显示对话框 } from '../../../global/manager/dialog-manager'
import { 离线管理器, type 更新检查结果 } from '../../../global/manager/offline-manager'
import { 错误提示 } from '../../../global/manager/toast-manager'
import { 普通按钮 } from '../../general/base/base-button'
import { 创建图标 } from '../../general/base/icon'

let 旧版本清理提示存储键 = `${项目标识}-offline-cleanup-prompted-version`

function 读取存储(键: string): string | null {
  try {
    return window.localStorage.getItem(键)
  } catch {
    return null
  }
}

function 写入存储(键: string, 值: string): void {
  try {
    window.localStorage.setItem(键, 值)
  } catch {
    // 忽略受限环境下的存储写入异常
  }
}

export function 重置离线提示记录(): void {
  try {
    window.localStorage.removeItem(旧版本清理提示存储键)
  } catch {
    // 忽略受限环境下的存储异常
  }
}

export async function 检查并提示清理旧版本(): Promise<void> {
  try {
    let 状态 = await 离线管理器.查询状态()
    if (状态.启用 === false || 状态.已安装 === false) return
    if (读取存储(旧版本清理提示存储键) === 状态.当前版本) return

    let 列表 = await 离线管理器.列出版本与槽()
    写入存储(旧版本清理提示存储键, 状态.当前版本)
    if (列表.版本.length <= 1 && 列表.槽.length <= 1) return

    await 显示对话框(
      `已成功升级到 ${状态.当前版本}！\n\n旧版本仍保留在本地，以便需要时恢复。确认新版本使用正常后，可在「系统 → 关于 Say As」中管理或清理旧版本。`,
    )
  } catch (错误: unknown) {
    错误提示(`检查旧版本提示失败：${错误 instanceof Error ? 错误.message : String(错误)}`)
  }
}

export function 创建版本升级按钮(): { 按钮: 普通按钮; 销毁: () => void } {
  let 升级按钮 = new 普通按钮({
    图标: 创建图标('arrow-up', 15),
    元素样式: { width: 'var(--控件高度)', padding: '0', color: 'var(--次要文字颜色)' },
    点击处理函数: async (): Promise<void> => {
      try {
        let 检查结果 = await 离线管理器.检查更新()
        if (检查结果 === undefined || 检查结果.有新版本 === false) return
        await 离线管理器.确认并升级(检查结果.最新版本)
      } catch (错误: unknown) {
        错误提示(`发起更新失败：${错误 instanceof Error ? 错误.message : String(错误)}`)
      }
    },
  })
  升级按钮.style.display = 'none'
  let 取消监听 = 离线管理器.监听更新检查结果((结果: 更新检查结果 | undefined): void => {
    if (结果 === undefined || 结果.有新版本 === false) {
      升级按钮.style.display = 'none'
      return
    }
    升级按钮.title = `发现新版本 ${结果.最新版本}，点击升级`
    升级按钮.setAttribute('aria-label', `发现新版本 ${结果.最新版本}，点击升级`)
    升级按钮.style.display = ''
  })
  return { 按钮: 升级按钮, 销毁: 取消监听 }
}
