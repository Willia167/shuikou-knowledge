# 2026-12-18 隔离回归记录

以下是初次交接基线，当前版测试增量见 [TESTING.md](TESTING.md)。

测试基于 GitHub main 92a126e 的 public 文件。Playwright Core 1.56.1 启动独立、无持久账号的 Chromium 浏览器上下文。每轮重新创建 PGlite 0.3.14 内存库和随机用户，执行 db/bootstrap.sql.in，结束关闭数据库。测试未读取个人课程或访问正式 API。

| 浏览器 | 桌面 1440 × 900 | 触屏模拟 390 × 844 |
| --- | --- | --- |
| Chrome 154.0.8037.98 | 通过 | 通过 |
| Edge 159.0.4402.55 | 通过 | 通过 |

## 覆盖范围

1. 登录失败和成功、目录切换、合成 PNG 上传、签名请求有效期参数 300 秒及预览加载、退出。
2. 新建章节、保存草稿、修改标题、第二窗口以旧版本发布被拒、再次发布、收藏、放大图片、添加批注和批注列表。
3. Markdown 与 DOCX 下载、打印页面生成 PDF、导出文件连同生成的 ZIP 批量导回三篇草稿。验证文件生成和导入数量，未逐页比对排版。
4. 历史版本预览、恢复原标题和草稿状态、重新发布、返回时滚动位置、搜索、评分、归档与恢复、回收站与还原。
5. 数据库独立检查包括版本触发器、事务回滚、非法评分和状态、软删除约束、匿名拒读、另一用户读写隔离、禁止客户端直接改写版本、存储对象策略。角色权限采用基线授权，不能据此推断所有 SQL 权限均已收紧。

页面使用真实前端 SDK。Playwright 拦截请求并调用本地 SQL 适配器，Auth、PostgREST 和 Storage HTTP 行为仅模拟所需子集。测试使用程序选区和浏览器打印能力，未验收安卓硬件、系统文件管理器、真实登录令牌、云端签名到期和存储桶上传边界。首轮调试时 Chrome 进程曾提前关闭，最终两种模式均完整通过。

## Windows PowerShell 7 复测

在仓库根目录使用 Node 22 和已安装的 Chrome、Edge。首次安装与获取 CDN 脚本需要联网。脚本按原页面和导入模块中的 SHA-384 校验，缓存写入忽略目录 local/cdn。无需配置任何 Supabase 变量。

```powershell
npm ci --prefix tests --ignore-scripts
npm test
node tests/schema.mjs
./tests/cache.ps1
foreach ($channel in 'chrome','msedge') {
    $env:CHANNEL = $channel
    node tests/browser.mjs
    if ($LASTEXITCODE) { throw "Failed $channel" }
}
```

两次进程均应返回 0，各自输出 desktop 和 touch 的 import logout。若 CDN 清单或签名改变，先核验依赖来源再刷新缓存。真实服务验收需独立 Supabase 测试项目和虚构用户，禁止改用现有正式站。
