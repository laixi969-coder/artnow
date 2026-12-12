# ArtNow 回归检核

本轮覆盖图片与文案交接、图层重排、浏览器草稿、管理员会话、模型测试与费用统计。测试使用独立数据目录、合成账号及本机模拟服务。本机 Qwen 另做实测，第三方接口未发起真实付费调用。

| 入口与代码位置 | 触发条件和原有影响 | 修复及回归检查 |
| --- | --- | --- |
| [看图写文案](styles/drafts.js) | 替换图片时，旧图的提交按钮在解码期间仍可操作，可能提交旧图。 | 读图时关闭提交，失败后恢复原稿。用 [image-copy.cjs](checks/image-copy.cjs) 人为延迟解码。 |
| [当前底图重新排版](styles/editor-copy.js) | 手动加字再生成文案，编辑器把独立文字当成普通文案重排，位置和图层属性丢失。 | 复用抽卡的图层保留逻辑。[layers.cjs](checks/layers.cjs) 核对文字、符号、位置、数量和上一稿。 |
| [视觉风格](styles/app.js) | 先改字再上传图片，自动文案可能覆盖手稿并中断工程下载。切换图片来源后，迟到的读图结果仍可能写回。 | 尊重手填及导入的内容，丢弃过期结果。[visual-styles.cjs](checks/visual-styles.cjs) 检查模型请求数与导出文案。 |
| [草稿迁移](../studio/storage-upgrade.js) | 浏览器拒绝枚举数据库时，已有草稿也无法打开。循环引用会导致迁移递归失败。 | 将枚举作为可选步骤并记录已访问对象。[storage-upgrade.cjs](checks/storage-upgrade.cjs) 覆盖拒绝枚举、循环引用、账号隔离和重复迁移。 |
| [管理员会话](operations/__init__.py) 和 [工作台接入](install.py) | 先打开后台再切换工作台账号，仅凭当前登录状态匹配旧会话，退出后可能重新匹配。链接预检也可能提前消耗一次性入口。 | 身份变更前撤销后台会话和临时授权，只有 GET 可使用入口。后台标签页回到前台时重新检查权限。 |
| [模型设置](admin/console.js) 和 [模型测试](operations/__init__.py) | 切回本机后隐藏的无效网址仍阻止保存。旧标签页的识图和文字测试未核对配置版本，可能调用意料之外的服务。 | 停用隐藏字段校验。配置过期时拒绝测试，确认模拟服务没有收到请求。 |
| [调用记账](operations/models.py) 和 [运营报表](operations/report.py) | 快速推荐被计入模型使用和未计价费用。推理期间注销账号可能导致历史用量写入失败，注销后的历史请求也会误标为管理员测试。 | 快速推荐单列。写入时核对账号，保留匿名用量并按任务区分管理员测试。 |

后台三项使用 [operations.cjs](checks/operations.cjs) 验证。集成测试需先在仓库根目录执行 `python3 -B workspace/install.py ../artnow-workbench/whole`，再进入安装目录运行对应的 `node checks/文件名.cjs`。需要 Chrome 和 Playwright。
