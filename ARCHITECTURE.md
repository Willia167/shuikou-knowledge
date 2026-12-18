# 架构与业务边界

浏览器从 Vercel 读取 index.html，通过 Supabase JS 直接使用 Auth、数据库与 Storage。原部署中没有服务端 API。public/data.js 的两个占位符由 build.mjs 注入。生产项目标识 nkvdfcktlczqvvypeeia，PostgreSQL 17。授权依靠数据库 RLS，发布密钥可被浏览器读取。

## 页面与模块

- index.html 按顺序加载全局脚本。data.js 管理客户端与状态，app.js 负责密码登录、视图、编辑、保存、发布、归档及版本恢复。
- content.js 优先使用 content_blocks，兼容 body_md。保留 core_summary 与章节层次。annotations.js 用引文、前后文和偏移定位批注。阅读路由在 reading.js，标签、滚动、评分与回收站在 course-features.js。
- imports.js 按需加载 Mammoth 和 JSZip。exports.js 处理单课 Markdown、DOCX、打印。保持外部依赖版本和完整性校验。style.css 为基础，study.css 与 mobile.css 顺序覆盖。diagrams 下的 22 幅 SVG 是通用教学图，文件名可能被数据库正文引用，不可随意改名。
- 按钮沿用「编辑」「历史版本」「归档」及草稿独立发布。发布时同时校验 id、draft 和 updated_at，保留已有发布时间，零行更新提示重开。归档使用 archived，回收站通过 deleted_at 和 deleted_from_status 单独管理。

## 数据

kb_categories 和 kb_curriculum_sections 管理分类与章节。kb_articles 按 section_id、lesson_order 编排，kb_article_relations 管理关联。kb_content_versions 由课程与章节触发器生成快照。kb_annotations、kb_notes、kb_bookmarks、kb_learning_progress 分别存放批注、笔记、收藏和进度。kb_assets 含资产元数据及可能的内嵌内容。私有桶 kb-private-assets 限制 10 MiB，允许 WebP、PNG、JPEG、PDF。

结构快照覆盖 10 表、52 个约束、8 个独立索引、3 个函数、6 个触发器、15 条策略（含 4 条 Storage 策略）及主要 API 角色授权。多数策略同时核验指定用户和 auth.uid()，批注按当前用户隔离。保留版本表的策略与授权差异，authenticated 没有直接 INSERT 权限。未备份业务行、Auth 身份、对象文件、平台全局设置。

## 外部自动化

ChatGPT「水电检修每日课程发布」已查到启用，每日 08:00 Asia/Tokyo（北京时间 07:00）。沿用原调度。历史需求包括去重、核对来源和专业准确性、突出结构原理与故障机理、每课原则上 3～6 幅正文配图、发布后回读。验收时只读核对下一次正常运行，避免手动重复发布。

## 课程媒体增量

resources.js 负责原件路径、图片读写、批量提交与异常回读。私有桶 kb-course-originals 使用 用户 UUID/课程 UUID/编码文件名.扩展名。RLS 同时检查对象所有者、路径、课程归属及后缀，仅允许 SELECT、INSERT、DELETE。旧桶新增图片通过 用户 UUID/courses/随机 UUID.扩展名 存储，正文仅持久化 /__kb/images/ 文件引用。阅读和导出用已认证的 Storage 下载替换临时地址，未保存签名链接。

publication.js 负责 ZIP、Word 样式、表格网格和分页。word-math.js 在 Mammoth 转换前替换公式和布局标记，转换后还原为受限 MathML，保留线性标签。pdf-text.js 根据浏览器行框定位文字并生成带 ToUnicode 的 Type 3 字体，单个字形按本机字体采样，重复图片在同一次导出中复用。仅复杂公式单独绘制图像并附带搜索文本。pdf-lib 按需加载，SRI 固定。refine.css 处理导入确认、阅读空间及 PDF 排版。

### 恢复与备份

原件策略增量 20261218112952 已应用。遇到问题先暂停相关操作，保留所有对象。回滚应用时必须先核查新图片引用，旧前端无法显示新引用，优先回修前端。db/rollback 同名脚本须另行确认，执行后仅撤销原件访问，不删除桶或文件。恢复策略时只重建策略。不要对生产运行 bootstrap。

存量图片暂不迁移。如获批准，先在受控位置备份数据库和对象，清点正文、章节及每个历史快照。分批复制、校验字节和可读性，保留旧数据，使用更新时间保护替换并复核全部引用。异常停止并按映射恢复旧引用。失败上传可能存在无引用私图，不自动清理。源代码备份不包含业务数据。

## 2026-12-18 课程历史与阅读性能

20261218121551_article_history 增加 removed_at 和 kb_manage_history。函数核验登录者、课程归属、版本集合与状态，冲突时整批回滚。版本号沿用现存最大值加一，永久删除最高版本后编号可能复用。kb_article_reader 沿用调用方权限，结构化正文省去重复 Markdown。reader-cache.js 仅在内存保留最多三课，复用前核验更新时间。回退时先还原前端，再按 db/rollback 对应脚本处理。旧界面可见软删除记录，永久删除无法通过脚本恢复。

## ShuikouEkl 学习总览

overview.js 管理首页、侧栏折叠与最近访问。localStorage 按用户分区，仅留 12 个课程 ID 和时间，渲染时按当前权限列表过滤取前四。sekl.css 在移动样式后加载，品牌和问候使用本地 Inter 与 Noto Sans SC 子集，变更文案时更新字形。其余使用系统字体与内联 SVG。
