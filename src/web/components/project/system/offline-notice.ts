import { 项目标识 } from '../../../../app/meta-info'
import { 显示对话框, 显示确认对话框 } from '../../../global/manager/dialog-manager'
import { 离线管理器 } from '../../../global/manager/offline-manager'
import { 错误提示 } from '../../../global/manager/toast-manager'
import { 普通按钮 } from '../../general/base/base-button'
import { 创建图标 } from '../../general/base/icon'

let 旧版本清理提示存储键 = `${项目标识}-offline-cleanup-prompted-version`
let 忽略更新版本存储键 = `${项目标识}-offline-dismissed-update-version`

export type 可用更新信息 = { 当前版本: string; 最新版本: string; 本地最高版本: string }

let 更新检查缓存: Promise<可用更新信息 | undefined> | undefined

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
    window.localStorage.removeItem(忽略更新版本存储键)
  } catch {
    // 忽略受限环境下的存储异常
  }
}

export function 获取可用更新信息(): Promise<可用更新信息 | undefined> {
  更新检查缓存 ??= (async (): Promise<可用更新信息 | undefined> => {
    try {
      let 状态 = await 离线管理器.查询状态()
      if (状态.启用 === false || 状态.已安装 === false) return undefined
      let 检查结果 = await 离线管理器.检查更新()
      if (检查结果 === undefined || 检查结果.有新版本 === false) return undefined
      return { 当前版本: 状态.当前版本, 最新版本: 检查结果.最新版本, 本地最高版本: 检查结果.本地最高版本 }
    } catch {
      // 离线或网络异常时静默跳过，不打扰主页面正常使用
      return undefined
    }
  })()
  return 更新检查缓存
}

export async function 弹出版本升级确认框(信息: 可用更新信息): Promise<void> {
  try {
    let 确认 = await 显示确认对话框(`发现新版本 ${信息.最新版本}（当前版本：${信息.当前版本}）。是否立即更新？`)
    if (确认 === true) {
      await 离线管理器.升级({ 空数据库: false })
      return
    }
    写入存储(忽略更新版本存储键, 信息.最新版本)
  } catch (错误: unknown) {
    错误提示(`发起更新失败：${错误 instanceof Error ? 错误.message : String(错误)}`)
  }
}

export async function 检查并首次弹窗提示更新(): Promise<void> {
  let 信息 = await 获取可用更新信息()
  if (信息 === undefined) return
  if (读取存储(忽略更新版本存储键) === 信息.最新版本) return
  await 弹出版本升级确认框(信息)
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

export function 创建版本升级按钮(): 普通按钮 {
  let 升级信息: 可用更新信息 | undefined
  let 升级按钮 = new 普通按钮({
    图标: 创建图标('arrow-up', 15),
    自动加载: false,
    元素样式: { width: 'var(--控件高度)', padding: '0', color: 'var(--次要文字颜色)' },
    点击处理函数: async (): Promise<void> => {
      if (升级信息 !== undefined) await 弹出版本升级确认框(升级信息)
    },
  })
  升级按钮.style.display = 'none'
  void 获取可用更新信息().then((信息): void => {
    if (信息 === undefined) return
    升级信息 = 信息
    升级按钮.title = `发现新版本 ${信息.最新版本}，点击升级`
    升级按钮.setAttribute('aria-label', `发现新版本 ${信息.最新版本}，点击升级`)
    升级按钮.style.display = ''
  })
  return 升级按钮
}
