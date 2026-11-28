# Master_potato

一个只用黑白灰的感悟本。

在 `entries/` 里丢一个 Markdown 文件，推上去，几秒后就变成一个可以分享的网站：
时间线、标签筛选、搜索、深色模式、RSS，全都自带。

**零依赖**——没有 `npm install`，没有构建链，`node scripts/build.js` 就完事。
生成的只是一个静态页面，扔哪都能跑（GitHub Pages / Vercel / 自己的服务器）。

---

## 它长什么样

- 黑白极简：没有彩色、没有阴影、没有圆角，只有字和线
- 首页按月份分组的时间线，每篇显示日期、标题、摘要、标签、阅读时长
- 点进去是干净的阅读页，有上一个 / 下一个
- 顶部能搜索，也能按标签筛
- 右上角切换深色 / 浅色，会记住你的选择
- 自动生成 `feed.xml`，能被 RSS 阅读器订阅

---

## 快速开始

需要 Node 18 或更新的版本。

```bash
# 本地预览（构建 + 起一个本地服务）
npm run dev
# 打开 http://localhost:4173
```

只想要构建结果：

```bash
npm run build     # 输出到 dist/
```

---

## 怎么发一篇感悟

### 方式一：命令行（推荐，最快）

```bash
npm run new -- "关于早睡这件事" --tags 生活,习惯 --mood 🌙
```

它会在 `entries/` 下建好 `2026-11-29-关于早睡这件事.md`，带好 frontmatter，
你只管往里写正文。

### 方式二：直接在 GitHub 网页上写

手机上最方便的一种，不需要装任何东西：

1. 打开仓库，进入 `entries/` 目录
2. 右上角 **Add file → Create new file**
3. 文件名这么写：`2026-11-29-随便什么标题.md`
   （前面的日期很重要，它决定文章排在哪一天）
4. 内容照这个格式写：

   ```markdown
   ---
   title: 随便什么标题
   date: 2026-11-29
   tags: [生活, 心态]
   mood: 🌤
   ---

   正文从这里开始……
   ```

5. 拉到底，点 **Commit changes**

几秒后 GitHub Actions 会自动构建并发布，刷新网站就能看到。

### 方式三：复制模板

`entries/_模板.md` 是现成的空壳，复制一份、改名、填内容即可。
（文件名以 `_` 开头的会被跳过，所以模板本身不会显示在网站上。）

---

## 文件格式

每篇文章就是一个 `.md` 文件，开头两行 `---` 之间是元信息：

```markdown
---
title: 标题          # 不写就用正文里的第一个 # 标题，或文件名
date: 2026-11-29     # 不写就用文件名开头的日期
tags: [生活, 读书]    # 也可以写成 tags: 生活, 读书
mood: 🌤             # 可选，一个小表情
summary: 一句话摘要   # 可选，不写就自动截取正文开头
draft: false         # 改成 true 就不发布
---
```

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `title` | 否 | 不写会自动推断 |
| `date` | 否 | 强烈建议写，决定排序 |
| `tags` | 否 | 用来筛选，数量不限 |
| `mood` | 否 | 显示在日期旁边的小表情 |
| `summary` | 否 | 列表页和 RSS 里的摘要 |
| `draft` | 否 | `true` 时跳过这篇，适合写一半的草稿 |

文件名建议：`日期-标题.md`，例如 `2026-11-29-慢慢来比较快.md`。
文件名就是文章的链接地址，别用 `/ \ : * ? " < > |` 这些字符。

---

## 支持的 Markdown

标题、段落、**粗体**、*斜体*、~~删除线~~、`==高亮==`、行内代码、代码块、
引用、有序 / 无序 / 嵌套列表、分割线、表格、链接、图片、裸链接、行尾双空格换行。

图片可以直接放在仓库里，然后这样引用：

```markdown
![图片说明](./images/xxx.jpg)
```

---

## 发布到 GitHub Pages

只有第一次需要做，之后每次 push 都会自动发布。

1. 在 GitHub 新建一个仓库，比如叫 `potato`（公开 / 私有都行，Pages 需要公开账号或 Pro）
2. 把这个项目推上去：

   ```bash
   git init
   git add .
   git commit -m "第一篇"
   git branch -M main
   git remote add origin https://github.com/masterpotato161616/potato.git
   git push -u origin main
   ```

3. 打开仓库 → **Settings → Pages**
4. 在 **Build and deployment → Source** 里选 **GitHub Actions**
5. 回到 **Actions** 标签，等第一次构建跑完（大约一分钟）
6. 网址是 `https://masterpotato161616.github.io/potato/`

之后想发新文章，只要在 `entries/` 里加文件、commit，等半分钟就好。

> 部署后记得把 `site.config.json` 里的 `url` 改成上面的网址，
> 这样 RSS 里的链接才是完整地址。

---

## 自定义

所有能改的都在 `site.config.json`：

```json
{
  "title": "Master_potato",
  "subtitle": "把想通的事种下来",
  "description": "我的感悟本，记录那些想通的瞬间。",
  "author": "Master_potato",
  "url": "https://masterpotato161616.github.io/potato",
  "github": "https://github.com/masterpotato161616/potato",
  "footer": "写下来，才算真的想清楚"
}
```

整站是黑白灰三种颜色，没有阴影、没有圆角、没有彩色。
想调深浅只改 `site/assets/style.css` 最上面那一组变量就够了，深色模式的变量紧跟在下面：

| 变量 | 作用 |
| --- | --- |
| `--bg` / `--fg` | 背景色 / 文字色 |
| `--muted` | 日期、摘要、页脚这类次要文字 |
| `--line` | 分隔线 |
| `--invert-fg` | 选中标签上的反色文字 |

---

## 目录结构

```
potato/
├─ entries/                 ← 你只需要管这里
│  ├─ 2026-11-29-慢慢来比较快.md
│  └─ _模板.md              ← 以 _ 开头的文件不会发布
├─ site/
│  ├─ index.html            ← 页面骨架
│  └─ assets/
│     ├─ style.css          ← 样式（配色变量在顶部）
│     └─ app.js             ← 列表、搜索、标签、路由
├─ scripts/
│  ├─ build.js              ← 构建：Markdown → dist/
│  ├─ new.js                ← 新建文章
│  ├─ serve.js              ← 本地预览服务
│  └─ lib/markdown.js       ← 自己写的迷你 Markdown 渲染器
├─ .github/workflows/deploy.yml
├─ site.config.json         ← 站点名字、简介、链接
└─ package.json
```

`dist/` 是构建产物，已经在 `.gitignore` 里了，不用提交。

---

## 常见问题

**文章没出现？**
检查 `draft` 是不是 `true`，文件名是不是以 `_` 或 `.` 开头，以及 `date` 有没有写错格式。

**排序不对？**
排序只看 `date`。同一天的多篇按文件名倒序。

**想要独立域名？**
在仓库 Settings → Pages → Custom domain 填你的域名，或者在仓库根目录加一个 `CNAME` 文件。

**想去掉页脚的 GitHub 链接？**
把 `site.config.json` 里的 `github` 留空就行。

**想在文章里插 HTML？**
默认会把 HTML 转义掉，稳妥。真需要的话，改 `scripts/lib/markdown.js` 里 `esc()` 的调用。

---

## License

MIT。拿去改成自己的就好。
