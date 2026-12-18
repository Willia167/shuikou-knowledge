# 水口工程知识库

[功能说明](FEATURES.md) · [自动回归](TESTING.md) · [后续方案](ROADMAP.md)

仓库已关联原 Vercel 项目。接管状态见 [HANDOVER.md](HANDOVER.md)，离线回归见 [REGRESSION.md](REGRESSION.md)。日常开发从远端最新提交创建分支，不使用早期本地备份直接推送。

面向水电检修学习的个人知识库。正式入口 https://shuikou-knowledge.vercel.app/ 。先读 AGENTS.md、ARCHITECTURE.md，再按 ROADMAP.md 验收。2026-12-18 基线来自正式域名的 Vercel 文件清单，未取得此前开发机器上的 Git 历史、测试或制图脚本。

PDF 性能样本使用合成数据。按 REGRESSION.md 准备依赖并执行 tests/cache.ps1 后运行 node tests/benchmark.mjs，记录首次和后三次耗时。

## 本地环境

已验证 Node 22.23.1。应用构建仅用 Node 内置模块，运行时需要联网访问 CDN 与 Supabase。仓库根目录运行以下 PowerShell 命令。

```powershell
npm test
npm ci --prefix tests --ignore-scripts
node tests/schema.mjs
$env:SUPABASE_URL='https://替换为测试项目标识.supabase.co'
$env:SUPABASE_PUBLISHABLE_KEY='替换为测试项目的发布密钥'
npm run dev
```

浏览 http://127.0.0.1:4173 ，开发服务器启动时生成一次 dist，修改后重启。测试项目需另行准备。空白 Supabase PostgreSQL 17 项目先创建测试用户，将 db/bootstrap.sql.in 中全部 __TEST_OWNER_UUID__ 在临时副本替换为该用户 UUID，核实数据库地址后仅在空白测试项目用 postgres 身份执行一次。依赖预置 Auth、Storage 和角色。再按版本顺序执行 db/migrations 中的增量，已存在该版本的环境不要重复执行。没有内置课程，登录后创建虚构草稿。db/history 为脱敏历史记录，早期建表没有对应迁移，禁止与基线叠加执行。后续增量另存 db/migrations/时间戳_说明.sql，配套回退说明。

## 发布与回退

原项目 https://vercel.com/acme-4800/shuikou-knowledge ，项目 ID prj_01trdeRBJ18wtTuIdSb7AlKbSn5R。原站为静态文件部署。仓库新增 vercel.json，根目录构建 npm run build，输出 dist，项目 Node 26.x，已验证功能分支预览构建。仅将 public 内的静态资源发布，禁止把仓库根目录作为输出。

私有仓库已关联，生产变量已配置。每次发布前核实生产分支和自动部署行为。验证分支只使用虚构配置，其他预览如需登录请连接独立测试项目。先验证预览，再发布经过验收的提交。无需重建 Supabase 或导入数据。

基线提交在可信环境注入原公开配置并运行 npm run build 和 node test.mjs --baseline，应匹配 deployment.json 中 34 个 SHA-1。后续变更使用 npm test，单独审查预期差异。上线后核对正式别名、登录与只读课程列表。失败时在原项目 Deployments 选择最近正常部署回退。初始备份部署为 dpl_6AARETKFj1Cm1K1EGZ5DGgtYYmzU，代码回退不会回退数据库。
