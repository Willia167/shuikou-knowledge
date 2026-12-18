# GitHub 接管核验 · 2026-12-18

- 私有仓库 https://github.com/Willia167/shuikou-knowledge ，默认分支 main。远端交接提交 92a126e9b98a10cb45530be101dc7fe3986666c9，全部 57 个文件已按 blob SHA 回读核对。
- 本地备份标签 baseline-20261218 对应 e2f067c。两套提交历史独立，文件树均为 30fec6f3178248e84f986ad176e95ecc8af2b8c5。后续开发请从 GitHub main 新克隆，勿强制推送本地旧历史。
- GitHub 仓库 ID 1501910373 已关联原 Vercel 项目 prj_01trdeRBJ18wtTuIdSb7AlKbSn5R。生产构建变量已设置，主分支推送可能自动发布。正式域名仍保留原部署，勿将测试预览提升为生产。
- handover-verify-20261218 分支使用虚构配置验证静态构建，线上预览不可登录。其他分支需另配隔离 Supabase。正式域名核验部署为 dpl_6AARETKFj1Cm1K1EGZ5DGgtYYmzU。首轮验证分支提交 6b7a2bd 已触发预览 dpl_FbmBToGBooPkDcPPB8c96jmb6Ros。

## 本机接管

已用 GitHub CLI 完成设备授权。从远端新克隆的 shuikou-dev 为开发副本，main 跟踪 origin/main，验证分支跟踪同名远端。git fsck 通过。原 shuikou-knowledge 目录和 Bundle 仅用于恢复。便携 CLI 位于本机开发副本 .git/tools，凭据助手及代理仅配置在该仓库。移动目录后需要重新配置助手路径。新电脑请独立登录，勿复制凭据。

首次接手先执行 git status -sb、git fetch origin 与 git branch -vv。未合并时从 handover-verify-20261218 查阅本次交接材料。测试记录与复现命令见 [REGRESSION.md](REGRESSION.md)。不要将预览提升至生产。新测试未修改 public、数据库基线或部署配置。

## 后续开发

功能分支 feature/course-resources 基于交接验证分支。合并后以远程 main 为准，查看 FEATURES.md、TESTING.md 与 Actions。新增原件桶迁移已执行，禁止重复应用。原件和图纸均不进入 Git。原站部署号仅作历史恢复参考。
