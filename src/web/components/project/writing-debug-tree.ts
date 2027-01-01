import type { 写作任务摘要 } from '../../../model/writing/task/writing-task-contract'
import { API管理器 } from '../../global/manager/api-manager'
import { 显示确认对话框 } from '../../global/manager/dialog-manager'
import { 信息提示, 错误提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 提取任务快照列表, type 演化快照 } from './writing-debug-config'

export async function 执行确认并批量删除(选项: {
  多选节点表: Set<string>
  移除任务: (tid: string) => void
  更新任务快照: (tid: string, 快照们: 演化快照[]) => void
  完成后: () => void
}): Promise<void> {
  if (选项.多选节点表.size === 0) return
  if ((await 显示确认对话框(`确定删除选中的 ${String(选项.多选节点表.size)} 项吗？`)) === false) return
  await 执行批量删除节点({
    选中键: 选项.多选节点表,
    移除任务: 选项.移除任务,
    刷新任务: async (tid): Promise<void> => {
      let res = await API管理器.请求postJson('/api/project/writing-debug/get', { taskId: tid })
      if (res.status === 'success') 选项.更新任务快照(tid, 提取任务快照列表(res.data.task, res.data.messages))
    },
    报错: (msg): void => 错误提示(msg),
  })
  选项.多选节点表.clear()
  选项.完成后()
  信息提示('删除完成')
}

export function 计算点击后多选(选项: {
  键: string
  事件: MouseEvent
  多选节点表: Set<string>
  锚点: string | null
  可见键: () => string[]
}): { 锚点: string; 需要打开: boolean } {
  let { 键, 事件, 多选节点表 } = 选项
  if (事件.ctrlKey === true || 事件.metaKey === true) {
    if (多选节点表.has(键)) 多选节点表.delete(键)
    else 多选节点表.add(键)
    return { 锚点: 键, 需要打开: false }
  }
  if (事件.shiftKey === true) {
    let 区间 = 计算范围多选(选项.可见键(), 选项.锚点, 键)
    多选节点表.clear()
    for (let 项 of 区间) 多选节点表.add(项)
    return { 锚点: 选项.锚点 ?? 键, 需要打开: false }
  }
  多选节点表.clear()
  多选节点表.add(键)
  return { 锚点: 键, 需要打开: true }
}

export function 展示树右键菜单(
  菜单: HTMLElement,
  事件: MouseEvent,
  数量: number,
  点击复制ID: () => void,
  点击删除: () => void,
): void {
  let 复制按钮 = 创建元素('button', {
    type: 'button',
    className: 'ctx-item',
    textContent: '复制 ID',
    onclick: (): void => {
      菜单.dataset['hidden'] = 'true'
      点击复制ID()
    },
  })
  let 删按钮 = 创建元素('button', {
    type: 'button',
    className: 'ctx-item',
    textContent: `删除选中项 (${String(数量)})`,
    onclick: (): void => {
      菜单.dataset['hidden'] = 'true'
      点击删除()
    },
  })
  删按钮.dataset['danger'] = 'true'
  菜单.replaceChildren(复制按钮, 删按钮)
  菜单.style.left = `${String(Math.min(事件.clientX, window.innerWidth - 170))}px`
  菜单.style.top = `${String(Math.min(事件.clientY, window.innerHeight - 80))}px`
  菜单.dataset['hidden'] = 'false'
}

export async function 执行批量删除节点(选项: {
  选中键: ReadonlySet<string>
  刷新任务: (tid: string) => Promise<void>
  移除任务: (tid: string) => void
  报错: (msg: string) => void
}): Promise<void> {
  let 待删任务 = new Set<string>()
  let 快照分组 = new Map<string, string[]>()
  for (let 键 of 选项.选中键) {
    if (键.startsWith('task:')) 待删任务.add(键.slice(5))
    else if (键.startsWith('snap:')) {
      let [, tid, sid] = 键.split(':')
      if (tid !== undefined && sid !== undefined) {
        let 列表 = 快照分组.get(tid) ?? []
        列表.push(sid)
        快照分组.set(tid, 列表)
      }
    }
  }
  for (let tid of 待删任务) {
    let r = await API管理器.请求postJson('/api/project/writing-debug/delete', { taskId: tid })
    if (r.status === 'success') 选项.移除任务(tid)
    else 选项.报错(r.data)
  }
  for (let [tid, sids] of 快照分组.entries()) {
    if (待删任务.has(tid)) continue
    let r = await API管理器.请求postJson('/api/project/writing-debug/delete-snapshots', {
      taskId: tid,
      snapshotIds: sids,
    })
    if (r.status === 'success') await 选项.刷新任务(tid)
    else 选项.报错(r.data)
  }
}

export function 计算范围多选(可见键: readonly string[], 锚点: string | null, 当前键: string): Set<string> {
  if (锚点 === null) return new Set([当前键])
  let 起点 = 可见键.indexOf(锚点)
  let 终点 = 可见键.indexOf(当前键)
  if (起点 < 0 || 终点 < 0) return new Set([当前键])
  let [小, 大] = 起点 <= 终点 ? [起点, 终点] : [终点, 起点]
  return new Set(可见键.slice(小, 大 + 1))
}

export function 收集可见树节点键(
  任务列表: readonly 写作任务摘要[],
  展开任务表: ReadonlySet<string>,
  任务快照表: ReadonlyMap<string, readonly 演化快照[]>,
  折叠快照表: ReadonlySet<string>,
): string[] {
  let 结果: string[] = []
  let 收集快照 = (任务id: string, 快照: 演化快照, 全部: readonly 演化快照[]): void => {
    结果.push(`snap:${任务id}:${快照.id}`)
    if (折叠快照表.has(快照.id)) return
    for (let 子项 of 全部.filter((项) => 项.parentId === 快照.id)) {
      收集快照(任务id, 子项, 全部)
    }
  }
  for (let 任务 of 任务列表) {
    结果.push(`task:${任务.id}`)
    if (展开任务表.has(任务.id) === false) continue
    let 快照们 = 任务快照表.get(任务.id) ?? []
    let 已有id = new Set(快照们.map((s) => s.id))
    for (let 根 of 快照们.filter((s) => s.parentId === null || 已有id.has(s.parentId) === false)) {
      收集快照(任务.id, 根, 快照们)
    }
  }
  return 结果
}

function 渲染快照子树(
  任务id: string,
  快照: 演化快照,
  全部快照: readonly 演化快照[],
  当前快照id: string | null,
  折叠快照表: ReadonlySet<string>,
  多选节点表: ReadonlySet<string>,
  点击快照: (快照id: string, 事件: MouseEvent) => void,
  切换快照折叠: (快照id: string) => void,
  右键节点: (键: string, 事件: MouseEvent) => void,
): HTMLElement {
  let 子快照们 = 全部快照.filter((项) => 项.parentId === 快照.id)
  let 有子节点 = 子快照们.length > 0
  let 已折叠 = 折叠快照表.has(快照.id)
  let 节点键 = `snap:${任务id}:${快照.id}`

  let 箭头 = 创建元素('span', {
    className: 'tree-meta',
    textContent: 有子节点 ? (已折叠 ? '>' : 'v') : '-',
    style: 有子节点 ? { padding: '0 4px' } : {},
    ...(有子节点
      ? {
          onclick: (事件: MouseEvent): void => {
            事件.stopPropagation()
            切换快照折叠(快照.id)
          },
        }
      : {}),
  })

  let 评审节点 =
    快照.evalInfo === undefined
      ? []
      : [
          ((评审): HTMLElement => {
            let 文本 =
              评审.action === '回退'
                ? `退·${String(评审.score)}`
                : 评审.action === '初始评估'
                  ? `初·${String(评审.score)}`
                  : `${String(评审.score)}分`
            let 徽章 = 创建元素('span', { className: 'tree-score', textContent: 文本 })
            徽章.dataset['action'] = 评审.action
            return 徽章
          })(快照.evalInfo),
        ]

  let 文件行 = 创建元素('button', {
    type: 'button',
    className: 'tree-row',
    onclick: (事件: MouseEvent): void => 点击快照(快照.id, 事件),
    oncontextmenu: (事件: MouseEvent): void => 右键节点(节点键, 事件),
    children: [
      箭头,
      创建元素('span', { className: 'tree-label', textContent: 快照.标签 }),
      ...评审节点,
      创建元素('span', { className: 'tree-meta', textContent: `${String(快照.items.length)}` }),
    ],
  })
  文件行.dataset['selected'] = String(快照.id === 当前快照id)
  文件行.dataset['multiSelected'] = String(多选节点表.size > 1 && 多选节点表.has(节点键))

  if (有子节点 === false || 已折叠 === true) return 文件行
  return 创建元素('div', {
    className: 'tree-folder',
    children: [
      文件行,
      创建元素('div', {
        className: 'tree-children',
        children: 子快照们.map((子项) =>
          渲染快照子树(任务id, 子项, 全部快照, 当前快照id, 折叠快照表, 多选节点表, 点击快照, 切换快照折叠, 右键节点),
        ),
      }),
    ],
  })
}

export function 创建文件树文件夹节点(选项: {
  任务: 写作任务摘要
  展开: boolean
  快照们: readonly 演化快照[]
  选中任务: boolean
  当前快照id: string | null
  折叠快照表: ReadonlySet<string>
  多选节点表: ReadonlySet<string>
  点击任务: (事件: MouseEvent) => void
  切换任务折叠: () => void
  点击快照: (快照id: string, 事件: MouseEvent) => void
  切换快照折叠: (快照id: string) => void
  右键节点: (键: string, 事件: MouseEvent) => void
}): HTMLElement {
  let 任务键 = `task:${选项.任务.id}`
  let 文件夹行 = 创建元素('button', {
    type: 'button',
    className: 'tree-row',
    onclick: (事件: MouseEvent): void => 选项.点击任务(事件),
    oncontextmenu: (事件: MouseEvent): void => 选项.右键节点(任务键, 事件),
    children: [
      创建元素('span', {
        className: 'tree-meta',
        style: { padding: '0 4px' },
        textContent: 选项.展开 ? 'v' : '>',
        onclick: (事件: MouseEvent): void => {
          事件.stopPropagation()
          选项.切换任务折叠()
        },
      }),
      创建元素('span', { className: 'tree-label', textContent: 选项.任务.request }),
      创建元素('span', { className: 'tree-meta', textContent: 选项.任务.status }),
    ],
  })
  文件夹行.dataset['selected'] = String(选项.选中任务 && 选项.当前快照id === null)
  文件夹行.dataset['multiSelected'] = String(选项.多选节点表.size > 1 && 选项.多选节点表.has(任务键))

  let 已有id = new Set<string>(选项.快照们.map((项) => 项.id))
  let 根快照们 = 选项.快照们.filter((项) => 项.parentId === null || 已有id.has(项.parentId) === false)

  let 子列表 =
    选项.展开 === false
      ? []
      : [
          创建元素('div', {
            className: 'tree-children',
            children: 根快照们.map((根) =>
              渲染快照子树(
                选项.任务.id,
                根,
                选项.快照们,
                选项.当前快照id,
                选项.折叠快照表,
                选项.多选节点表,
                选项.点击快照,
                选项.切换快照折叠,
                选项.右键节点,
              ),
            ),
          }),
        ]

  return 创建元素('div', { className: 'tree-folder', children: [文件夹行, ...子列表] })
}
