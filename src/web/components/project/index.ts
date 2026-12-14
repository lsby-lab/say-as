import { 组件基类 } from '../../base/base'
import { 初始化本地AI连接 } from '../../global/manager/style-relay-manager'
import { 横向tab组件 } from '../general/tabs/tabs-horizontal'
import { AI模型配置面板组件 } from './style-ai-config-panel'
import { MCP接入面板组件 } from './style-mcp-panel'
import { 文风工作台组件 } from './style-workbench'

type 发出事件类型 = {}
type 监听事件类型 = {}

export class 首页组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-index', this)
  }

  protected override 当加载时(): void {
    初始化本地AI连接()

    let 宿主样式 = this.获得宿主样式()
    宿主样式.display = 'flex'
    宿主样式.flexDirection = 'column'
    宿主样式.width = '100%'
    宿主样式.height = '100vh'
    宿主样式.minHeight = '0'

    let 标签页 = new 横向tab组件({ 路由键: 'tab' })
    标签页.添加标签页({ 标签: '文风工作台', 标识: 'workbench' }, new 文风工作台组件())
    标签页.添加标签页({ 标签: 'AI 模型配置', 标识: 'ai-config' }, new AI模型配置面板组件())
    标签页.添加标签页({ 标签: 'MCP 接入', 标识: 'mcp-relay' }, new MCP接入面板组件())

    this.shadow.replaceChildren(标签页)
  }
}
