import { type 写作任务摘要 } from '../../../model/writing/task/writing-task-contract'
import { 错误提示 } from '../../global/manager/toast-manager'
import { 普通按钮 } from '../general/base/base-button'
import { 请求执行自动演化, type 自动演化触发详情 } from './writing-auto-evolve-panel'
import { 写作代码编辑器组件 } from './writing-code-editor'
import { 解析调试模型参数, type 演化快照 } from './writing-debug-config'
import { 请求启动命题生成, 请求执行演化迭代 } from './writing-debug-panels'
import { 写作右侧演化面板组件, type 演化触发详情 } from './writing-right-panel'

export function 读取演化前置参数(选项: {
  代码编辑器: 写作代码编辑器组件
  当前任务id: string | null
  任务列表: readonly 写作任务摘要[]
  需求输入: HTMLTextAreaElement
  安全读取模型参数: () => ReturnType<typeof 解析调试模型参数> | null
}): {
  数组: ReturnType<写作代码编辑器组件['获取数组']>
  需求: string
  模型参数: ReturnType<typeof 解析调试模型参数>
} | null {
  if (选项.代码编辑器.校验当前代码合法() === false) {
    错误提示('编辑器里的 JSON 数组格式有误，请先修正')
    return null
  }
  let 数组 = 选项.代码编辑器.获取数组()
  if (数组.length === 0) {
    错误提示('当前数组为空')
    return null
  }
  let 需求 = (选项.任务列表.find((项) => 项.id === 选项.当前任务id)?.request ?? 选项.需求输入.value).trim()
  if (需求 === '') {
    错误提示('请先选择或新建一个任务')
    return null
  }
  let 模型参数 = 选项.安全读取模型参数()
  return 模型参数 === null ? null : { 数组, 需求, 模型参数 }
}

export async function 执行单步演化操作(选项: {
  详情: 演化触发详情
  前置: NonNullable<ReturnType<typeof 读取演化前置参数>>
  当前任务id: string | null
  当前快照id: string | null
  aiId: string
  右侧面板: 写作右侧演化面板组件
  任务快照表: Map<string, 演化快照[]>
  折叠快照表: Set<string>
  展开任务表: Set<string>
  打开快照: (任务id: string, 快照id: string) => void
}): Promise<void> {
  选项.右侧面板.设置演化中(true)
  try {
    let 已有 = 选项.当前任务id === null ? [] : (选项.任务快照表.get(选项.当前任务id) ?? [])
    let 新快照 = await 请求执行演化迭代({
      taskId: 选项.当前任务id,
      parentSnapshotId: 选项.当前快照id,
      aiId: 选项.aiId,
      modelParams: 选项.前置.模型参数,
      request: 选项.前置.需求,
      items: 选项.前置.数组,
      已有数量: 已有.length,
      ...选项.详情,
    })
    if (新快照 !== null && 选项.当前任务id !== null) {
      if (选项.当前快照id !== null) 选项.折叠快照表.delete(选项.当前快照id)
      选项.任务快照表.set(选项.当前任务id, [...已有, 新快照])
      选项.展开任务表.add(选项.当前任务id)
      选项.打开快照(选项.当前任务id, 新快照.id)
    }
  } finally {
    选项.右侧面板.设置演化中(false)
  }
}

export async function 执行自动演化操作(选项: {
  详情: 自动演化触发详情
  前置: NonNullable<ReturnType<typeof 读取演化前置参数>>
  当前任务id: string | null
  当前快照id: string | null
  aiId: string
  右侧面板: 写作右侧演化面板组件
  刷新任务与树: (任务id: string) => Promise<void>
  打开快照: (任务id: string, 快照id: string) => void
}): Promise<void> {
  选项.右侧面板.设置自动演化中(true)
  try {
    let 结果 = await 请求执行自动演化({
      taskId: 选项.当前任务id,
      parentSnapshotId: 选项.当前快照id,
      aiId: 选项.aiId,
      modelParams: 选项.前置.模型参数,
      request: 选项.前置.需求,
      items: 选项.前置.数组,
      ...选项.详情,
    })
    if (结果 === null) return
    if (选项.当前任务id !== null) await 选项.刷新任务与树(选项.当前任务id)
    选项.右侧面板.显示自动推演结果(结果)
    if (结果.bestSnapshotId !== null && 选项.当前任务id !== null) {
      选项.打开快照(选项.当前任务id, 结果.bestSnapshotId)
    }
  } finally {
    选项.右侧面板.设置自动演化中(false)
  }
}

export async function 执行生成初始命题操作(选项: {
  需求: string
  aiId: string
  模型参数: ReturnType<typeof 解析调试模型参数>
  生成按钮: 普通按钮
  完成时: (摘要: 写作任务摘要) => void
}): Promise<void> {
  选项.生成按钮.设置禁用(true)
  选项.生成按钮.设置文本('生成中...')
  try {
    let 摘要 = await 请求启动命题生成({ aiId: 选项.aiId, modelParams: 选项.模型参数, request: 选项.需求 })
    if (摘要 !== null) 选项.完成时(摘要)
  } finally {
    选项.生成按钮.设置禁用(false)
    选项.生成按钮.设置文本('生成初始命题')
  }
}
