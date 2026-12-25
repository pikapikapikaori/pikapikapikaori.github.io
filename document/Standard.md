# Develop Standard

English | [简体中文](Standard_zh-cn.md)

> The "Support", "Project Structure" and "PWA Settings" sections in this document apply equally to the root project and all sub-projects.

## Support

- Supports **Chrome** and **Safari**.
- Does not support the "reduce motion" (`prefers-reduced-motion`) setting.

## Project Structure

```text
<project>/
├── index.html              Main page stays at the project root
├── sw.js
├── data/
└── assets/
    ├── css/
    │   ├── nonstandard/    Non-standard property CSS files (webkit-related CSS code); internal file structure matches that under css/, and the corresponding same-named file @imports the files in this directory at its head
    │   └── ...
    ├── js/
    │   └── ...
    ├── html/               Sub-pages
    ├── sources/            Third-party libraries
    ├── external/           Code for external libraries/resources
    │   ├── css/
    │   │   └── nonstandard/
    │   └── js/
    ├── layout/             Different layout templates
    │   └── <layout name>/      Layout folder
    │       ├── css/
    │       │   └── nonstandard/
    │       ├── js/
    │       └── html/
    └── resources/          Resource files, shared
        ├── fonts/
        ├── img/
        ├── live2d/
        ├── icon/
        ├── meta/           Feed, sitemap, manifest.json and file-cache.json
        └── logo/
```

## PWA Settings

- Each project has one cache prefix.
- When a sub-project is embedded in the main site, its own `localStorage` and `sessionStorage` keys and IndexedDB database names carry the `pikapikapi:` prefix, e.g. `pikapikapi:takeout:theme`; a standalone deployment omits it, e.g. `takeout:theme`.
- A service worker cache is named `<project>:cache:<version>:<hash>`; the root project uses `pikapikapi:main:cache:<version>:<hash>`. `hash`: take the first 16 hex characters of the SHA-256 of the manifest JSON that holds `schemaVersion` and the three batches; a batch holds `priority`, `mode` and `files`, and a file entry holds `path`, `hash` and `size`. Each file hash is the first 16 hex characters of that file's SHA-256.
- Database version: take the integer major version of `version` in `file-cache.json`, e.g. `1.1.0` gives `1`.

## Reserved Path

Every project uses `/_cross_origin` as its reserved path. It is relative to `base_url`, so the full path is `<domain-base-url>/_cross_origin`.

### Request Identity

- Except for `oauth=callback`, every request carries an `identity` query parameter. The value comes from the project configuration.
- A missing or unknown value returns 400 with `unknown_identity`.
- Each `identity` registers the allowed return addresses and the source domains allowed to call this path.

### Cross-Origin Requests

Cross-origin access goes through this path and is handled by the [deployment middleware](Deploy.md#middleware-duties).

### Authorization

- The page provides only the challenge and `state`, and `state` carries the return page.
- The token exchange goes through the middleware.

## Coding Standards

- Naming: always lower camel case.
- Names taken from the language or browser APIs stay as they are, e.g. `JSON`, `URL`, `DOM`, `CSS`, `ID`, and members of `Node` and `NodeFilter`.
- Class names use upper camel case. Class names are not constant names.
- Comment style: Prefer English comments; Chinese is also allowed. Prefer `/** */` multi-line comments; `/* */` and `//` are also allowed.
- `js` code style: Do not use `var` for any declaration.

## Branch Naming & Commit Message

- **New article:** article/[title]-[yy|yymm|yymmdd] | atic:
- **Edit articles & web pages:** edit/[title]-[yymmdd] | edit:
- **Brief comments:** briefnotes/[yymmdd] | bric:
- **Backup:** backup/[yymmdd] | bakp:
- **New feature:** feature/[description] | feat:
- **Bug fixing:** fix/[description] | fix:
- **Refactor & Annotations:** refactor/[description] | refc:
- **Performance:** performance/[description] | perf:
- **Config & Scripts:** config/[description] | conf:
- **Document:** document/[description] | docs:

## Common Commands

Via the unified entry point:

```shell
npm run blog -- <command> [args...]

# Or
bash script/blog.sh <command> [args...]
```

The `help` command is provided to view all commands:

```shell
npm run blog -- help

# Or
bash script/blog.sh help
```

## Dates

Dates in project data files are stored as UTC+8.

## Accessibility Standards

| Element | alt | title | aria-label |
| --- | --- | --- | --- |
| Images | Add | Add | Add |
| Videos and iframes | — | Add | Add |
| Links without text | — | Add | Add |
| Image links and image buttons | — | Add | Add |
| Buttons without text | — | Add | Add |
| Links and buttons with text | — | Omit | Omit |
| Input fields | — | Add | Add |
| Mermaid diagrams | — | Use SVG `<title>` | Use `aria-labelledby` |

Every `<img>` needs nonempty `alt` text. When the enclosing link or button already has `title` and `aria-label`, add only `alt` to the image. Keep these attributes identical on each element and update them together when the language, content, or action changes.

Treat buttons that use letters or symbols as icons (such as `B`, `h1`, `文`, and `Ă`) as buttons without text. The same rule applies to buttons that contain only numbers, symbols, or a combination of the two.

Define the diagram title and description with `accTitle` and `accDescr` so Mermaid can generate the SVG `<title>` and `<desc>` elements and the `aria-labelledby` and `aria-describedby` attributes.

## Article-Related

### Links in Articles

| Type | Rule |
| --- | --- |
| Articles and navigation | Start with `/` and write the path from the website root. Omit `.md` and do not write `#/` manually. Keep the trailing `/` for a directory homepage. |
| Resource downloads and standalone pages | Write paths relative to `index.html`, without a leading `/`. Keep the file extension and add `:ignore`. |
| Images and embedded content | Use a path relative to the article, normally `_media/<article>/<file>`. Omit a redundant `./`; use `../` when referencing a parent directory. Do not start the path with `/`. |
| Anchors within the current article | Use `#<heading-id>`. |
| External links | Keep the complete URL or the required scheme, such as `mailto:`. |
| Raw HTML | Write paths relative to `index.html`, without a leading `/`. |

### Writing a New Article

1. Add a link in `_sidebar.md` in the same directory. The path is based on the path of `index.html` (`docs`).
2. Add an entry to [tocdata.json.js](../docs/assets/js/config/tocdata.json.js).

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

    `cover` is optional. `href` links to the article and `baseUrl` identifies its parent directory; both paths are relative to `index.html`. Set `type` to `content` for an article or `intro` for an introduction page.
3. [Optional] In the `_media/` folder in the same directory, create a corresponding folder to store resource files. Follow [Links in Articles](#links-in-articles) when referencing them.
4. [Optional] Create a comment section.
    - For built-in comments, mirror the article path under `docs/data/comments/content/<lang>/`.
    - Set up an external comment system.

### Editing an Article

1. Modify the corresponding `editedTime` field in [tocdata.json.js](../docs/assets/js/config/tocdata.json.js).

### Archiving an Article / Modifying an Article Path / Renaming an Article

1. Move the corresponding `.md` file and the folder storing resource files in `_media`.
2. Modify the corresponding `cover`, `href`, and `baseUrl` fields in [tocdata.json.js](../docs/assets/js/config/tocdata.json.js).
3. Modify the link in the corresponding `_sidebar.md`.
4. Modify the corresponding links in all other articles that reference this article.
5. Move the corresponding comment JSON to the new article path. If Gitalk is selected instead, update its Issue Tag link.

**Note**: When an article and its resource folder move together, relative image paths remain unchanged. Update file links written relative to `index.html`.

## Cross-Project References

| Project | File | Content | Count |
| --- | --- | --- | --- |
| homepage | `assets/js/config.js` | Photographs, article links and covers | 33 |
| homepage | `assets/js/i18n.js` | Feed link, blog root link for each language | 4 |
| indexpage | `data/apps.json` | Blog root link, homepage address | 2 |
| light | `index.html` | Styles, scripts, and feed from the root project | 18 |
| light | `assets/js/config/config.js` | `basePath` and `fixUrl.prefix` | 2 |
| light | `assets/js/plugins/fixUrl.js` | Shared DOM utilities from the root project | 1 |
| light | `assets/js/plugins/markdownHelper.js` | Table of contents data, constants, DOM and localization utilities from the root project | 4 |
| takeout | `assets/resources/meta/default-source.json` | Default archives in the root project | 2 |

These addresses are stored as page-relative paths; see [Deployment](Deploy.md#middleware-duties) for how they are replaced.
