import { 默认角色生成提示词 } from '../../../../model/style/style-role-contract'
import { 组件基类 } from '../../../base/base'
import { API管理器 } from '../../../global/manager/api-manager'
import { 成功提示 } from '../../../global/manager/toast-manager'
import { 创建元素 } from '../../../global/tools/create-element'
import { 主要按钮, 普通按钮 } from '../../general/base/base-button'
import { 自动伸缩文本框 } from '../../general/form/form-textarea'
import { 创建底部操作栏, 创建系统页面框架, 创建设置卡片 } from './settings-shared'

export class 提示词配置组件 extends 组件基类<{}, {}> {
  static {
    this.注册组件('lsby-settings-prompts', this)
  }

  private 文本框 = new 自动伸缩文本框({
    占位符: 默认角色生成提示词,
    值: 默认角色生成提示词,
    自动伸缩: true,
    最小高度: '160px',
    最大高度: '420px',
    回车提交: false,
    宿主样式: { width: '100%' },
  })

  protected override async 当加载时(): Promise<void> {
    this.获得宿主样式().display = 'block'
    this.获得宿主样式().height = '100%'
    this.获得宿主样式().width = '100%'

    let 恢复按钮 = new 普通按钮({
      文本: '恢复默认',
      点击处理函数: (): void => {
        this.文本框.设置值(默认角色生成提示词)
        成功提示('已恢复默认提示词（点击保存后生效）')
      },
    })

    let 保存按钮 = new 主要按钮({
      文本: '保存提示词',
      点击处理函数: async (): Promise<void> => {
        await API管理器.请求postJson并处理错误('/api/project/style/role-prompt-save', { prompt: this.文本框.获得值() })
        成功提示('角色生成提示词已保存')
      },
    })

    let { 样式元素, 根容器, 内容容器 } = 创建系统页面框架({
      标题: '提示词模板',
      副标题: '自定义新建或随机角色时让 AI 生成名称与简介的系统提示词',
    })

    let 说明 = 创建元素('p', {
      textContent:
        '此处配置的提示词用于「新建文风角色」或「一键随机全部」时，引导模型根据语言学参数生成角色名与简介。留空保存则使用内置默认提示词。',
      style: { margin: '0 0 12px', fontSize: '13px', color: 'var(--次要文字颜色)', lineHeight: '1.6' },
    })

    内容容器.append(
      创建设置卡片({
        标题: '角色名称与简介生成提示词',
        内容: [说明, this.文本框, 创建底部操作栏([恢复按钮, 保存按钮], true)],
      }),
    )

    this.shadow.replaceChildren(样式元素, 根容器)

    try {
      let 响应 = await API管理器.请求postJson并处理错误(
        '/api/project/style/role-prompt-get',
        {},
        { 信号: this.渲染信号 },
      )
      this.文本框.设置值(响应.prompt)
    } catch {
      // 获取失败时保持默认提示词展示
    }
  }
}
