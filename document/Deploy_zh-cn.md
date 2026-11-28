# 部署说明

[English](./Deploy.md) | 简体中文

## 中间件职责

- 路径替换
  - 目录路径：以 `/` 结尾的路径返回 `index.html`。
  - 独立部署：域名根路径重写为对应子项目目录。
- 请求头
  - 缓存：静态文件使用较长缓存时间，`sw.js` 与缓存清单不进缓存。
  - 静态跨域：静态响应只加 `Access-Control-Allow-Origin: *`，供简单请求使用。
- 内容替换
  - 相对地址替换：跨项目地址在下发前替换为主站地址。
  - 配置替换：要开启需要中间件的功能时，替换启用对应功能的配置项。
  - 清单身份：按请求来源把 `manifest.json` 的 `id` 替换为对应的部署地址。
  - 社交预览：把 `index.html` 中的 `og:url` 与 `og:image` 相对地址展开为绝对地址。
- 数据安全：接入外部应用时所需的 ID 与 Secret 统一通过中间件代理，中间件进行转发的时候丢弃前端的 ID 与 Secret 并使用未暴露的版本，防止 ID 与 Secret 泄露。
- 保留地址：必须要后端实现的功能，前端会将所需内容与请求必须的信息（如请求头）转发至保留地址，中间件利用保留地址进行中转，来提供最基础的转发功能。详见[开发规范](./Standard_zh-cn.md)中[保留地址](./Standard_zh-cn.md#保留地址)。
  - OAuth 登记：每个服务只登记一个回调地址，即部署域名的 `baseUrl` 加上保留地址，再加回调查询字符串。例：`https://pikapikapi.com/_cross_origin?oauth=callback`。

## 白名单

- 代理目标：仅支持项目中必须的目标地址。
- 调用来源：中间件对保留地址以 `Origin` 头判断来源，名单外的来源拒绝；无 `Origin` 头的请求允许，图片与同源 GET 请求不带该头。

## Cloudflare

- 使用 R2 存储以支持大文件，中间件使用 Cloudflare Worker。
- 中间件把存储桶绑定为 `R2_BUCKET`。
- 密钥取自环境变量 `BANGUMI_CLIENT_ID`、`BANGUMI_CLIENT_SECRET`、`GITHUB_CLIENT_ID`、`GITHUB_CLIENT_SECRET`。

## GitHub Pages

- 没有中间件，保留地址不可用，无文件响应头缓存设置，跨域失败。
- 目录地址由 Pages 自动补 `index.html`，不需要额外规则。
