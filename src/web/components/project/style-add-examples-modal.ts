import { 例句来源类型, 文风角色摘要 } from '../../../model/style/style-corpus'
import { API管理器 } from '../../global/manager/api-manager'
import { 显示输入对话框 } from '../../global/manager/dialog-manager'
import { 显示模态框 } from '../../global/manager/modal-manager'
import { 成功提示, 警告提示 } from '../../global/manager/toast-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 主要按钮, 普通按钮 } from '../general/base/base-button'
import { 普通输入框 } from '../general/form/form-input'
import { 自动伸缩文本框 } from '../general/form/form-textarea'

type 动态例句行 = { id: string; 输入框: 普通输入框; 来源: 例句来源类型 }

export function 打开添加示例弹窗(role: 文风角色摘要, 完成回调: () => Promise<void>): void {
  let 行列表: 动态例句行[] = []
  let 列表容器 = 创建元素('div', {
    style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-2)', maxHeight: '340px', overflowY: 'auto' },
  })
  let 确认按钮: 主要按钮 | null = null

  let 更新确认按钮文本 = (): void => {
    let 有效数 = 行列表.filter((行): boolean => 行.输入框.获得值().trim() !== '').length
    确认按钮?.设置文本(`确定入池 (${有效数} 条)`)
  }

  let 创建输入框 = (初始值: string): 普通输入框 => {
    let 输入 = new 普通输入框({
      占位符: '输入例句，或点击右侧「AI 生成」自动填入...',
      值: 初始值,
      宿主样式: { flex: '1', minWidth: '0' },
    })
    输入.监听发出事件('输入', (): void => 更新确认按钮文本())
    return 输入
  }

  let 收集已知输入 = (排除行id?: string): string[] => {
    return 行列表
      .filter((项): boolean => 项.id !== 排除行id)
      .map((项): string => 项.输入框.获得值().trim())
      .filter((文本): boolean => 文本 !== '')
  }

  let 添加行 = (初始值: string = '', 来源: 例句来源类型 = '手动添加'): void => {
    行列表.push({ id: globalThis.crypto.randomUUID(), 输入框: 创建输入框(初始值), 来源 })
  }

  let 重绘列表 = (): void => {
    let 节点列表 = 行列表.map((行, 索引): HTMLElement => {
      let 是否最后一行 = 索引 === 行列表.length - 1
      let 行节点 = 创建元素('div', { style: { display: 'flex', alignItems: 'center', gap: 'var(--间距-2)' } })

      let 序号 = 创建元素('span', {
        textContent: String(索引 + 1),
        style: {
          width: '22px',
          textAlign: 'center',
          fontSize: 'var(--字号-小)',
          color: 'var(--次要文字颜色)',
          flexShrink: '0',
        },
      })

      let AI生成按钮 = new 普通按钮({
        文本: 'AI 生成',
        尺寸: '紧凑',
        点击处理函数: async (): Promise<void> => {
          let 结果 = await API管理器.请求postJson并处理错误('/api/project/style/example-ai-generate', {
            roleId: role.id,
            existingInputs: 收集已知输入(行.id),
            count: 1,
          })
          let 生成句 = 结果.sentences[0]
          if (生成句 === undefined) {
            警告提示('AI 未返回有效例句，请重试')
            return
          }
          行.输入框.设置值(生成句)
          行.来源 = 'AI扩写'
          更新确认按钮文本()
        },
      })

      行节点.append(序号, 行.输入框, AI生成按钮)
      if (行列表.length > 1) {
        行节点.append(
          new 普通按钮({
            文本: '删除',
            尺寸: '紧凑',
            点击处理函数: (): void => {
              行列表 = 行列表.filter((项): boolean => 项.id !== 行.id)
              重绘列表()
              更新确认按钮文本()
            },
          }),
        )
      }
      if (是否最后一行 === true) {
        行节点.append(
          new 普通按钮({
            文本: '+ 增加',
            尺寸: '紧凑',
            点击处理函数: (): void => {
              添加行()
              重绘列表()
            },
          }),
        )
      }
      return 行节点
    })

    列表容器.replaceChildren(...节点列表)
    更新确认按钮文本()
  }

  添加行()

  let 尾部 = 创建元素('div', {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 'var(--间距-2)',
      paddingTop: 'var(--间距-2)',
      borderTop: '1px solid var(--边框颜色)',
    },
  })

  let 内容 = 创建元素('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-3)' } })
  内容.append(
    创建元素('p', {
      textContent:
        '手填后可点「+ 增加」继续添加；点击「AI 生成」，若池子与上方输入均为空则按角色说明生成，否则结合已知句子与心理学透镜分析生成。',
      style: { margin: '0', fontSize: 'var(--字号-小)', color: 'var(--次要文字颜色)' },
    }),
    列表容器,
    尾部,
  )

  let 弹窗 = 显示模态框({ 标题: `添加示例 — ${role.name}`, 宽度: 'min(760px, calc(100vw - 32px))' }, 内容)

  let 批量按钮 = new 普通按钮({
    文本: '批量生成',
    点击处理函数: async (): Promise<void> => {
      let 数量文本 = await 显示输入对话框('要批量生成几句？（1~30）', '5')
      if (数量文本 === null) return
      let 数量 = Number.parseInt(数量文本.trim(), 10)
      if (Number.isInteger(数量) === false || 数量 < 1 || 数量 > 30) {
        警告提示('请输入 1 到 30 之间的整数')
        return
      }
      let 结果 = await API管理器.请求postJson并处理错误('/api/project/style/example-ai-generate', {
        roleId: role.id,
        existingInputs: 收集已知输入(),
        count: 数量,
      })
      for (let 句 of 结果.sentences) {
        let 末尾空行 = 行列表.find((项): boolean => 项.输入框.获得值().trim() === '')
        if (末尾空行 !== undefined) {
          末尾空行.输入框.设置值(句)
          末尾空行.来源 = 'AI扩写'
        } else {
          添加行(句, 'AI扩写')
        }
      }
      重绘列表()
      成功提示(`已生成 ${结果.sentences.length} 条示例填入列表，可编辑后点击“确定入池”`)
    },
  })

  确认按钮 = new 主要按钮({
    文本: '确定入池 (0 条)',
    点击处理函数: async (): Promise<void> => {
      let 待提交 = 行列表
        .map((项): { content: string; sourceType: 例句来源类型 } => ({
          content: 项.输入框.获得值().trim(),
          sourceType: 项.来源,
        }))
        .filter((项): boolean => 项.content !== '')
      if (待提交.length === 0) {
        警告提示('请至少填写或生成一条例句')
        return
      }
      let 结果 = await API管理器.请求postJson并处理错误('/api/project/style/example-batch-add', {
        roleId: role.id,
        items: 待提交,
      })
      成功提示(`已向示例池添加 ${结果.新增数量} 条例句`)
      await 弹窗.关闭()
      await 完成回调()
    },
  })

  尾部.append(
    批量按钮,
    创建元素('div', {
      style: { display: 'flex', gap: 'var(--间距-2)' },
      children: [new 普通按钮({ 文本: '取消', 点击处理函数: async (): Promise<void> => await 弹窗.关闭() }), 确认按钮],
    }),
  )

  重绘列表()
}

export function 打开导入文章弹窗(role: 文风角色摘要, 完成回调: () => Promise<void>): void {
  let 文章输入框 = new 自动伸缩文本框({
    占位符: '在这里粘贴参考文章或大段语料，系统会自动切分为片段并去重入池（不调用 AI）...',
    最小高度: '160px',
    最大高度: '320px',
    回车提交: false,
    宿主样式: { width: '100%' },
  })

  let 尾部 = 创建元素('div', {
    style: { display: 'flex', justifyContent: 'flex-end', gap: 'var(--间距-2)', marginTop: 'var(--间距-2)' },
  })
  let 内容 = 创建元素('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--间距-3)' } })
  内容.append(文章输入框, 尾部)

  let 弹窗 = 显示模态框({ 标题: `导入参考文章 — ${role.name}` }, 内容)
  尾部.append(
    new 普通按钮({ 文本: '取消', 点击处理函数: async (): Promise<void> => await 弹窗.关闭() }),
    new 主要按钮({
      文本: '切分并入池',
      点击处理函数: async (): Promise<void> => {
        let rawText = 文章输入框.获得值().trim()
        if (rawText === '') {
          警告提示('请先粘贴参考文章内容')
          return
        }
        let 结果 = await API管理器.请求postJson并处理错误('/api/project/style/corpus-import', {
          roleId: role.id,
          rawText,
        })
        成功提示(`切分入池 ${结果.新增原句数} 条，当前共 ${结果.总数} 条`)
        await 弹窗.关闭()
        await 完成回调()
      },
    }),
  )
}
