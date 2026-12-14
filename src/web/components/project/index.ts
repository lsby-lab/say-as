import { 组件基类 } from '../../base/base'
import { 初始化本地AI连接 } from '../../global/manager/style-relay-manager'
import { 文风工作台组件 } from './style-workbench'

type 发出事件类型 = {}
type 监听事件类型 = {}

export class 首页组件 extends 组件基类<发出事件类型, 监听事件类型> {
  static {
    this.注册组件('lsby-index', this)
  }

  protected override 当加载时(): void {
    初始化本地AI连接()
    this.shadow.append(new 文风工作台组件())
  }
}
