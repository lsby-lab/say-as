import { NetCoreExportType } from '@lsby/net-core'

export type 演化数组项 = string | 演化数组项[]

type 导出 = NetCoreExportType<'演化数组项', 演化数组项>
export default 导出
