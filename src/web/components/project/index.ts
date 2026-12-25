import { 组件基类 } from '../../base/base'
import { 初始化本地AI连接 } from '../../global/manager/style-relay-manager'
import { 创建元素 } from '../../global/tools/create-element'
import { 纵向tab组件 } from '../general/tabs/tabs-vertical'
import { 等待登录校验完成 } from '../process/login-check'
import { MCP接入面板组件 } from './style-mcp-panel'
import { 检查并显示首次使用须知 } from './system/notice-dialog'
import { 检查并提示清理旧版本 } from './system/offline-notice'
import { 系统设置面板组件 } from './system/system-panel'
import { 写作工作台组件 } from './writing-workbench'

type 发出事件类型 = {}
type 监听事件类型 = {}

export class 首页组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-index', this)
  }

  protected override async 当加载时(): Promise<void> {
    let 信号 = this.渲染信号
    await 等待登录校验完成()
    if (信号.aborted === true) return
    初始化本地AI连接()

    let 宿主样式 = this.获得宿主样式()
    宿主样式.display = 'flex'
    宿主样式.flexDirection = 'column'
    宿主样式.width = '100%'
    宿主样式.height = '100%'
    宿主样式.minHeight = '0'
    宿主样式.backgroundColor = 'var(--面板背景颜色)'
    宿主样式.padding = 'var(--间距-4)'
    宿主样式.boxSizing = 'border-box'

    let 标签页 = new 纵向tab组件({ 路由键: 'tab', 侧栏宽度: '132px', 侧栏内边距: '14px 10px' })
    标签页.添加标签页({ 标签: '写作任务', 标识: 'workbench' }, new 写作工作台组件())
    标签页.添加标签页({ 标签: 'MCP 接入', 标识: 'mcp-relay' }, new MCP接入面板组件())
    标签页.添加标签页({ 标签: '系统', 标识: 'system' }, new 系统设置面板组件())

    let 工作区卡片 = 创建元素('div', {
      style: {
        flex: '1',
        minHeight: '0',
        display: 'flex',
        flexDirection: 'column',
        borderRadius: 'var(--圆角-大)',
        border: '1px solid var(--边框颜色)',
        backgroundColor: 'var(--背景颜色)',
        boxShadow: 'var(--浅阴影)',
        overflow: 'hidden',
      },
      children: [标签页],
    })

    this.shadow.replaceChildren(工作区卡片)
    void 检查并显示首次使用须知().then(async (): Promise<void> => {
      await 检查并提示清理旧版本()
    })
  }
}
