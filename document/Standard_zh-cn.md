# 开发规范

[English](Standard.md) | 简体中文

> 本文档中的「支持性」「项目结构」与「PWA 设置」对根项目及所有子项目同样适用。

## 支持性

- 支持 **Chrome** 与 **Safari**。
- 不支持「减少动效」（`prefers-reduced-motion`）相关设置。

## 项目结构

```text
<项目>/
├── index.html              主页面留在项目根
├── sw.js
├── data/
└── assets/
    ├── css/
    │   ├── nonstandard/    存放非标准属性 css 文件（webkit 相关 css 代码）；内部文件结构与 css/ 下目录结构一致，对应同名文件头 @import 本目录内的文件
    │   └── ...
    ├── js/
    │   └── ...
    ├── html/               子页面
    ├── sources/            第三方库
    ├── external/           针对外部库/资源的代码
    │   ├── css/
    │   │   └── nonstandard/
    │   └── js/
    ├── layout/             不同布局模版
    │   └── <布局名称>/      布局文件夹
    │       ├── css/
    │       │   └── nonstandard/
    │       ├── js/
    │       └── html/
    └── resources/          资源文件，共享
        ├── fonts/
        ├── img/
        ├── live2d/
        ├── icon/
        ├── meta/           feed、sitemap、manifest.json 与 file-cache.json
        └── logo/
```

## PWA 设置

- 每个项目有一个缓存前缀。
- 子项目嵌入主站时，自有 `localStorage`、`sessionStorage` 键与 IndexedDB 库名带 `pikapikapi:` 前缀，例如 `pikapikapi:takeout:theme`；独立部署时不带该前缀，例如 `takeout:theme`。
- Service Worker 缓存名为 `<项目>:cache:<版本>:<hash>`，根项目为 `pikapikapi:main:cache:<版本>:<hash>`。`hash`：对含 `schemaVersion` 与三个批次的清单 JSON 取 SHA-256 的前 16 位十六进制，批次含 `priority`、`mode` 与 `files`，文件项含 `path`、`hash` 与 `size`；文件哈希取该文件 SHA-256 的前 16 位十六进制。
- 数据库版本：取 `file-cache.json` 中 `version` 的整数主版本，如 `1.1.0` 取 `1`。

## 保留地址

所有项目的保留地址为 `/_cross_origin`，相对 `base_url`，完整路径为 `<domain-base-url>/_cross_origin`。

### 请求身份

- 除 `oauth=callback` 外，请求都需带 `identity` 查询参数，取值由项目配置给出。
- 缺少或未知取值返回 400 与 `unknown_identity`。
- 每个 `identity` 登记允许的回跳地址与允许调用该路径的来源域名。

### 跨域请求

跨域访问统一经这个地址转发，由[部署中间件](Deploy_zh-cn.md#中间件职责)实现。

### 授权

- 页面只提供挑战值与 `state`，其中 `state` 携带返回页。
- 令牌交换经中间件完成。

## 代码规范

- 命名：一律使用首字母小写的驼峰式。
- 来自语言或浏览器接口的名字保持原样，例如 `JSON`、`URL`、`DOM`、`CSS`、`ID`，以及 `Node` 与 `NodeFilter` 的成员名。
- 类名使用首字母大写的驼峰式。类名与常量名分属不同类别。
- 注释风格：优先使用英语注释，也允许中文；优先使用 `/** */` 的多行注释，也允许使用 `/* */` 与 `//`。
- `js` 代码风格：不允许使用任何 `var` 来声明。

## 分支命名 & 提交信息

- **新文章：**article/[title]-[yy|yymm|yymmdd] | atic:
- **文章、页面内容修改：** edit/[title]-[yymmdd] | edit:
- **短评：** briefnotes/[yymmdd] | bric:
- **备份：** backup/[yymmdd] | bakp:
- **新特性、功能：** feature/[description] | feat:
- **修正缺陷：** fix/[description] | fix:
- **重构、注释：** refactor/[description] | refc:
- **性能优化：** performance/[description] | perf:
- **配置、脚本：** config/[description] | conf:
- **文档：** document/[description] | docs:

## 常用命令

通过统一入口：

```shell
npm run blog -- <command> [args...]

# 或
bash script/blog.sh <command> [args...]
```

可以使用 `help` 命令来查看全部命令：

```shell
npm run blog -- help

# 或
bash script/blog.sh help
```

## 日期相关

项目内数据文件中的日期按 UTC+8 存储。

## 无障碍规范

| 元素 | alt | title | aria-label |
| --- | --- | --- | --- |
| 图片 | 加 | 加 | 加 |
| 视频、iframe | — | 加 | 加 |
| 无文字链接 | — | 加 | 加 |
| 图片链接、图片按钮 | — | 加 | 加 |
| 无文字按钮 | — | 加 | 加 |
| 有文字链接、按钮 | — | 不加 | 不加 |
| 输入框 | — | 加 | 加 |
| Mermaid 图表 | — | 使用 SVG `<title>` | 使用 `aria-labelledby` |

每个 `<img>` 都要有非空的 `alt`。图片所属的链接或按钮已有 `title` 和 `aria-label` 时，图片自身只添加 `alt`。同一元素的这些属性值应保持一致，并随语言、内容和操作状态同步更新。

用字母或符号表示功能的按钮（如 `B`、`h1`、`文`、`Ă`）按无文字按钮处理。仅含数字、符号或两者组合的按钮也视作无文字按钮。

Mermaid 图表使用 `accTitle` 和 `accDescr` 定义标题及描述，由 Mermaid 自动生成 SVG `<title>`、`<desc>`、`aria-labelledby` 和 `aria-describedby`。

## 文章相关

### 文章内链接

| 类型 | 规则 |
| --- | --- |
| 文章和导航 | 以 `/` 开头，从网站根目录写起。省略 `.md`，不手写 `#/`。目录首页保留末尾的 `/`。 |
| 资源文件下载和独立页面 | 相对于 `index.html` 书写。路径不以 `/` 开头。保留文件扩展名，并加上 `:ignore`。 |
| 图片和嵌入内容 | 相对于文章目录书写，通常为 `_media/<article>/<file>`。省略多余的 `./`；引用上级目录时使用 `../`。路径不以 `/` 开头。 |
| 当前文章内的锚点 | 使用 `#<heading-id>`。 |
| 外部链接 | 保留完整 URL 或所需协议，例如 `mailto:`。 |
| 原生 HTML | 相对于 `index.html` 书写。路径不以 `/` 开头。 |

### 写新的文章

1. 同目录内 `_sidebar.md` 内添加链接，路径基于 `index.html` 的路径（`docs`）。
2. 在 [tocdata.json.js](../docs/assets/js/config/tocdata.json.js) 中添加条目。

    ```javascript
    {
        "title": "",
        "createdTime": "",
        "type": "",
        "editedTime": "",
        "cover": "",
        "href": "",
        "baseUrl": ""
    }
    ```

    `cover` 为选填字段。`href` 指向文章，`baseUrl` 标识其所属父目录，两个路径均相对于 `index.html`。文章的 `type` 为 `content`，介绍页为 `intro`。
3. 【可选】在同目录内的 `_media/` 文件夹内创建对应文件夹，存放资源文件。引用方式遵循[文章内链接](#文章内链接)。
4. 【可选】创建评论区。
    - 内置评论放在 `docs/data/comments/content/<lang>/` 下，沿用文章的目录结构。
    - 创建其他外部评论区。

### 编辑文章

1. 修改 [tocdata.json.js](../docs/assets/js/config/tocdata.json.js) 内对应的 `editedTime` 字段。

### 归档文章 / 修改文章路径 / 重命名文章

1. 移动对应的 `.md` 文件与 `_media` 内资源文件存放的文件夹。
2. 修改 [tocdata.json.js](../docs/assets/js/config/tocdata.json.js) 内对应的 `cover`、`href` 与 `baseUrl` 字段。
3. 修改对应 `_sidebar.md` 内的链接。
4. 修改其他引用该文章的全部文章中的对应链接。
5. 将对应评论 JSON 移到新文章路径；若选用 Gitalk，则修改对应 Issue Tag 的链接。

**注意**：文章与资源文件夹一起移动时，图片的相对路径不变。相对于 `index.html` 的文件链接需要同步更新。

## 跨项目引用

| 项目 | 文件 | 内容 | 条数 |
| --- | --- | --- | --- |
| homepage | `assets/js/config.js` | 摄影图、文章链接和封面 | 49 |
| homepage | `assets/js/i18n.js` | 订阅源链接、各语言的博客根链接 | 4 |
| indexpage | `data/apps.json` | 博客根链接、homepage 地址 | 2 |
| light | `index.html` | 根项目的样式、脚本与订阅源 | 18 |
| light | `assets/js/config/config.js` | `basePath` 与 `fixUrl.prefix` | 2 |
| light | `assets/js/plugins/fixUrl.js` | 根项目共享 DOM 工具 | 1 |
| light | `assets/js/plugins/markdownHelper.js` | 根项目的目录数据、常量、DOM 工具和本地化工具 | 4 |
| takeout | `assets/resources/meta/default-source.json` | 根项目里的默认归档 | 2 |

这些地址按页面相对写法保存，替换方式见[部署说明](Deploy_zh-cn.md#中间件职责)。
