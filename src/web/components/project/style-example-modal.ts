import type { 文风角色摘要 } from '../../../model/style/style-role-contract'
import { API管理器 } from '../../global/manager/api-manager'
import { 显示模态框 } from '../../global/manager/modal-manager'
import { 成功提示, 警告提示, 错误提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 主要按钮, 普通按钮 } from '../general/base/base-button'
import { 自动伸缩文本框 } from '../general/form/form-textarea'

export function 打开添加例句弹窗(角色: 文风角色摘要, 完成回调: () => Promise<void>): void {
  let 例句输入 = new 自动伸缩文本框({
    占位符: '输入一条体现该角色口吻与节奏的例句，或点击右侧「AI 生成」自动生成后再微调...',
    值: '',
    最小高度: '112px',
    宿主样式: { width: '100%' },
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

  let 生成按钮 = new 普通按钮({
    文本: 'AI 生成',
    尺寸: '紧凑',
    点击处理函数: async (): Promise<void> => {
      生成按钮.设置加载中(true)
      生成按钮.设置文本('生成中...')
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
        console.info('[say-as][example-ai-generate] 发送已有角色例句请求', { roleId: 角色.id, 角色名: 角色.name })
        let 结果 = await API管理器.请求postJson并处理错误('/api/project/style/example-ai-generate', { roleId: 角色.id })
        console.info('[say-as][example-ai-generate] 收到已有角色例句结果', 结果)
        例句输入.设置值(结果.content)
        例句轨迹状态.textContent = `耗时 ${(结果.elapsedMs / 1000).toFixed(1)}s，轨迹（${String(结果.trajectory.length)} 步）：${结果.trajectory.join(' -> ')}`
        成功提示(
          `已通过工作台生成参考例句（耗时 ${(结果.elapsedMs / 1000).toFixed(1)}s，共 ${String(结果.trajectory.length)} 步），可继续手动修改`,
        )
      } catch (错误) {
        console.error('[say-as][example-ai-generate] 已有角色例句请求失败', 错误)
        例句轨迹状态.textContent = `生成失败：${错误 instanceof Error ? 错误.message : String(错误)}`
      } finally {
        生成按钮.设置加载中(false)
        生成按钮.设置文本('AI 生成')
      }
    },
  })

  let 内容 = 创建元素('div', {
    style: { display: 'flex', flexDirection: 'column', gap: '12px', padding: '2px 4px' },
    children: [
      创建元素('div', {
        style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' },
        children: [
          创建元素('span', {
            textContent: `为角色「${角色.name}」添加例句（AI 生成会参考当前参数并随机抽样已有例句）`,
            style: { fontSize: '12px', color: 'var(--次要文字颜色)', lineHeight: '1.5' },
          }),
          生成按钮,
        ],
      }),
      例句输入,
      例句轨迹状态,
    ],
  })

  let 尾部 = 创建元素('div', {
    style: { display: 'flex', justifyContent: 'flex-end', gap: 'var(--间距-2)', marginTop: 'var(--间距-2)' },
  })
  内容.append(尾部)

  let 弹窗 = 显示模态框({ 标题: '添加参考例句', 宽度: 'min(580px, 92vw)' }, 内容)
  尾部.append(
    new 普通按钮({ 文本: '取消', 点击处理函数: async (): Promise<void> => await 弹窗.关闭() }),
    new 主要按钮({
      文本: '确定添加',
      点击处理函数: async (): Promise<void> => {
        let content = 例句输入.获得值().trim()
        if (content === '') {
          警告提示('请输入例句内容')
          return
        }
        try {
          await API管理器.请求postJson并处理错误('/api/project/style/example-add', { roleId: 角色.id, content })
          成功提示('已添加例句')
          await 弹窗.关闭()
          await 完成回调()
        } catch (错误) {
          错误提示(`添加失败：${错误 instanceof Error ? 错误.message : String(错误)}`)
        }
      },
    }),
  )
}
