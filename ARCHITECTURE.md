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
