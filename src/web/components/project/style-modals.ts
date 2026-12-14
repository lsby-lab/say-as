import { 文风角色摘要 } from '../../../model/style/style-corpus'
import { API管理器 } from '../../global/manager/api-manager'
import { 显示模态框 } from '../../global/manager/modal-manager'
import { 成功提示, 警告提示 } from '../../global/manager/toast-manager'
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
  let 说明输入 = new 自动伸缩文本框({
    占位符: '必填：描述角色性格、说话习惯、用词偏好与情绪姿态...',
    值: 现有角色?.description ?? '',
    最小高度: '96px',
    宿主样式: { width: '100%' },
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
      children: [创建元素('span', { textContent: '角色说明（必填）' }), 说明输入],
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
        if (name === '' || description === '') {
          警告提示('请填写角色名称和角色说明')
          return
        }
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
      },
    }),
  )
}
