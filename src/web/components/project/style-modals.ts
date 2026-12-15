import { 文风角色摘要 } from '../../../model/style/style-corpus'
import { API管理器 } from '../../global/manager/api-manager'
import { 显示模态框 } from '../../global/manager/modal-manager'
import { 成功提示, 警告提示, 错误提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 主要按钮, 普通按钮 } from '../general/base/base-button'
import { 普通输入框 } from '../general/form/form-input'
import { 自动伸缩文本框 } from '../general/form/form-textarea'

export function 打开角色编辑弹窗(现有角色: 文风角色摘要 | null, 完成回调: (roleId?: string) => Promise<void>): void {
  let 名称输入 = new 普通输入框({
    占位符: '例如：鲁迅、毒舌小学生',
    值: 现有角色?.name ?? '',
    宿主样式: { width: '100%' },
  })
  let 描述输入 = new 普通输入框({
    占位符: '随便输入几个词或一段自然语言，例如：毒舌小学生、嘴硬心软、爱用反问句...',
    值: '',
    宿主样式: { width: '100%' },
  })
  let 例句输入 = new 自动伸缩文本框({
    占位符: '选填：粘贴几句这个角色说过的话或代表性段落，辅助 AI 提炼文风...',
    值: '',
    最小高度: '76px',
    宿主样式: { width: '100%' },
  })
  let 说明输入 = new 自动伸缩文本框({
    占位符: '选填：描述角色性格、说话习惯、用词偏好与情绪姿态...',
    值: 现有角色?.description ?? '',
    最小高度: '110px',
    宿主样式: { width: '100%' },
  })

  let 从描述生成按钮 = new 普通按钮({
    文本: '从描述生成',
    尺寸: '紧凑',
    点击处理函数: async (): Promise<void> => {
      let name = 名称输入.获得值().trim()
      let prompt = 描述输入.获得值().trim()
      let examples = 例句输入.获得值().trim()
      if (name === '' && prompt === '' && examples === '') {
        警告提示('请先填写角色名称、角色描述或参考例句')
        return
      }
      从描述生成按钮.设置加载中(true)
      从描述生成按钮.设置文本('生成中...')
      try {
        let 结果 = await API管理器.请求postJson并处理错误('/api/project/style/role-description-generate', {
          name,
          prompt,
          examples,
        })
        说明输入.设置值(结果.description)
        成功提示('已根据描述生成角色说明，可按需修改或重新生成')
      } catch (错误) {
        错误提示(`生成失败：${错误 instanceof Error ? 错误.message : String(错误)}`)
      } finally {
        从描述生成按钮.设置加载中(false)
        从描述生成按钮.设置文本('从描述生成')
      }
    },
  })

  let 说明标签行 = 创建元素('div', {
    style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--间距-2)' },
    children: [创建元素('span', { textContent: '角色说明（选填）' }), 从描述生成按钮],
  })

  let 尾部 = 创建元素('div', {
    style: { display: 'flex', justifyContent: 'flex-end', gap: 'var(--间距-2)', marginTop: 'var(--间距-2)' },
  })
  let 内容 = 创建元素('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-3)' } })
  内容.append(
    创建元素('label', {
      style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-1)' },
      children: [创建元素('span', { textContent: '角色名称' }), 名称输入],
    }),
    创建元素('label', {
      style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-1)' },
      children: [创建元素('span', { textContent: '角色描述（自然语言，用于 AI 生成下方说明）' }), 描述输入],
    }),
    创建元素('label', {
      style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-1)' },
      children: [创建元素('span', { textContent: '参考例句（选填，用于 AI 生成下方说明）' }), 例句输入],
    }),
    创建元素('div', {
      style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-1)' },
      children: [说明标签行, 说明输入],
    }),
    尾部,
  )

  let 弹窗 = 显示模态框({ 标题: 现有角色 === null ? '新建文风角色' : '编辑文风角色' }, 内容)
  尾部.append(
    new 普通按钮({ 文本: '取消', 点击处理函数: async (): Promise<void> => await 弹窗.关闭() }),
    new 主要按钮({
      文本: 现有角色 === null ? '创建角色' : '保存修改',
      点击处理函数: async (): Promise<void> => {
        let name = 名称输入.获得值().trim()
        let description = 说明输入.获得值().trim()
        if (name === '') {
          警告提示('请填写角色名称')
          return
        }
        try {
          if (现有角色 === null) {
            let 结果 = await API管理器.请求postJson并处理错误('/api/project/style/role-create', { name, description })
            成功提示('已创建角色')
            await 弹窗.关闭()
            await 完成回调(结果.id)
            return
          }
          await API管理器.请求postJson并处理错误('/api/project/style/role-update', {
            roleId: 现有角色.id,
            name,
            description,
          })
          成功提示('已更新角色')
          await 弹窗.关闭()
          await 完成回调(现有角色.id)
        } catch (错误) {
          错误提示(错误 instanceof Error ? 错误.message : String(错误))
        }
      },
    }),
  )
}

export function 打开例句编辑弹窗(初始内容: string, 保存回调: (新内容: string) => Promise<void>): void {
  let 输入框 = new 自动伸缩文本框({
    占位符: '输入例句内容...',
    值: 初始内容,
    最小高度: '96px',
    宿主样式: { width: '100%' },
  })
  let 尾部 = 创建元素('div', {
    style: { display: 'flex', justifyContent: 'flex-end', gap: 'var(--间距-2)', marginTop: 'var(--间距-2)' },
  })
  let 内容 = 创建元素('div', {
    style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-3)' },
    children: [输入框, 尾部],
  })
  let 弹窗 = 显示模态框({ 标题: '编辑例句', 宽度: 'min(640px, calc(100vw - 32px))' }, 内容)
  尾部.append(
    new 普通按钮({ 文本: '取消', 点击处理函数: async (): Promise<void> => await 弹窗.关闭() }),
    new 主要按钮({
      文本: '保存',
      点击处理函数: async (): Promise<void> => {
        let 新内容 = 输入框.获得值().trim()
        if (新内容 === '') {
          警告提示('例句内容不能为空')
          return
        }
        try {
          await 保存回调(新内容)
          await 弹窗.关闭()
        } catch (错误) {
          错误提示(错误 instanceof Error ? 错误.message : String(错误))
        }
      },
    }),
  )
}
