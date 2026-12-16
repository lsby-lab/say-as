import { 风格参数选项字典 } from '../../../model/style/runtime/random-style'
import type { 可选风格参数V3, 文风角色摘要 } from '../../../model/style/style-role-contract'
import { API管理器 } from '../../global/manager/api-manager'
import { 显示模态框 } from '../../global/manager/modal-manager'
import { 成功提示, 警告提示, 错误提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 主要按钮, 普通按钮 } from '../general/base/base-button'
import { 数字输入框, 普通输入框 } from '../general/form/form-input'
import { 普通下拉框, type 选项类型 } from '../general/form/form-select'
import { 自动伸缩文本框 } from '../general/form/form-textarea'

function 构造枚举选项(列表: readonly string[]): 选项类型[] {
  return [
    { 值: '', 文本: '（留空：默认/由 AI 决定）' },
    ...列表.map((项) => ({ 值: 项, 文本: 项 === '' ? '无（不加标点）' : 项 })),
  ]
}

function 构造布尔选项(): 选项类型[] {
  return [
    { 值: '', 文本: '（留空：默认/由 AI 决定）' },
    { 值: 'true', 文本: '是' },
    { 值: 'false', 文本: '否' },
  ]
}

function 包裹字段(标题: string, 控件: HTMLElement): HTMLElement {
  return 创建元素('label', {
    style: { display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' },
    children: [创建元素('span', { textContent: 标题, style: { color: 'var(--次要文字颜色)' } }), 控件],
  })
}

function 构建分组标题(文本: string): HTMLElement {
  return 创建元素('div', {
    textContent: 文本,
    style: {
      fontSize: '13px',
      fontWeight: '600',
      paddingTop: '6px',
      borderTop: '1px solid var(--边框颜色)',
      color: 'var(--文字颜色)',
    },
  })
}

function 解析枚举值<T extends string>(原始: string, 合法列表: readonly T[]): T | undefined {
  if (原始 === '') return undefined
  return 合法列表.find((项) => 项 === 原始)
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

  let 听话人输入 = new 普通输入框({
    占位符: '留空默认“读者”',
    值: 初始参数.听话人称呼 ?? '',
    宿主样式: { width: '100%' },
  })
  let 权力差输入 = new 数字输入框({
    占位符: '-1 到 1，留空走默认',
    值: 初始参数.权力差 ?? null,
    最小值: -1,
    最大值: 1,
    步长: 0.1,
    宿主样式: { width: '100%' },
  })
  let 社交距离输入 = new 数字输入框({
    占位符: '0 到 1，留空走默认',
    值: 初始参数.社交距离 ?? null,
    最小值: 0,
    最大值: 1,
    步长: 0.1,
    宿主样式: { width: '100%' },
  })

  let 事件颗粒度下拉 = new 普通下拉框({
    选项列表: 构造枚举选项(风格参数选项字典.内容.事件颗粒度),
    值: 初始参数.内容?.事件颗粒度 ?? '',
    宿主样式: { width: '100%' },
  })
  let 允许闲笔下拉 = new 普通下拉框({
    选项列表: 构造布尔选项(),
    值: 初始参数.内容?.允许现场闲笔 === undefined ? '' : 初始参数.内容.允许现场闲笔 ? 'true' : 'false',
    宿主样式: { width: '100%' },
  })

  let 叙事推进下拉 = new 普通下拉框({
    选项列表: 构造枚举选项(风格参数选项字典.话语.叙事推进偏好),
    值: 初始参数.话语?.叙事推进偏好 ?? '',
    宿主样式: { width: '100%' },
  })
  let 段落合并下拉 = new 普通下拉框({
    选项列表: 构造枚举选项(风格参数选项字典.话语.段落合并倾向),
    值: 初始参数.话语?.段落合并倾向 ?? '',
    宿主样式: { width: '100%' },
  })

  let 缓冲倾向下拉 = new 普通下拉框({
    选项列表: 构造枚举选项(风格参数选项字典.礼貌.缓冲倾向),
    值: 初始参数.礼貌?.缓冲倾向 ?? '',
    宿主样式: { width: '100%' },
  })

  let 语力偏好下拉 = new 普通下拉框({
    选项列表: 构造枚举选项(风格参数选项字典.言语行为.语力偏好),
    值: 初始参数.言语行为?.语力偏好 ?? '',
    宿主样式: { width: '100%' },
  })
  let 情绪波动下拉 = new 普通下拉框({
    选项列表: 构造枚举选项(风格参数选项字典.言语行为.情绪波动幅度),
    值: 初始参数.言语行为?.情绪波动幅度 ?? '',
    宿主样式: { width: '100%' },
  })

  let 介入倾向下拉 = new 普通下拉框({
    选项列表: 构造枚举选项(风格参数选项字典.评价.默认介入倾向),
    值: 初始参数.评价?.默认介入倾向 ?? '',
    宿主样式: { width: '100%' },
  })
  let 修饰克制下拉 = new 普通下拉框({
    选项列表: 构造枚举选项(风格参数选项字典.评价.修饰克制度),
    值: 初始参数.评价?.修饰克制度 ?? '',
    宿主样式: { width: '100%' },
  })
  let 评价密度下拉 = new 普通下拉框({
    选项列表: 构造枚举选项(风格参数选项字典.评价.评价密度),
    值: 初始参数.评价?.评价密度 ?? '',
    宿主样式: { width: '100%' },
  })

  let 省略倾向下拉 = new 普通下拉框({
    选项列表: 构造枚举选项(风格参数选项字典.裁剪.省略倾向),
    值: 初始参数.裁剪?.省略倾向 ?? '',
    宿主样式: { width: '100%' },
  })
  let 句法合并下拉 = new 普通下拉框({
    选项列表: 构造枚举选项(风格参数选项字典.裁剪.句法合并倾向),
    值: 初始参数.裁剪?.句法合并倾向 ?? '',
    宿主样式: { width: '100%' },
  })

  let 语域倾向下拉 = new 普通下拉框({
    选项列表: 构造枚举选项(风格参数选项字典.词汇.语域倾向),
    值: 初始参数.词汇?.语域倾向 ?? '',
    宿主样式: { width: '100%' },
  })
  let 虚词密度下拉 = new 普通下拉框({
    选项列表: 构造枚举选项(风格参数选项字典.词汇.虚词密度倾向),
    值: 初始参数.词汇?.虚词密度倾向 ?? '',
    宿主样式: { width: '100%' },
  })

  let 句长倾向下拉 = new 普通下拉框({
    选项列表: 构造枚举选项(风格参数选项字典.韵律.句长倾向),
    值: 初始参数.韵律?.句长倾向 ?? '',
    宿主样式: { width: '100%' },
  })
  let 停顿节奏下拉 = new 普通下拉框({
    选项列表: 构造枚举选项(风格参数选项字典.韵律.停顿节奏倾向),
    值: 初始参数.韵律?.停顿节奏倾向 ?? '',
    宿主样式: { width: '100%' },
  })
  let 最小句长输入 = new 数字输入框({
    占位符: '最小字数',
    值: 初始参数.韵律?.典型句长区间?.[0] ?? null,
    最小值: 2,
    最大值: 100,
    步长: 1,
    宿主样式: { width: '100%' },
  })
  let 最大句长输入 = new 数字输入框({
    占位符: '最大字数',
    值: 初始参数.韵律?.典型句长区间?.[1] ?? null,
    最小值: 3,
    最大值: 200,
    步长: 1,
    宿主样式: { width: '100%' },
  })
  let 结尾标点下拉 = new 普通下拉框({
    选项列表: [
      { 值: '__unset__', 文本: '（留空：默认/由 AI 决定）' },
      ...风格参数选项字典.韵律.偏好结尾标点.map((项) => ({ 值: 项, 文本: 项 === '' ? '无（不加标点）' : 项 })),
    ],
    值: 初始参数.韵律?.偏好结尾标点 ?? '__unset__',
    宿主样式: { width: '100%' },
  })

  let 收集参数 = (): 可选风格参数V3 => {
    let 结果: 可选风格参数V3 = {}
    let 听话人 = 听话人输入.获得值().trim()
    if (听话人 !== '') 结果.听话人称呼 = 听话人
    let 权力差 = 权力差输入.获得值()
    if (权力差 !== null) 结果.权力差 = 权力差
    let 社交距离 = 社交距离输入.获得值()
    if (社交距离 !== null) 结果.社交距离 = 社交距离

    let 事件颗粒度 = 解析枚举值(事件颗粒度下拉.获得值(), 风格参数选项字典.内容.事件颗粒度)
    let 闲笔Raw = 允许闲笔下拉.获得值()
    if (事件颗粒度 !== undefined || 闲笔Raw !== '') {
      结果.内容 = {
        ...(事件颗粒度 !== undefined ? { 事件颗粒度 } : {}),
        ...(闲笔Raw !== '' ? { 允许现场闲笔: 闲笔Raw === 'true' } : {}),
      }
    }

    let 叙事 = 解析枚举值(叙事推进下拉.获得值(), 风格参数选项字典.话语.叙事推进偏好)
    let 分段 = 解析枚举值(段落合并下拉.获得值(), 风格参数选项字典.话语.段落合并倾向)
    if (叙事 !== undefined || 分段 !== undefined) {
      结果.话语 = {
        ...(叙事 !== undefined ? { 叙事推进偏好: 叙事 } : {}),
        ...(分段 !== undefined ? { 段落合并倾向: 分段 } : {}),
      }
    }

    let 缓冲 = 解析枚举值(缓冲倾向下拉.获得值(), 风格参数选项字典.礼貌.缓冲倾向)
    if (缓冲 !== undefined) 结果.礼貌 = { 缓冲倾向: 缓冲 }

    let 语力 = 解析枚举值(语力偏好下拉.获得值(), 风格参数选项字典.言语行为.语力偏好)
    let 波动 = 解析枚举值(情绪波动下拉.获得值(), 风格参数选项字典.言语行为.情绪波动幅度)
    if (语力 !== undefined || 波动 !== undefined) {
      结果.言语行为 = {
        ...(语力 !== undefined ? { 语力偏好: 语力 } : {}),
        ...(波动 !== undefined ? { 情绪波动幅度: 波动 } : {}),
      }
    }

    let 介入 = 解析枚举值(介入倾向下拉.获得值(), 风格参数选项字典.评价.默认介入倾向)
    let 克制 = 解析枚举值(修饰克制下拉.获得值(), 风格参数选项字典.评价.修饰克制度)
    let 密度 = 解析枚举值(评价密度下拉.获得值(), 风格参数选项字典.评价.评价密度)
    if (介入 !== undefined || 克制 !== undefined || 密度 !== undefined) {
      结果.评价 = {
        ...(介入 !== undefined ? { 默认介入倾向: 介入 } : {}),
        ...(克制 !== undefined ? { 修饰克制度: 克制 } : {}),
        ...(密度 !== undefined ? { 评价密度: 密度 } : {}),
      }
    }

    let 省略 = 解析枚举值(省略倾向下拉.获得值(), 风格参数选项字典.裁剪.省略倾向)
    let 合并 = 解析枚举值(句法合并下拉.获得值(), 风格参数选项字典.裁剪.句法合并倾向)
    if (省略 !== undefined || 合并 !== undefined) {
      结果.裁剪 = {
        ...(省略 !== undefined ? { 省略倾向: 省略 } : {}),
        ...(合并 !== undefined ? { 句法合并倾向: 合并 } : {}),
      }
    }

    let 语域 = 解析枚举值(语域倾向下拉.获得值(), 风格参数选项字典.词汇.语域倾向)
    let 虚词 = 解析枚举值(虚词密度下拉.获得值(), 风格参数选项字典.词汇.虚词密度倾向)
    if (语域 !== undefined || 虚词 !== undefined) {
      结果.词汇 = {
        ...(语域 !== undefined ? { 语域倾向: 语域 } : {}),
        ...(虚词 !== undefined ? { 虚词密度倾向: 虚词 } : {}),
      }
    }

    let 句长 = 解析枚举值(句长倾向下拉.获得值(), 风格参数选项字典.韵律.句长倾向)
    let 停顿 = 解析枚举值(停顿节奏下拉.获得值(), 风格参数选项字典.韵律.停顿节奏倾向)
    let 最小句长 = 最小句长输入.获得值()
    let 最大句长 = 最大句长输入.获得值()
    let 标点Raw = 结尾标点下拉.获得值()
    let 标点 = 标点Raw === '__unset__' ? undefined : 解析枚举值(标点Raw, 风格参数选项字典.韵律.偏好结尾标点)
    if (句长 !== undefined || 停顿 !== undefined || (最小句长 !== null && 最大句长 !== null) || 标点 !== undefined) {
      结果.韵律 = {
        ...(句长 !== undefined ? { 句长倾向: 句长 } : {}),
        ...(停顿 !== undefined ? { 停顿节奏倾向: 停顿 } : {}),
        ...(最小句长 !== null && 最大句长 !== null
          ? { 典型句长区间: [Math.round(最小句长), Math.round(最大句长)] as [number, number] }
          : {}),
        ...(标点 !== undefined ? { 偏好结尾标点: 标点 } : {}),
      }
    }

    let 简介 = 简介输入.获得值().trim()
    if (简介 !== '') 结果.心理与姿态描述 = 简介
    return 结果
  }

  let 回填参数 = (参数: 可选风格参数V3): void => {
    听话人输入.设置值(参数.听话人称呼 ?? '')
    权力差输入.设置值(参数.权力差 ?? null)
    社交距离输入.设置值(参数.社交距离 ?? null)
    事件颗粒度下拉.设置值(参数.内容?.事件颗粒度 ?? '')
    允许闲笔下拉.设置值(参数.内容?.允许现场闲笔 === undefined ? '' : 参数.内容.允许现场闲笔 ? 'true' : 'false')
    叙事推进下拉.设置值(参数.话语?.叙事推进偏好 ?? '')
    段落合并下拉.设置值(参数.话语?.段落合并倾向 ?? '')
    缓冲倾向下拉.设置值(参数.礼貌?.缓冲倾向 ?? '')
    语力偏好下拉.设置值(参数.言语行为?.语力偏好 ?? '')
    情绪波动下拉.设置值(参数.言语行为?.情绪波动幅度 ?? '')
    介入倾向下拉.设置值(参数.评价?.默认介入倾向 ?? '')
    修饰克制下拉.设置值(参数.评价?.修饰克制度 ?? '')
    评价密度下拉.设置值(参数.评价?.评价密度 ?? '')
    省略倾向下拉.设置值(参数.裁剪?.省略倾向 ?? '')
    句法合并下拉.设置值(参数.裁剪?.句法合并倾向 ?? '')
    语域倾向下拉.设置值(参数.词汇?.语域倾向 ?? '')
    虚词密度下拉.设置值(参数.词汇?.虚词密度倾向 ?? '')
    句长倾向下拉.设置值(参数.韵律?.句长倾向 ?? '')
    停顿节奏下拉.设置值(参数.韵律?.停顿节奏倾向 ?? '')
    最小句长输入.设置值(参数.韵律?.典型句长区间?.[0] ?? null)
    最大句长输入.设置值(参数.韵律?.典型句长区间?.[1] ?? null)
    结尾标点下拉.设置值(参数.韵律?.偏好结尾标点 ?? '__unset__')
  }

  let 灵感输入 = new 普通输入框({
    占位符: '输入一句话灵感（如：毒舌小学生、暴躁吐槽程序员），留空则随机抽卡',
    值: '',
    宿主样式: { flex: '1', minWidth: '220px' },
  })

  let 调用AI生成 = async (
    按钮: 主要按钮 | 普通按钮,
    原文: string,
    模式: '灵感或随机' | '按当前参数',
  ): Promise<void> => {
    按钮.设置加载中(true)
    按钮.设置文本('AI 生成中...')
    try {
      let 配置结果 = await API管理器.请求postJson并处理错误('/api/project/style/ai-config-get', {})
      if (配置结果.config === null) {
        警告提示('请先在「系统 -> AI 模型服务」中配置并保存模型连接信息')
        return
      }
      let 灵感文本 = 灵感输入.获得值().trim()
      let 请求参数 =
        模式 === '按当前参数'
          ? { randomize: false, styleParams: 收集参数() }
          : 灵感文本 !== ''
            ? { randomize: false, inspiration: 灵感文本 }
            : { randomize: true }
      let 结果 = await API管理器.请求postJson并处理错误('/api/project/style/role-random-describe', 请求参数)
      if (模式 === '灵感或随机') {
        回填参数(结果.styleParams)
      }
      名称输入.设置值(结果.suggestedName)
      简介输入.设置值(结果.description)
      成功提示(
        模式 === '按当前参数'
          ? '已按当前参数生成名称与简介'
          : 灵感文本 !== ''
            ? '已按灵感生成角色配置与简介'
            : '已随机抽卡并完成 AI 一致性协调',
      )
    } catch {
      // API管理器.请求postJson并处理错误 已自动弹出错误提示，避免重复弹窗
    } finally {
      按钮.设置加载中(false)
      按钮.设置文本(原文)
    }
  }

  let 一键生成按钮 = new 主要按钮({
    文本: 'AI 一键生成',
    尺寸: '紧凑',
    点击处理函数: async (): Promise<void> => {
      await 调用AI生成(一键生成按钮, 'AI 一键生成', '灵感或随机')
    },
  })

  let 归纳简介按钮 = new 普通按钮({
    文本: '按当前参数生成名称与简介',
    尺寸: '紧凑',
    点击处理函数: async (): Promise<void> => {
      await 调用AI生成(归纳简介按钮, '按当前参数生成名称与简介', '按当前参数')
    },
  })

  let 两列网格 = (子元素: HTMLElement[]): HTMLElement =>
    创建元素('div', {
      style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' },
      children: 子元素,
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
    ],
  })

  let 高级参数折叠区 = 创建元素('details', {
    style: { border: '1px solid var(--边框颜色)', borderRadius: 'var(--圆角-中)', padding: '8px 12px' },
    children: [
      创建元素('summary', {
        textContent: '高级参数（自动生成后可展开微调）',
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
        children: [
          创建元素('div', { style: { display: 'flex', justifyContent: 'flex-end' }, children: [归纳简介按钮] }),
          构建分组标题('人设关系与内容组织'),
          两列网格([
            包裹字段('权力差（-1 ~ 1）', 权力差输入),
            包裹字段('社交距离（0 ~ 1）', 社交距离输入),
            包裹字段('事件颗粒度', 事件颗粒度下拉),
            包裹字段('允许现场闲笔', 允许闲笔下拉),
            包裹字段('叙事推进偏好', 叙事推进下拉),
            包裹字段('段落合并倾向', 段落合并下拉),
          ]),
          构建分组标题('语用与态度策略'),
          两列网格([
            包裹字段('礼貌缓冲倾向', 缓冲倾向下拉),
            包裹字段('言语行为语力偏好', 语力偏好下拉),
            包裹字段('情绪波动幅度', 情绪波动下拉),
            包裹字段('评价介入倾向', 介入倾向下拉),
            包裹字段('修饰克制度', 修饰克制下拉),
            包裹字段('评价密度', 评价密度下拉),
          ]),
          构建分组标题('裁剪、词汇与韵律'),
          两列网格([
            包裹字段('信息省略倾向', 省略倾向下拉),
            包裹字段('句法合并倾向', 句法合并下拉),
            包裹字段('词汇语域倾向', 语域倾向下拉),
            包裹字段('虚词密度倾向', 虚词密度下拉),
            包裹字段('句长倾向', 句长倾向下拉),
            包裹字段('停顿节奏倾向', 停顿节奏下拉),
            包裹字段('最小句长（字）', 最小句长输入),
            包裹字段('最大句长（字）', 最大句长输入),
            包裹字段('偏好结尾标点', 结尾标点下拉),
          ]),
        ],
      }),
    ],
  })

  内容.append(
    顶部操作栏,
    两列网格([包裹字段('角色名称', 名称输入), 包裹字段('听话人称呼（选填）', 听话人输入)]),
    包裹字段('角色简介（可手改）', 简介输入),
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
            let 结果 = await API管理器.请求postJson并处理错误('/api/project/style/role-create', {
              name,
              description,
              styleParams,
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
