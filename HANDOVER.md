# GitHub 接管核验 · 2026-12-18

- 私有仓库 https://github.com/Willia167/shuikou-knowledge ，默认分支 main。远端交接提交 92a126e9b98a10cb45530be101dc7fe3986666c9，全部 57 个文件已按 blob SHA 回读核对。
- 本地备份标签 baseline-20261218 对应 e2f067c。两套提交历史独立，文件树均为 30fec6f3178248e84f986ad176e95ecc8af2b8c5。后续开发请从 GitHub main 新克隆，勿强制推送本地旧历史。
- GitHub 仓库 ID 1501910373 已关联原 Vercel 项目 prj_01trdeRBJ18wtTuIdSb7AlKbSn5R。生产构建变量已设置，主分支推送可能自动发布。正式域名仍保留原部署，勿将测试预览提升为生产。
- handover-verify-20261218 分支仅使用虚构配置验证静态构建，不可登录。其他预览分支需另配隔离 Supabase，不能复用生产凭证。真实登录、安卓与发布验收仍待完成。
