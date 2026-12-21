import type { 文风角色摘要 } from '../../../model/style/style-role-contract'
import { API管理器 } from '../../global/manager/api-manager'
import { 显示模态框 } from '../../global/manager/modal-manager'
import { 成功提示, 警告提示, 错误提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 主要按钮, 普通按钮 } from '../general/base/base-button'
import { 普通输入框 } from '../general/form/form-input'
import { 自动伸缩文本框 } from '../general/form/form-textarea'
import { 创建风格参数表单, 包裹字段 } from './style-params-form'

export async function 确认AI配置或继续(操作名称: string, 好处说明: string): Promise<boolean> {
  let 配置结果: { config: unknown }
  try {
    配置结果 = await API管理器.请求postJson并处理错误('/api/project/style/ai-config-get', {})
  } catch {
    return false
  }
  if (配置结果.config !== null) return true

  return await new Promise<boolean>((resolve) => {
    let 已结束 = false
    let 弹窗句柄: { 关闭: () => Promise<void> } | null = null
    let 完成 = async (结果: boolean): Promise<void> => {
      if (已结束 === true) return
      已结束 = true
      await 弹窗句柄?.关闭()
      resolve(结果)
    }

    let 内容 = 创建元素('div', {
      style: { display: 'flex', flexDirection: 'column', gap: '14px', padding: '2px 4px' },
      children: [
        创建元素('p', {
          textContent: `当前尚未配置 AI 模型服务。${好处说明}你也可以跳过配置，直接进入手动${操作名称}。`,
          style: { margin: '0', fontSize: '14px', lineHeight: '1.65', color: 'var(--文字颜色)' },
        }),
        创建元素('div', {
          style: { display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap', marginTop: '4px' },
          children: [
            new 普通按钮({ 文本: '取消', 自动加载: false, 点击处理函数: async (): Promise<void> => await 完成(false) }),
            new 普通按钮({
              文本: '仍然进入',
              自动加载: false,
              点击处理函数: async (): Promise<void> => await 完成(true),
            }),
            new 主要按钮({
              文本: '去配置 AI',
              自动加载: false,
              点击处理函数: async (): Promise<void> => {
                await 完成(false)
                window.location.assign('./main.html?tab=system&subtab=ai-config')
              },
            }),
          ],
        }),
      ],
    })

    弹窗句柄 = 显示模态框(
      {
        标题: `${操作名称}前提示`,
        宽度: 'min(480px, 92vw)',
        关闭回调: (): void => {
          if (已结束 === false) {
            已结束 = true
            resolve(false)
          }
        },
      },
      内容,
    )
  })
}

export function 打开角色编辑弹窗(现有角色: 文风角色摘要 | null, 完成回调: (roleId?: string) => Promise<void>): void {
  let 初始参数 = 现有角色?.styleParams ?? {}

  let 名称输入 = new 普通输入框({
    占位符: '例如：冷幽默吐槽观察者',
    值: 现有角色?.name ?? '',
    宿主样式: { width: '100%' },
  })

  let 简介输入 = new 自动伸缩文本框({
    占位符: '填写角色简介、整体心理姿态与语言风格描述...',
    值: 现有角色?.description ?? '',
    最小高度: '84px',
    宿主样式: { width: '100%' },
  })

  let { 分组节点列表, 收集参数, 回填参数 } = 创建风格参数表单(初始参数)

  let 灵感输入 = new 普通输入框({
    占位符: '输入一句话灵感（如：毒舌小学生、暴躁吐槽程序员），留空则随机抽卡',
    值: '',
    宿主样式: { flex: '1', minWidth: '220px' },
  })

  let 当前确定度 = 0.5
  let 确定度数值文本 = 创建元素('span', {
    textContent: '50%（均衡：锁定核心风格，场景维度留白）',
    style: { fontSize: '12px', color: 'var(--文字颜色)', fontWeight: '600' },
  })
  let 更新确定度文案 = (值: number): void => {
    let 百分比 = Math.round(值 * 100)
    if (百分比 <= 30) {
      确定度数值文本.textContent = `${String(百分比)}%（低确定度：参数留白多，适合千人千面）`
      return
    }
    if (百分比 >= 75) {
      确定度数值文本.textContent = `${String(百分比)}%（高确定度：参数锁定多，文风高度固定）`
      return
    }
    确定度数值文本.textContent = `${String(百分比)}%（均衡：锁定核心风格，场景维度留白）`
  }

  let 确定度滑块 = 创建元素('input', {
    style: { flex: '1', minWidth: '140px', cursor: 'pointer' },
    type: 'range',
    min: '0',
    max: '100',
    step: '10',
    value: '50',
  })
  确定度滑块.oninput = (): void => {
    当前确定度 = Number(确定度滑块.value) / 100
    更新确定度文案(当前确定度)
  }

  let 预览例句输入 = new 自动伸缩文本框({
    占位符: '点击下方「工作台生成例句」按真实写作流程试写一条，或直接手动输入（每行一条，创建时自动保存）...',
    值: '',
    最小高度: '68px',
    宿主样式: { width: '100%' },
  })

  let 例句场景输入 = new 普通输入框({
    占位符: '可选：指定试写场景（如：吐槽早会），留空则由角色自拟日常表达',
    值: '',
    宿主样式: { flex: '1', minWidth: '200px' },
  })

  let 例句轨迹状态 = 创建元素('div', {
    textContent: '',
    style: {
      display: 'none',
      fontSize: '12px',
      color: 'var(--次要文字颜色)',
      lineHeight: '1.5',
      padding: '6px 8px',
      background: 'var(--表面背景颜色, rgba(255, 255, 255, 0.03))',
      borderRadius: 'var(--圆角-小)',
      border: '1px solid var(--边框颜色)',
      wordBreak: 'break-word',
    },
  })

  let 生成预览例句按钮 = new 普通按钮({
    文本: '工作台生成例句',
    尺寸: '紧凑',
    点击处理函数: async (): Promise<void> => {
      let name = 名称输入.获得值().trim()
      let description = 简介输入.获得值().trim()
      if (name === '' || description === '') {
        警告提示('请先填写或用 AI 生成角色名称与简介')
        return
      }
      生成预览例句按钮.设置加载中(true)
      生成预览例句按钮.设置文本('工作台写作中...')
      例句轨迹状态.style.display = 'block'
      例句轨迹状态.textContent =
        '工作台运行中（模型需自主完成多轮工具调用与成文提交，耗时通常为数十秒，可在 F12 控制台查看 [say-as] 与 [ai-agent] 实时日志）...'
      try {
        let 配置结果 = await API管理器.请求postJson并处理错误('/api/project/style/ai-config-get', {})
        if (配置结果.config === null) {
          例句轨迹状态.style.display = 'none'
          警告提示('请先在「系统 -> AI 模型服务」中配置并保存模型连接信息')
          return
        }
        let 场景 = 例句场景输入.获得值().trim()
        console.info('[say-as][example-ai-generate] 发送新建草稿例句请求', { 角色名: name, 场景 })
        let 结果 = await API管理器.请求postJson并处理错误('/api/project/style/example-ai-generate', {
          draft: { name, description, styleParams: 收集参数() },
          ...(场景 !== '' ? { task: 场景 } : {}),
        })
        console.info('[say-as][example-ai-generate] 收到新建草稿例句结果', 结果)
        let 当前文本 = 预览例句输入.获得值().trim()
        预览例句输入.设置值(当前文本 !== '' ? `${当前文本}\n${结果.content}` : 结果.content)
        例句轨迹状态.textContent = `耗时 ${(结果.elapsedMs / 1000).toFixed(1)}s，轨迹（${String(结果.trajectory.length)} 步）：${结果.trajectory.join(' -> ')}`
        成功提示(
          `工作台生成完成（耗时 ${(结果.elapsedMs / 1000).toFixed(1)}s，共 ${String(结果.trajectory.length)} 步）`,
        )
      } catch (错误) {
        console.error('[say-as][example-ai-generate] 新建草稿例句请求失败', 错误)
        例句轨迹状态.textContent = `生成失败：${错误 instanceof Error ? 错误.message : String(错误)}`
      } finally {
        生成预览例句按钮.设置加载中(false)
        生成预览例句按钮.设置文本('工作台生成例句')
      }
    },
  })

  let 调用AI生成 = async (): Promise<void> => {
    一键生成按钮.设置加载中(true)
    一键生成按钮.设置文本('AI 生成中...')
    try {
      let 配置结果 = await API管理器.请求postJson并处理错误('/api/project/style/ai-config-get', {})
      if (配置结果.config === null) {
        警告提示('请先在「系统 -> AI 模型服务」中配置并保存模型连接信息')
        return
      }
      let 灵感文本 = 灵感输入.获得值().trim()
      let 请求参数 =
        灵感文本 !== ''
          ? { randomize: false, inspiration: 灵感文本, certainty: 当前确定度 }
          : { randomize: true, certainty: 当前确定度 }
      let 结果 = await API管理器.请求postJson并处理错误('/api/project/style/role-random-describe', 请求参数)
      回填参数(结果.styleParams)
      名称输入.设置值(结果.suggestedName)
      简介输入.设置值(结果.description)
      成功提示(灵感文本 !== '' ? '已按灵感生成角色配置与简介' : '已随机抽卡并完成 AI 一致性协调')
    } catch {
      // API管理器.请求postJson并处理错误 已自动弹出错误提示，避免重复弹窗
    } finally {
      一键生成按钮.设置加载中(false)
      一键生成按钮.设置文本('AI 一键生成')
    }
  }

  let 一键生成按钮 = new 主要按钮({
    文本: 'AI 一键生成',
    尺寸: '紧凑',
    点击处理函数: async (): Promise<void> => {
      await 调用AI生成()
    },
  })

  let 内容 = 创建元素('div', {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: '12px',
      maxHeight: '72vh',
      overflowY: 'auto',
      padding: '2px 4px',
    },
  })

  let 顶部操作栏 = 创建元素('div', {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: '8px',
      padding: '10px 12px',
      background: 'var(--表面背景颜色, rgba(255, 255, 255, 0.03))',
      border: '1px solid var(--边框颜色)',
      borderRadius: 'var(--圆角-中)',
    },
    children: [
      创建元素('div', {
        textContent: '输入一句话灵感即可由 AI 自动生成整套风格与白话简介；留空点击生成则随机抽卡并自动做一致性微调。',
        style: { fontSize: '12px', color: 'var(--次要文字颜色)', lineHeight: '1.5' },
      }),
      创建元素('div', {
        style: { display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' },
        children: [灵感输入, 一键生成按钮],
      }),
      创建元素('div', {
        style: { display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' },
        children: [
          创建元素('span', { textContent: '确定度：', style: { fontSize: '12px', color: 'var(--次要文字颜色)' } }),
          确定度滑块,
          确定度数值文本,
        ],
      }),
    ],
  })

  let 高级参数折叠区 = 创建元素('details', {
    style: { border: '1px solid var(--边框颜色)', borderRadius: 'var(--圆角-中)', padding: '8px 12px' },
    children: [
      创建元素('summary', {
        textContent: '高级参数',
        style: {
          cursor: 'pointer',
          fontSize: '13px',
          fontWeight: '600',
          color: 'var(--次要文字颜色)',
          userSelect: 'none',
        },
      }),
      创建元素('div', {
        style: { display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '10px' },
        children: [...分组节点列表],
      }),
    ],
  })

  let 预览例句容器 = 创建元素('div', {
    style: { display: 'flex', flexDirection: 'column', gap: '8px' },
    children: [
      创建元素('div', {
        style: { display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' },
        children: [例句场景输入, 生成预览例句按钮],
      }),
      预览例句输入,
      例句轨迹状态,
    ],
  })

  内容.append(
    顶部操作栏,
    包裹字段('角色名称', 名称输入),
    包裹字段('角色简介（可手改）', 简介输入),
    ...(现有角色 === null ? [包裹字段('预览例句（手动触发真实工作台试写，每行一条）', 预览例句容器)] : []),
    高级参数折叠区,
  )

  let 尾部 = 创建元素('div', {
    style: { display: 'flex', justifyContent: 'flex-end', gap: 'var(--间距-2)', marginTop: 'var(--间距-2)' },
  })
  内容.append(尾部)

  let 弹窗 = 显示模态框({ 标题: 现有角色 === null ? '新建文风角色' : '编辑文风角色', 宽度: 'min(760px, 94vw)' }, 内容)
  尾部.append(
    new 普通按钮({ 文本: '取消', 点击处理函数: async (): Promise<void> => await 弹窗.关闭() }),
    new 主要按钮({
      文本: 现有角色 === null ? '创建角色' : '保存修改',
      点击处理函数: async (): Promise<void> => {
        let name = 名称输入.获得值().trim()
        let description = 简介输入.获得值().trim()
        if (name === '') {
          警告提示('请填写角色名称')
          return
        }
        if (description === '') {
          警告提示('请填写角色简介')
          return
        }
        let styleParams = 收集参数()
        let 句长区间 = styleParams.韵律?.典型句长区间
        if (句长区间 !== undefined && 句长区间[0] > 句长区间[1]) {
          警告提示('最小句长不能大于最大句长')
          return
        }
        try {
          if (现有角色 === null) {
            let 例句列表 = 预览例句输入
              .获得值()
              .split('\n')
              .map((行) => 行.trim())
              .filter((行) => 行 !== '')
            let 结果 = await API管理器.请求postJson并处理错误('/api/project/style/role-create', {
              name,
              description,
              styleParams,
              ...(例句列表.length > 0 ? { examples: 例句列表 } : {}),
            })
            成功提示('已创建角色')
            await 弹窗.关闭()
            await 完成回调(结果.id)
            return
          }
          await API管理器.请求postJson并处理错误('/api/project/style/role-update', {
            roleId: 现有角色.id,
            name,
            description,
            styleParams,
          })
          成功提示('已更新角色')
          await 弹窗.关闭()
          await 完成回调(现有角色.id)
        } catch (错误) {
          错误提示(`保存失败：${错误 instanceof Error ? 错误.message : String(错误)}`)
        }
      },
    }),
  )
}
