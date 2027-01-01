import type { 写作任务摘要 } from '../../../model/writing/task/writing-task-contract'
import { 创建元素 } from '../../global/tools/create-element'
import { 拍平数组为预览, type 任务元数据, type 演化快照, type 演化数组项 } from './writing-debug-config'

export type 底部视图 = '操作会话' | '评审会话' | '演化流程'

function 尝试解析操作回复(文本: string): { 头部信息: string[]; 结果文本: string; 块数: number } | null {
  try {
    let 解析 = JSON.parse(文本) as Record<string, unknown>
    if (Array.isArray(解析['结果数组']) === false) return null
    let 头部信息: string[] = []
    if (typeof 解析['mode'] === 'string') 头部信息.push(`演化动作：${解析['mode']}`)
    if (typeof 解析['theoryHint'] === 'string') 头部信息.push(`选用理论：${解析['theoryHint']}`)
    if (typeof 解析['instruction'] === 'string' && 解析['instruction'].trim() !== '') {
      头部信息.push(`操作说明：${解析['instruction']}`)
    }
    let 结果文本 = JSON.stringify(解析['结果数组'], null, 2)
    return { 头部信息, 结果文本, 块数: 解析['结果数组'].length }
  } catch {
    return null
  }
}

function 渲染带长文折叠内容(文本: string, 整段可折叠: boolean): HTMLElement[] {
  if (整段可折叠 === true) {
    let 拆解 = 尝试解析操作回复(文本)
    if (拆解 !== null && (拆解.头部信息.length > 0 || 拆解.结果文本.length > 260)) {
      let 节点们: HTMLElement[] = 拆解.头部信息.map((行) =>
        创建元素('div', { style: { marginBottom: '4px' }, textContent: 行 }),
      )
      节点们.push(
        创建元素('details', {
          style: { marginTop: 拆解.头部信息.length > 0 ? '6px' : '0', color: 'var(--次要文字颜色)' },
          children: [
            创建元素('summary', {
              textContent: `结果数组（共 ${String(拆解.块数)} 块，约 ${String(拆解.结果文本.length)} 字，点击展开）`,
              style: { cursor: 'pointer', color: 'var(--文字颜色)' },
            }),
            创建元素('div', { style: { marginTop: '6px' }, textContent: 拆解.结果文本 }),
          ],
        }),
      )
      return 节点们
    }
    if (文本.length > 260) {
      return [
        创建元素('details', {
          style: { color: 'var(--次要文字颜色)' },
          children: [
            创建元素('summary', {
              textContent: `完整返回内容（约 ${String(文本.length)} 字，点击展开）`,
              style: { cursor: 'pointer', color: 'var(--文字颜色)' },
            }),
            创建元素('div', { style: { marginTop: '6px' }, textContent: 文本 }),
          ],
        }),
      ]
    }
  }
  let 标记们 = ['当前数据（完整 JSON 数组）：\n', '当前完整结构：\n', '当前文章（共 ', '附加文本：\n']
  let 分段 = 文本.split('\n\n')
  let 结果: HTMLElement[] = []
  let 跳过索引 = -1
  for (let i = 0; i < 分段.length; i++) {
    if (i <= 跳过索引) continue
    let 段 = 分段[i] ?? ''
    let 命中 = 标记们.find((m) => 段.startsWith(m))
    if (命中 === undefined) {
      结果.push(创建元素('div', { style: { marginBottom: '6px' }, textContent: 段 }))
      continue
    }
    let 合并块 = [段]
    if (命中 === '当前文章（共 ') {
      while (i + 1 < 分段.length) {
        let 下一段 = 分段[i + 1] ?? ''
        if (下一段.startsWith('【') || 下一段.startsWith('请严格')) break
        i++
        合并块.push(下一段)
      }
      跳过索引 = i
    }
    let 完整段 = 合并块.join('\n\n')
    let 首行 = 完整段.split('\n')[0] ?? 命中
    结果.push(
      创建元素('details', {
        style: { margin: '6px 0', color: 'var(--次要文字颜色)' },
        children: [
          创建元素('summary', {
            textContent: `${首行}（约 ${String(完整段.length)} 字，点击展开）`,
            style: { cursor: 'pointer', color: 'var(--文字颜色)' },
          }),
          创建元素('div', { style: { marginTop: '6px' }, textContent: 完整段 }),
        ],
      }),
    )
  }
  return 结果
}

export function 创建对比块视图(
  左标题: string,
  左内容: string,
  右标题: string,
  右内容: string,
  折叠右整段 = false,
): HTMLElement {
  let 块 = (标题: string, 内容: string, 折叠整段: boolean): HTMLElement =>
    创建元素('div', {
      className: 'diff-block',
      children: [
        创建元素('div', { className: 'diff-label', textContent: 标题 }),
        ...渲染带长文折叠内容(内容, 折叠整段),
      ],
    })
  return 创建元素('div', {
    className: 'diff-box',
    children: [块(左标题, 左内容, false), 块(右标题, 右内容, 折叠右整段)],
  })
}

export function 创建底部Tab栏(按钮表: Map<底部视图, HTMLButtonElement>, 切换: (视图: 底部视图) => void): HTMLElement {
  return 创建元素('div', {
    className: 'pane-tabs',
    children: (['操作会话', '评审会话', '演化流程'] as const).map((视图) => {
      let 按钮 = 创建元素('button', {
        type: 'button',
        className: 'pane-tab',
        textContent: 视图,
        onclick: (): void => 切换(视图),
      })
      按钮表.set(视图, 按钮)
      return 按钮
    }),
  })
}

function 追溯节点链(当前快照: 演化快照, 全部快照: readonly 演化快照[]): 演化快照[] {
  let 链路: 演化快照[] = []
  let 已访问 = new Set<string>()
  let 游标: 演化快照 | undefined = 当前快照
  while (游标 !== undefined && 已访问.has(游标.id) === false) {
    已访问.add(游标.id)
    链路.unshift(游标)
    let 父id: string | null = 游标.parentId
    游标 = 父id === null ? undefined : 全部快照.find((s) => s.id === 父id)
  }
  return 链路
}

function 追溯完整会话链(当前快照: 演化快照, 全部快照: readonly 演化快照[]): 演化快照[] {
  let 主链 = 追溯节点链(当前快照, 全部快照)
  let 下标表 = new Map(全部快照.map((s, i) => [s.id, i]))
  let 完整链: 演化快照[] = []
  for (let i = 0; i < 主链.length; i++) {
    let 节点 = 主链[i]
    if (节点 === undefined) continue
    完整链.push(节点)
    let 下一主节点 = 主链[i + 1]
    if (下一主节点 === undefined) continue
    let 起 = 下标表.get(节点.id) ?? -1
    let 止 = 下标表.get(下一主节点.id) ?? -1
    if (起 >= 0 && 止 > 起) {
      let 回退尝试 = 全部快照.slice(起 + 1, 止).filter((s) => s.parentId === 节点.id && s.evalInfo?.action === '回退')
      完整链.push(...回退尝试)
    }
  }
  return 完整链
}

function 渲染会话带历史折叠(当前块: HTMLElement, 历史块们: readonly HTMLElement[]): HTMLElement[] {
  if (历史块们.length === 0) return [当前块]
  let 折叠 = 创建元素('details', {
    style: { marginBottom: '10px', color: 'var(--次要文字颜色)', fontSize: '12px' },
    children: [
      创建元素('summary', {
        textContent: `历史对话记录（前 ${String(历史块们.length)} 轮，点击展开）`,
        style: { cursor: 'pointer', marginBottom: '8px' },
      }),
      创建元素('div', { className: 'diff-box', children: [...历史块们] }),
    ],
  })
  return [折叠, 当前块]
}

function 渲染演化流程图(
  当前快照: 演化快照,
  全部快照: readonly 演化快照[],
  点击节点: (id: string) => void,
): HTMLElement {
  let 链路 = 追溯节点链(当前快照, 全部快照)
  let 节点列表: HTMLElement[] = []
  链路.forEach((节点, 索引) => {
    if (索引 > 0) 节点列表.push(创建元素('span', { className: 'flow-arrow', textContent: '->' }))
    let 按钮 = 创建元素('button', {
      type: 'button',
      className: 'flow-node',
      onclick: (): void => 点击节点(节点.id),
      children: [
        创建元素('span', { textContent: 节点.标签 }),
        创建元素('span', {
          className: 'flow-node-sub',
          textContent: `${String(节点.items.length)} 块${节点.evalInfo === undefined ? '' : ` · ${String(节点.evalInfo.score)}分`} · ${节点.时间}`,
        }),
      ],
    })
    按钮.dataset['active'] = String(节点.id === 当前快照.id)
    节点列表.push(按钮)
  })
  return 创建元素('div', { className: 'flow-track', children: 节点列表 })
}

function 创建标签行(标题: string, 标签们: readonly string[]): HTMLElement {
  return 创建元素('div', {
    style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', marginTop: '6px' },
    children: [
      创建元素('span', { textContent: `${标题}：`, style: { color: 'var(--次要文字颜色)', fontSize: '12px' } }),
      ...(标签们.length === 0
        ? [创建元素('span', { textContent: '无', style: { color: 'var(--次要文字颜色)', fontSize: '12px' } })]
        : 标签们.map((标签) =>
            创建元素('span', {
              textContent: 标签,
              style: {
                padding: '2px 8px',
                borderRadius: '999px',
                fontSize: '12px',
                border: '1px solid var(--边框颜色)',
                backgroundColor: 'var(--面板背景色)',
              },
            }),
          )),
    ],
  })
}

function 渲染任务元数据(当前任务: 写作任务摘要, 元数据?: 任务元数据 | null): HTMLElement {
  let 基础行们: string[] = [
    `任务 ID：${当前任务.id}`,
    `任务类型：${当前任务.taskType ?? '新写'}`,
    `状态：${当前任务.status}`,
    `创建时间：${当前任务.createdAt}`,
  ]
  if (元数据 !== undefined && 元数据 !== null) {
    基础行们.push(`模型：${元数据.aiId} (${元数据.model})`, `接口：${元数据.baseUrl}`)
    let 参数项们 = Object.entries(元数据.modelParams).filter(([, 值]) => 值 !== undefined)
    if (参数项们.length > 0) {
      基础行们.push(`模型参数：${参数项们.map(([键, 值]) => `${键}=${String(值)}`).join(', ')}`)
    }
    let 理论项们 = Object.entries(元数据.theories)
    基础行们.push(
      `指定理论：${理论项们.length === 0 ? '未指定' : 理论项们.map(([岗, 名]) => `${岗}=${名}`).join(' · ')}`,
    )
  } else {
    基础行们.push('元数据：暂无记录')
  }

  let 基础卡片 = 创建元素('div', {
    className: 'diff-item',
    children: [
      创建元素('div', { className: 'diff-title', textContent: '任务元数据' }),
      创建元素('div', { className: 'diff-content', textContent: 基础行们.join('\n') }),
    ],
  })

  let 推演列表 = 元数据?.autoEvolveRuns ?? []
  let 推演卡片们: HTMLElement[] =
    推演列表.length === 0
      ? [
          创建元素('div', {
            className: 'diff-item',
            children: [
              创建元素('div', { className: 'diff-title', textContent: '自动推演配置' }),
              创建元素('div', { className: 'diff-content', textContent: '暂无自动推演记录' }),
            ],
          }),
        ]
      : [...推演列表].reverse().map((轮次, 下标) => {
          let 编号 = 推演列表.length - 下标
          let 参数文本 = Object.entries(轮次.modelParams)
            .filter(([, 值]) => 值 !== undefined)
            .map(([键, 值]) => `${键}=${String(值)}`)
            .join(', ')
          let 概要 = [
            `开始时间：${轮次.startedAt}`,
            `模型：${轮次.aiId} (${轮次.model})`,
            `目标分数：${String(轮次.targetScore)} · 最大步数：${String(轮次.maxSteps)}`,
            `起点快照：${轮次.parentSnapshotId ?? '根节点'}`,
            ...(参数文本 === '' ? [] : [`模型参数：${参数文本}`]),
          ].join('\n')
          return 创建元素('div', {
            className: 'diff-item',
            children: [
              创建元素('div', { className: 'diff-title', textContent: `自动推演 #${String(编号)}` }),
              创建元素('div', { className: 'diff-content', textContent: 概要 }),
              创建标签行('正向标签', 轮次.positiveTags),
              创建标签行('反向标签', 轮次.negativeTags),
            ],
          })
        })

  return 创建元素('div', { className: 'diff-box', children: [基础卡片, ...推演卡片们] })
}

function 渲染系统提示词折叠(标题: string, 内容: string | undefined): HTMLElement[] {
  if (内容 === undefined || 内容.trim() === '') return []
  return [
    创建元素('details', {
      style: { marginBottom: '10px', color: 'var(--次要文字颜色)', fontSize: '12px' },
      children: [
        创建元素('summary', { textContent: `${标题}（点击展开）`, style: { cursor: 'pointer', marginBottom: '8px' } }),
        创建元素('div', {
          className: 'diff-item',
          children: [创建元素('div', { className: 'diff-content', textContent: 内容 })],
        }),
      ],
    }),
  ]
}

export function 渲染底栏面板内容(
  视图: 底部视图,
  Tab按钮们: ReadonlyMap<底部视图, HTMLButtonElement>,
  内容容器: HTMLElement,
  当前快照: 演化快照 | undefined,
  全部快照: readonly 演化快照[],
  点击节点: (id: string) => void,
  当前任务?: 写作任务摘要,
  元数据?: 任务元数据 | null,
): void {
  let 首个按钮 = Tab按钮们.values().next().value
  let tab栏 = 首个按钮?.parentElement ?? null
  if (当前快照 === undefined) {
    if (tab栏 !== null) tab栏.style.display = 'none'
    if (当前任务 !== undefined) {
      内容容器.replaceChildren(渲染任务元数据(当前任务, 元数据))
      return
    }
    内容容器.textContent = '暂无任务记录'
    return
  }

  if (tab栏 !== null) tab栏.style.display = ''
  for (let [项, 按钮] of Tab按钮们.entries()) {
    按钮.dataset['active'] = String(项 === 视图)
  }

  let 最新推演 = 元数据?.autoEvolveRuns?.[元数据.autoEvolveRuns.length - 1]
  let 链路 = 追溯完整会话链(当前快照, 全部快照)
  if (视图 === '操作会话') {
    let 当前块 = 创建对比块视图(
      `操作提问 · ${当前快照.标签}`,
      当前快照.prompt,
      '操作回复（产出 JSON）',
      当前快照.rawReply,
      true,
    )
    let 历史块们 = 链路.slice(0, -1).map((节点, i) => {
      let 退标记 = 节点.evalInfo?.action === '回退' ? ' [已回退]' : ''
      return 创建对比块视图(
        `第 ${String(i)} 轮操作提问 · ${节点.标签}${退标记}`,
        节点.prompt,
        `第 ${String(i)} 轮操作回复${退标记}`,
        节点.rawReply,
        true,
      )
    })
    内容容器.replaceChildren(
      ...渲染系统提示词折叠('系统提示词（含可选理论库与执行规则）', 最新推演?.operatorSystemPrompt),
      ...渲染会话带历史折叠(当前块, 历史块们),
    )
    return
  }
  if (视图 === '评审会话') {
    let 有评审链路 = 链路.filter(
      (节点): 节点 is 演化快照 & { evalInfo: NonNullable<演化快照['evalInfo']> } => 节点.evalInfo !== undefined,
    )
    if (当前快照.evalInfo === undefined) {
      内容容器.textContent = '当前节点暂无评审会话记录'
      return
    }
    let 当前评审块 = 创建对比块视图(
      `评审提问 · ${当前快照.标签}`,
      当前快照.evalInfo.prompt,
      `评审回复 · ${String(当前快照.evalInfo.score)}分（${当前快照.evalInfo.action}）`,
      当前快照.evalInfo.rawReply,
    )
    let 历史评审块们 = 有评审链路
      .slice(0, -1)
      .map((节点) =>
        创建对比块视图(
          `评审提问 · ${节点.标签}`,
          节点.evalInfo.prompt,
          `评审回复 · ${String(节点.evalInfo.score)}分（${节点.evalInfo.action}）`,
          节点.evalInfo.rawReply,
        ),
      )
    内容容器.replaceChildren(
      ...渲染系统提示词折叠('系统提示词（含正/反向评分标准）', 最新推演?.judgeSystemPrompt),
      ...渲染会话带历史折叠(当前评审块, 历史评审块们),
    )
    return
  }
  内容容器.replaceChildren(渲染演化流程图(当前快照, 全部快照, 点击节点))
}

export function 格式化顶层任务文本(当前任务: 写作任务摘要, 任务提示词?: string): string {
  if (任务提示词 !== undefined && 任务提示词.trim() !== '') return 任务提示词
  let 附加 = 当前任务.existingText
  let 展示 = [`任务类型：${当前任务.taskType ?? '新写'}`, `用户需求：${当前任务.request}`]
  if (附加 !== undefined && 附加 !== null && 附加 !== '') 展示.push('', '附加文本：', 附加)
  return 展示.join('\n')
}

export function 渲染快照正文预览(
  容器: HTMLElement,
  快照: 演化快照 | undefined,
  已手动编辑: boolean,
  当前数组: readonly 演化数组项[],
  当前任务?: 写作任务摘要,
  任务提示词?: string,
): void {
  if (快照 === undefined && 当前任务 !== undefined && 已手动编辑 === false) {
    容器.textContent = 格式化顶层任务文本(当前任务, 任务提示词)
    return
  }
  let 展示 =
    已手动编辑 === false && 快照?.text !== null && 快照?.text !== undefined ? 快照.text : 拍平数组为预览(当前数组)
  容器.textContent = 展示 === '' ? '暂无可预览内容' : 展示
}
