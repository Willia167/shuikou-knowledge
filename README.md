<div align="center">

# 水口工程知识库

**面向水电检修学习的个人知识库 · 高压开关设备结构与原理**

[在线阅读](https://shuikou-knowledge.vercel.app/) ·
[功能说明](FEATURES.md) ·
[架构说明](ARCHITECTURE.md) ·
[问题反馈](https://github.com/Willia167/shuikou-knowledge/issues)

[![在线阅读](https://img.shields.io/badge/在线阅读-Vercel-000000?style=flat&logo=vercel)](https://shuikou-knowledge.vercel.app/)
[![CI](https://img.shields.io/github/actions/workflow/status/Willia167/shuikou-knowledge/ci.yml?style=flat&label=CI)](https://github.com/Willia167/shuikou-knowledge/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/Node-%3E%3D22-339933?style=flat&logo=node.js&logoColor=white)](package.json)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black)](public/)
[![数据库](https://img.shields.io/badge/数据库-Supabase-3FCF8E?style=flat&logo=supabase&logoColor=white)](https://supabase.com)
[![功能说明](https://img.shields.io/badge/文档-功能说明-315ED4?style=flat)](FEATURES.md)
[![架构](https://img.shields.io/badge/文档-架构-315ED4?style=flat)](ARCHITECTURE.md)
[![测试](https://img.shields.io/badge/文档-测试-315ED4?style=flat)](TESTING.md)
[![路线图](https://img.shields.io/badge/文档-路线图-315ED4?style=flat)](ROADMAP.md)
[![最近提交](https://img.shields.io/github/last-commit/Willia167/shuikou-knowledge?style=flat)](https://github.com/Willia167/shuikou-knowledge/commits/main)
[![Issues](https://img.shields.io/github/issues/Willia167/shuikou-knowledge?style=flat)](https://github.com/Willia167/shuikou-knowledge/issues)
[![Star](https://img.shields.io/github/stars/Willia167/shuikou-knowledge?style=flat)](https://github.com/Willia167/shuikou-knowledge)

</div>

## 界面预览

<div align="center">

<img src="docs/screenshots/shuikou-home.png" width="720" alt="学习总览" />

<em>学习总览：搜索课程、设备或检修工艺，最近学习一目了然</em>

</div>

| 课程目录 | 章节正文 |
| --- | --- |
| <img src="docs/screenshots/shuikou-catalog.png" width="420" alt="课程目录" /> | <img src="docs/screenshots/shuikou-chapter.png" width="420" alt="章节正文" /> |
| 七大专业分类卡片，按系统组织课程 | 核心概括 + 章节正文，原理与检修结合 |

## 内容示意图

| 灭弧室 | CT19 弹簧机构 | GIS 隔离开关 |
| --- | --- | --- |
| <img src="public/diagrams/interrupter.svg" width="260" alt="灭弧室结构示意图" /> | <img src="public/diagrams/ct19-1.svg" width="260" alt="CT19 弹簧机构示意图" /> | <img src="public/diagrams/disconnect-types.svg" width="260" alt="隔离开关类型示意图" /> |
| 灭弧室结构与灭弧原理 | 弹簧操动机构传动示意 | 隔离开关结构类型对比 |

<em>以上为站内原理示意图，非站内图纸；参数与标准以正式标准和站内图纸为准。</em>

## 关于

面向水电检修学习的个人知识库，围绕高压开关设备的结构与原理组织内容：
学习地图、机构本体、灭弧室、传动与连杆、CT19 弹簧机构、辅助系统与控制、
GIS 隔离开关、检修与试验等章节，配结构示意图。登录后阅读课程内容，
并可维护自己的课程、草稿与批注。

## 章节导航

| 图标 | 分类 | 内容 |
| --- | --- | --- |
| 🏭 | 水电站整体认知与电力系统 | 水能转换、全厂生产流程、主接线、电力系统及专业协同 |
| 🌊 | 水轮机与水力机械 | 水轮机型式、转轮、桨叶、导叶、调速与水力激励 |
| ⚡ | 发电机与变压器 | 发电机、主变、厂高变及相关设备结构与原理 |
| 🔌 | 主接线与变电一次设备 | 电气主接线、断路器、隔离开关、接地开关、GIS/AIS、互感器等 |
| 🏠 | 厂用供电系统 | 10kV、400V 配电系统、厂用变压器及厂用负荷 |
| 🔧 | 检修工艺、试验与质量管理 | 检修组织、解体、检查、调整、试验、验收及技术监督 |
| 🩺 | 缺陷与故障诊断 | 失效机理、异常分析、状态评价与检修决策 |

## 功能速览

| 图标 | 功能 | 说明 |
| --- | --- | --- |
| 🔍 | 搜索与目录 | 分类目录、全文搜索，Ctrl/⌘ K 快速聚焦 |
| 📑 | 阅读体验 | 多个阅读标签、滚动恢复、最近学习 |
| 🖍️ | 高亮与批注 | 划词四色高亮、批注与摘录区分 |
| ⭐ | 收藏与评分 | 收藏课程并评分，方便回看 |
| 📥 | 课程导入 | Word / ZIP 解析预览，逐课确认，可保留原件 |
| ✏️ | 编辑与发布 | 草稿与独立发布、章节编辑、自动编号 |
| 🕘 | 历史与回收站 | 历史快照、版本预览、软删除与还原 |
| 📤 | 导出 | 浏览器本机生成 PDF，另支持 Word / Markdown 导出 |

功能细节与验收标准见 [FEATURES.md](FEATURES.md)。

## 徽章说明

| 徽章 | 含义 | 点击去向 |
| --- | --- | --- |
| 在线阅读 | 正式入口，登录后阅读 | shuikou-knowledge.vercel.app |
| CI | GitHub Actions 自动回归状态（实时） | Actions 页面 |
| Node / JavaScript / Supabase | 运行环境与技术栈 | 对应配置文件或官网 |
| 文档类徽章 | 功能、架构、测试、路线图入口 | 仓库内对应文档 |
| 最近提交 / Issues / Star | 仓库活跃度与反馈入口（实时数据） | GitHub 对应页面 |

## 快速开始

**在线阅读**　打开[正式入口](https://shuikou-knowledge.vercel.app/)即可，无需安装。

**本地运行**　需要 Node >= 22。应用构建仅用 Node 内置模块，运行时需要联网访问 CDN 与 Supabase。

```powershell
npm test
npm run dev
```

浏览 http://127.0.0.1:4173 。开发服务器启动时生成一次 dist，修改后重启。
连接自己的测试 Supabase 项目时，按 [TESTING.md](TESTING.md) 准备环境变量与数据库，
不要连接生产项目做测试。

## 文档

- [功能说明](FEATURES.md)　功能范围与验收标准
- [架构说明](ARCHITECTURE.md)　系统结构与数据模型
- [测试说明](TESTING.md)　自动回归与本地验证
- [后续方案](ROADMAP.md)　规划与待办
- [变更记录](CHANGELOG.md)　版本变更

## 仓库结构

```text
public/    前端静态资源（页面、脚本、样式、示意图）
db/        数据库结构与迁移
docs/      文档与变更记录
tests/     回归与性能测试
build.mjs  构建脚本（输出 dist）
```

## 隐私与安全

- 课程原件、私有图片与图纸按登录身份读取，不公开访问。
- 参数与标准内容以正式标准和站内图纸为准，原理图与站内图纸已作区分标注。
- 测试与性能样本使用合成/虚构数据；请勿把真实生产资料提交到本仓库。

## 开发与发布

日常开发从远端最新提交创建分支，不使用早期本地备份直接推送。
接管状态见 [HANDOVER.md](HANDOVER.md)，离线回归见 [REGRESSION.md](REGRESSION.md)。
发布前先验证预览构建与自动回归，再发布经过验收的提交；
仅将 `public` 内的静态资源构建输出到 `dist` 发布，禁止把仓库根目录作为输出。

## 问题反馈

问题与建议请到 [Issues](https://github.com/Willia167/shuikou-knowledge/issues) 反馈。
