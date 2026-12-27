# Deployment

English | [简体中文](Deploy_zh-cn.md)

## Deployment Configuration

- Set `domain` in [`prebuild.py`](../script/python/prebuild.py) to the main site's public URL without a trailing slash, for example `domain = 'https://example.com/blog'`. Run the prebuild again to update the absolute URLs in the feed and sitemap.

## Middleware Duties

- Path replacement
  - Directory paths: a path ending with `/` serves `index.html`.
  - Independent deployment: the domain root path is rewritten to the corresponding sub-project directory.
- Response headers
  - Caching: static files use long cache lifetimes, while `sw.js` and the cache manifests are never cached.
  - Static cross-origin: static responses only add `Access-Control-Allow-Origin: *`, for simple requests.
- Content replacement
  - Relative address replacement: cross-project addresses are rewritten to the main site address before delivery.
  - Configuration replacement: when a feature that needs the middleware should be on, the configuration item that enables it is replaced.
  - Manifest identity: the `id` in `manifest.json` is replaced with the deployment address, chosen by the request host.
  - Social preview: the relative `og:url` and `og:image` in `index.html` are expanded to absolute addresses.
- Data safety: the ID and Secret that external applications need go through the middleware proxy. When forwarding, the middleware discards the ID and Secret sent by the front end and uses the versions that were never exposed, so they do not leak.
- Reserved path: some features must run on a backend. For those, the front end forwards what it needs, plus the information the request requires such as request headers, to the reserved path, and the middleware relays through that path to provide basic forwarding. See the [reserved path](Standard.md#reserved-path) section of the develop standard.
  - OAuth registration: one callback address per service, made of the deployment domain's `baseUrl`, the reserved path, and the callback query string. Example: `https://pikapikapi.com/_cross_origin?oauth=callback`.

## Allowlists

- Proxy targets: only the target addresses the project needs.
- Call origins: for the reserved path the middleware judges the origin by the `Origin` header and rejects sources outside the list; requests without an `Origin` header are allowed because image and same-origin GET requests omit it.

## Cloudflare

- Uses R2 storage for large files, and Cloudflare Worker as the middleware.
- The middleware binds the bucket as `R2_BUCKET`.
- Secrets come from the environment variables `BANGUMI_CLIENT_ID`, `BANGUMI_CLIENT_SECRET`, `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`.

## GitHub Pages

- There is no middleware, so the reserved path is unavailable, response headers carry no cache settings, and cross-origin requests fail.
- Directory addresses resolve to `index.html` without extra rules.

## Cross-Project References

These files use relative paths to reference other projects. See [Middleware Duties](#middleware-duties) for how the middleware rewrites addresses for standalone deployments.

| Project | File | Content | Count |
| --- | --- | --- | --- |
| homepage | `assets/js/config.js` | Photographs, article links and covers | 49 |
| homepage | `assets/js/i18n.js` | Feed link, blog root link for each language | 4 |
| indexpage | `data/apps.json` | Blog root link, homepage address | 2 |
| light | `index.html` | Styles, scripts, and feed from the root project | 19 |
| light | `assets/js/config/config.js` | `basePath` | 1 |
| light | `assets/js/plugins/markdownHelper.js` | Table of contents data, constants, DOM and localization utilities from the root project | 4 |
| takeout | `assets/resources/meta/default-source.json` | Default archives in the root project | 2 |
