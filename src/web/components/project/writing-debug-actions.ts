import {
  取写作任务摘要,
  type 写作任务摘要,
  type 写作任务类型,
  type 写作动态,
} from '../../../model/writing/task/writing-task-contract'
import { 错误提示 } from '../../global/manager/toast-manager'
import { 普通按钮 } from '../general/base/base-button'
import { 请求执行自动演化, type 自动演化触发详情 } from './writing-auto-evolve-panel'
import { 写作代码编辑器组件 } from './writing-code-editor'
import { 执行确认并批量删除, 提取任务快照列表, 解析调试模型参数, type 演化快照 } from './writing-debug-config'
import {
  加载任务快照,
  合并任务动态快照,
  合并任务动态评审,
  请求启动命题生成,
  请求执行演化迭代,
} from './writing-debug-panels'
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
  taskType: 写作任务类型
  需求: string
  附加文本: string | null
  aiId: string
  模型参数: ReturnType<typeof 解析调试模型参数>
  生成按钮: 普通按钮
  完成时: (摘要: 写作任务摘要) => void
}): Promise<void> {
  选项.生成按钮.设置禁用(true)
  选项.生成按钮.设置文本('处理中...')
  try {
    let 摘要 = await 请求启动命题生成({
      taskType: 选项.taskType,
      aiId: 选项.aiId,
      modelParams: 选项.模型参数,
      request: 选项.需求,
      existingText: 选项.附加文本,
    })
    if (摘要 !== null) 选项.完成时(摘要)
  } finally {
    选项.生成按钮.设置禁用(false)
    选项.生成按钮.设置文本('生成初始命题')
  }
}

export async function 执行批量删除操作(选项: {
  多选节点表: Set<string>
  任务列表: 写作任务摘要[]
  任务快照表: Map<string, 演化快照[]>
  当前任务id: string | null
  清除当前选中: () => void
  更新任务列表: (列表: 写作任务摘要[]) => void
  完成后: () => void
}): Promise<void> {
  await 执行确认并批量删除({
    多选节点表: 选项.多选节点表,
    移除任务: (tid): void => {
      选项.更新任务列表(选项.任务列表.filter((t) => t.id !== tid))
      选项.任务快照表.delete(tid)
      if (选项.当前任务id === tid) 选项.清除当前选中()
    },
    更新任务快照: (tid, 快照们): void => {
      选项.任务快照表.set(tid, 快照们)
    },
    完成后: 选项.完成后,
  })
}

export function 处理调试动态消息(选项: {
  动态: 写作动态
  任务快照表: Map<string, 演化快照[]>
  展开任务表: Set<string>
  折叠快照表: Set<string>
  当前任务id: string | null
  任务列表: 写作任务摘要[]
  打开快照: (任务id: string, 快照id: string) => void
  删除任务: (任务id: string) => void
  更新任务列表: (列表: 写作任务摘要[]) => void
  渲染文件树: () => void
  渲染底部: () => void
  报错: (msg: string) => void
}): void {
  let { 动态 } = 选项
  if (动态.newMessages.some((m) => m.说明 === '删除任务')) {
    选项.删除任务(动态.task.id)
    return
  }
  选项.更新任务列表([取写作任务摘要(动态.task), ...选项.任务列表.filter((x) => x.id !== 动态.task.id)])
  let 评审消息 = 动态.newMessages.filter((m) => m.节点 === '评审会话' && m.角色 === '系统')
  let 快照消息 = 动态.newMessages.filter((m) => m.说明 !== '自动推演日志' && m.节点 !== '评审会话')
  if (快照消息.length > 0 || 评审消息.length > 0) {
    if (选项.任务快照表.has(动态.task.id) === false) {
      void 加载任务快照(动态.task.id, 选项.任务快照表).then((最新) => {
        if (最新 === undefined) return
        选项.展开任务表.add(动态.task.id)
        if (动态.task.id === 选项.当前任务id || 选项.当前任务id === null) 选项.打开快照(动态.task.id, 最新.id)
        else 选项.渲染文件树()
      })
      return
    }
    if (合并任务动态评审(选项.任务快照表, 动态.task.id, 评审消息) === true && 动态.task.id === 选项.当前任务id) {
      选项.渲染底部()
    }
    if (快照消息.length > 0) {
      let 最新 = 合并任务动态快照(选项.任务快照表, 动态.task.id, 提取任务快照列表(动态.task, 快照消息))
      if (最新 !== null) {
        if (最新.parentId !== null) 选项.折叠快照表.delete(最新.parentId)
        选项.展开任务表.add(动态.task.id)
        if (动态.task.id === 选项.当前任务id || 选项.当前任务id === null) 选项.打开快照(动态.task.id, 最新.id)
      }
    }
    选项.渲染文件树()
    return
  }
  if (动态.task.status === '成功' && (选项.任务快照表.get(动态.task.id)?.length ?? 0) === 0) {
    void 加载任务快照(动态.task.id, 选项.任务快照表).then((最新) => {
      if (最新 === undefined) return
      选项.展开任务表.add(动态.task.id)
      if (动态.task.id === 选项.当前任务id || 选项.当前任务id === null) 选项.打开快照(动态.task.id, 最新.id)
    })
  } else if (动态.task.id === 选项.当前任务id && 动态.task.status === '失败' && 动态.task.error !== null) {
    选项.报错(动态.task.error)
  }
  选项.渲染文件树()
}
