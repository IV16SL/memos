# Memos

> [English](./README.md)

<img src="./web/public/logo.webp" alt="" width="96" align="right">

**你的想法，你的数据，由你做主。**

Memos 是你的笔记时间线，它属于你。用 Markdown 写作，几秒就能发布，并自由选择每条 memo 的可见范围：仅自己、受邀的人，或任何有链接的人。

**[用 Docker 运行](#快速开始)** · **[在线实例](https://memos.huanjue.me/)** · [阅读文档](https://usememos.com/docs)

[![GitHub stars](https://img.shields.io/github/stars/IV16SL/memos?style=flat-square&logo=github&label=Stars)](https://github.com/IV16SL/memos)
[![MIT license](https://img.shields.io/github/license/IV16SL/memos?style=flat-square)](LICENSE)

<img src="https://raw.githubusercontent.com/usememos/.github/refs/heads/main/assets/demo.png" alt="Memos 时间线：编辑器与最近的 memo" height="512" />

## 关于此 Fork

这是 [usememos/memos](https://github.com/usememos/memos) 的个人 Fork，为
[memos.huanjue.me](https://memos.huanjue.me/) 实例而维护，与上游没有隶属关系。它的改动已经多到
不再是"上游加几个小补丁"，开发方向是自己的。上游行为的 bug 与上游的功能需求请去上游提；
这里的 issue 应该只关于这个 Fork。

### 部署

生产环境跑在 **Vercel Serverless（Go）+ Supabase Postgres + S3 兼容附件存储**（目前是
Telegram 后端的 S3 网关，Cloudflare R2 保留作回滚）上，而不是下面的 Docker 镜像。想跑这个 Fork，请从源码构建（`cd web && pnpm install && pnpm build`，然后
`go run ./cmd/memos`）。关于页会显示部署的 commit SHA；拿不到 VCS 元数据时，版本号回退到写死
的 `YY.MM`（见 `serverless/serverless.go`）。本 Fork 不打 release tag，也不发布 Docker 镜像。

### 与上游的不同

- **认证** — TOTP 两步验证，以及 Passkey（WebAuthn）登录、注册与开通，私有实例同样可用。
  登录页把 SSO 和 Passkey 并排显示，不再自动跳转到 SSO。
- **Markdown** — 在 GFM 之外：callout 提示框（`> [!NOTE]` 等五种，可自定义标题）、高亮
  （`==文字==`）、剧透遮罩（`||文字||`，点击揭开）、颜色色块（行内代码写 CSS 颜色带色点）。
  加粗以标点结尾、后跟汉字时能正确渲染（`**前沿（frontier）**这种`）；snippet 不再把中文
  塌缩到第一个空格处，块级公式也不再与上下文粘连。
- **图表** — `mermaid` 代码块改用 Pele 渲染（替代 mermaid.js），并开启 `autoDirection`，
  过宽的图在窄容器里会自动翻转方向（上游的 Pele 集成没有开这个）；`` ```plot `` 代码块用
  ECharts 渲染二维数学图形（提示框跟随浅色/深色主题），`` ```markmap `` 围栏渲染交互式
  思维导图。
- **地图** — 位置搜索改用高德地图（Amap）替代 Leaflet，优先搜索附近地点，含 GCJ-02 转换。
- **数学** — KaTeX 0.19.x 直接渲染，启用 mhchem 以支持化学式。编辑器仍用经典的
  CodeMirror + react-markdown 组合，没有跟进上游的新编辑器。
- **编辑器与时间线** — 任务列表显示进度条，已完成的项加删除线；评论可以回复到具体某条
  评论；空间与保存的视图可以拖拽排序；新 memo 的默认可见性跟随写作位置；图标选择器提供
  完整的 Lucide 图标集。
- **附件** — S3 附件经短效预签名 URL 提供（不受 serverless 回包大小上限影响），大文件
  分块上传。
- **品牌** — HuanMark 标志与关于页；仓库链接指向本 Fork；robots.txt 屏蔽 AI 爬虫、保留
  搜索引擎。
- **Serverless** — 通知邮件同步发送，并按收件人语言本地化；503 时不再泄露初始化错误的
  细节；refresh token 绕过单实例的用户设置缓存，会话在多个 serverless 实例间不掉登录。

### 上游同步

上游采用 cherry-pick 方式跟进，不直接合并：后端、安全与数据正确性修复每周分拣后选择性拉取
（评论模型重构——评论即为带 parent 的 memo——就是这样进来的）；上游的新编辑器路径与 UI 改动
一般跳过。上一次与上游的完整 merge-base 是 2026-10-10。不要默认某个上游新改动已经在这里，
先跑 `git cherry main upstream/main` 确认。

## 为什么选择 Memos？

- **先写下来** — 不用选标题、不用建文件夹，就能保存一个想法。Memos 用 Markdown 写作，可以插入图片和文件。
- **以后找得到** — 搜索、按标签筛选，或按日期回顾时间线。重要的钉住，常用的筛选条件存为视图。
- **属于你** — 自行托管，[零遥测](https://usememos.com/features/data-ownership)、[MIT 开源协议](LICENSE)，所有 memo 都能完整导出。
- **想分享时再分享** — 新 memo 默认私密。想分享时再设为登录用户可见或公开。

## 快速开始

> 本 Fork 的生产实例跑在 Vercel Serverless 上（见[关于此 Fork](#关于此-fork)）；下面的镜像是
> 上游的构建，不是本 Fork 的。

用 Docker 运行 Memos：

```bash
docker run -d \
  --name memos \
  -p 5230:5230 \
  -v ~/.memos:/var/opt/memos \
  neosmemo/memos:stable
```

其他安装方式见[部署指南](https://usememos.com/docs/deploy)。

## 获取帮助

发现本 Fork 的 bug？[提交 issue](https://github.com/IV16SL/memos/issues/new/choose)。上游行为与功能需求请见 [usememos/memos](https://github.com/usememos/memos)。
