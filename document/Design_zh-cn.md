# 设计范式

[English](Design.md) | 简体中文

> 短评集（`zh-cn/writings/BriefComments.md`）采用独立设计。

## 默认主题

### 断点

| 断点 | 媒体查询 | 用途 |
| --- | --- | --- |
| 宽屏 | `screen and (min-width: 1001px)` | 展开分栏和宽屏控件 |
| 默认（标准屏） | — | 以 769–1000px 为基础布局 |
| 窄屏 | `screen and (max-width: 768px)` | 窄屏布局的判定基准 |
| 超窄 | `screen and (max-width: 400px)` | 超窄视口下的进一步收窄 |

### 变量命名

框架变量写作 `--global-<name>-<level>-<suffix>`。`level` 和 `suffix` 可按需省略。

以 `normal` 为中档，每侧最多五档。`strong` 一侧由近到远依次为 `semi-strong`、`strong`、`very-strong`、`extra-strong`、`ultra-strong`。`weak` 一侧同理。`none` 表示零值，`full` 表示满值。

| 变量语义 | 变量名称 | 变量后缀 | 备注 |
| --- | --- | --- | --- |
| 主题色 | `theme-color` | `weak` / `strong` | 按明度分档。`blur` 调整透明度，`light` 混入白色，`dark` 用于反色文字 |
| 透明度 | `opacity` | `weak` / `strong` | `none` 为 0、`full` 为 1 |
| 边框 | `border` | `weak` / `strong` | 除 `weak` 为点线外，均为实线 |
| 边框宽度 | `border-<level>-width` | — | 与 `border` 同档 |
| 内阴影 | `inset-box-shadow` | `weak` / `strong` | 用于实心按钮的内圈 |
| 内阴影宽度 | `inset-box-shadow-<level>-width` | — | 与 `inset-box-shadow` 同档 |
| 圆角 | `border-radius` | `small` / `big` | `none` 是直角、`round` 是圆形 |
| 裁剪 | `clip-path-vertical` | `none` / `full` | 垂直方向上从顶边展开 / 折叠的两个端点 |
| 过渡时长 | `transition-duration` | `fast` / `slow` | 悬停反馈默认用 `normal` |
| 变换比 | `transform-ratio` | `small` / `big` | 供悬停、选中、按下的缩放取用 |
| 容器尺寸 | `container-width`、`container-height`、`content-width`、`sidebar-width` | — | 文章内容器、正文栏、侧栏 |

| 过渡变量 | 覆盖的属性 |
| --- | --- |
| `transition-color` | `color`、`text-decoration-color`、`border-color`、`outline-color`、`box-shadow`、`background-color` |
| `transition-transform` | `transform` |
| `transition-font` | `font-weight` |
| `transition-filter` | `opacity`、`filter` |
| `transition-open-vertical`、`transition-close-vertical` | `clip-path`、`visibility` |

### 交互标准

#### 四级阶梯

| 级 | 语义 | 变量后缀 | 代表色变量 |
| --- | --- | --- | --- |
| -1 | 禁用（`:disabled`） | `disabled` | — |
| 0 | 静止 | `rest` | — |
| 1 | 悬停（`:hover`） | `hover` | `accent-level-1` |
| 2 | 选中（`.active`）、展开或文本框聚焦（`:focus`） | `active` | `accent-level-2` |
| 3 | 按下（`:active`） | `press` | `accent-level-3`，空心描边用 `accent-level-4` |

选中项悬停时保持 `active`，按下期间用 `press`。禁用控件不响应交互。

键盘焦点（`:focus-visible`）独立于四级阶梯。文本框用描边表示焦点，其他可交互元素使用焦点环。

### 组件类型

状态变量写作 `--global-<name>-<suffix>`。表中列出 `name (属性)`，后缀见四级阶梯。每个属性只定义需要的状态。同组控件仅在该属性的所有状态取值都一致时共用整组变量。

| 类型 | 分组 | 覆盖元素 | 变量名称 | 缺失等级 | 鼠标指针样式 | 备注 |
| --- | --- | --- | --- | --- | --- | --- |
| **导航链接** | 链接 | 顶栏、侧栏、Docsify 标签页、TOC 切换器、面包屑 | `nav-bar (border-bottom-color、border-left-color)`、`nav-text (color)`、`nav-font-weight (font-weight)`、`link-opacity (opacity)` | `press` | `pointer`，已选标签和 TOC 切换项用 `default` | 顶栏和侧栏静止时用 `--global-sidebar-text-color`。当前页的面包屑保持选中。 |
| **非标准导航链接（按钮）** | 链接 | 顶栏里带子菜单的项 | `nav-bar (border-bottom-color)`、`nav-text (color)`、`nav-font-weight (font-weight)`、`link-opacity (opacity)` | `press` | `pointer` | 展开时用 `active`。 |
| **正文文字链接 1** | 链接 | 正文和封面中的内联链接、内置评论正文链接与引用摘要 | `inline-link-decoration (text-decoration-color)`、`link-opacity (opacity)` | `active`、`press` | `pointer` | 下划线从 `accent-level-2` 起。 |
| **正文文字链接 2** | 链接 | 站名、标题锚点、`summary`、搜索结果、评论排序、长评论展开与收起、Gitalk 链接和用户名 | `link-decoration (text-decoration-color)`、`link-opacity (opacity)` | `press` | `pointer` | 静止时下划线透明。展开后，`summary` 或 Gitalk 用户名用 `active`。 |
| **组合文字链接** | 链接 | 文章分页 | `composite-link-opacity (opacity)`、`composite-link-secondary-opacity (opacity)`、`link-decoration (text-decoration-color)` | `active`、`press` | `pointer`，禁用时用 `not-allowed` | 普通和注目是两种静止样式。禁用时仅正文加中划线。 |
| **正文图标链接** | 链接 | 关于页图标 | `icon-link-scale (transform)`、`link-opacity (opacity)` | `active` | `pointer` | — |
| **正文图片链接** | 链接 | 目录卡片、站点卡片、Gitalk 登录图标 | `image-link-scale (transform)`、`image-link-filter (filter)`、`link-opacity (opacity)` | `active`、`press` | `pointer` | 外框固定，裁切溢出部分。 |
| **输入框** | 输入 | 页码框、Gitalk 编辑框 | `input (background-color)`、`input-border (border)`、`input-opacity (opacity)` | `press` | `text` | Gitalk 预览区沿用 `--global-input-rest` 的透明底色。 |
| **满宽输入框（带清除按钮）** | 输入 | 侧栏搜索框 | `input (background-color)`、`input-border (border-block)`、`input-opacity (opacity)` | `press` | `text`，清除按钮用 `pointer` | 清除按钮使用表面（空心）按钮样式。 |
| **复选框** | 输入 | 任务列表、视频循环播放选项 | `checkbox (background-color)`、`checkbox-border (border)`、`checkbox-mark (color)` | — | `pointer` | 选中和部分选中都表示 `active`。两者悬停和按下时分别用 `selected-hover`、`selected-press`。 |
| **下拉选择框** | 输入 | 单选和多选列表 | `input-border (border)`、`select (background-color)`、`input-opacity (opacity)` | — | `pointer` | 触发按钮静止时用 `--global-input-rest`，展开时用 `active`。 |
| **滑条输入框** | 输入 | 色相、视频进度和音量滑条 | `slider (background-color)`、`slider-border (border)`、`slider-scale (transform)`、`input-opacity (opacity)` | `active` | `pointer` | `data-progress` 决定轨道的填充位置。 |
| **幽灵图标** | 按钮 | 小组件、侧栏开关、回顶部、阅读进度环、评论点赞、编辑和回复、封面箭头 | `button-scale (transform)`、`button-opacity (opacity)` | `active` | `pointer` | 仅缩放图标。 |
| **选择类色卡** | 按钮 | 主题预设、颜色预设 | `swatch-border (border)`、`button-scale (transform)`、`button-opacity (opacity)` | — | `pointer` | — |
| **表面（空心）按钮** | 按钮 | 分页箭头、清空搜索、大图切换、Gitalk 预览、字号预设、Mermaid 复位、视频播放器按钮 | `surface-hollow (background-color)`、`surface-hollow-border (border)`、`surface-hollow-text (color)`、`button-opacity (opacity)` | — | `pointer` | 静止时底色透明，文字与描边同档。播放器的独立按钮沿用组件浮窗的底色和背景模糊。 |
| **表面（实心）按钮** | 按钮 | Gitalk 登录与发布、封面主按钮、复制代码 | `surface-solid (background-color)`、`surface-solid-border (border)`、`surface-solid-inset-ring (box-shadow)`、`button-opacity (opacity)` | — | `pointer` | 选中时用内圈强调。 |
| **状态指示器** | 指示器 | 小组件分页圆点 | `indicator-border (border)`、`indicator-background (background-color)`、`indicator-opacity (opacity)` | `hover`、`press` | — | 不可交互。 |
| **浮窗可交互元素（链接、按钮）** | 下拉浮窗 | 顶栏菜单链接、Gitalk 菜单操作和项目链接、选择框选项 | `popup-item (background-color)`、`popup-item-text (color)`、`popup-item-font-weight (font-weight)` | — | `pointer`，当前项不可操作时用 `default` | 键盘聚焦只加焦点环，保留静止或选中底色。 |

点击后图标或文字发生变化的按钮不设激活态（`active`）。

### 其他组件

#### 引导线

引导线默认宽 `0.125em`，随导航项自身的字号缩放。静止时，标签页和目录切换器显示底线，三级目录左侧显示侧边底线，宽度均为 `--global-border-normal-width`，颜色为 `--global-border-color`。仅在悬停或选中时，引导线才覆盖该项的底线，颜色分别为 `--global-nav-bar-hover` 和 `--global-nav-bar-active`。覆盖时，线宽加上底线宽度，使突出部分仍宽 `0.125em`，与没有底线的引导线在视觉上保持一致。同组导航项用内边距分隔，让引导线连续相接。

#### 表格

| 悬停等级 | 作用范围 | 变量名称 |
| --- | --- | --- |
| 0 | 表头始终静止 | — |
| 1 | 跨行单元格所在的行组 | `table-group (background-color)` |
| 2 | 指针所在行的非跨行单元格 | `table-row (background-color)` |

#### 浮窗

浮窗默认使用 `--global-el-border-radius`。点击外部或焦点移出时，菜单和选择框收起。

| 类型 | 覆盖元素 | 变量名称 | 备注 |
| --- | --- | --- | --- |
| **组件浮窗** | 主题、颜色、字号浮窗，播放器进度和音量面板、时间预览、更多菜单及通知 | `popup-widget-bg (background-color)`、`popup-widget-border (border)`、`popup-widget-backdrop-filter (backdrop-filter)` | 半透明底，模糊背景 |
| **常规浮窗** | 顶栏下拉菜单、Gitalk 用户菜单、下拉选择框列表、读者评论卡片、关于页右侧面板、个人十佳卡片、视频画面 | `popup-regular-bg (background-color)`、`popup-regular-border (border)` | — |
| **突出浮窗** | 内置评论和 Gitalk 中的博主评论 | `popup-highlight-bg (background-color)`、`popup-highlight-border (border)` | 沿用常规浮窗的边框，以底色区分作者。 |

#### 下拉浮窗

沿用常规浮窗的背景和边框。圆角使用 `--global-control-border-radius`（默认 `0.3125rem`），分隔线使用 `--global-popup-item-divider`。

## Swiss 主题

Swiss 沿用默认主题的控件分组和状态变量，以纸色、墨色和灰色为主。主题色仅用于文章报头短线、页脚顶线、链接悬停或选中时的下划线、文本高亮与选区、滑块和轨道。

- **导航** 引导线宽 `0.1875em`，随导航项自身的字号缩放。标签页和目录切换器静止时保留同宽的灰色底线。顶栏、侧栏、标签页和目录切换器的选中项统一用 700 字重。
- **链接** 正文文字链接 1 静止时用墨色下划线，正文文字链接 2 用透明下划线。两类链接悬停时都用主题色，第二类选中时也用主题色。图片链接悬停时用灰度和内框代替缩放。
- **色卡** 选中标记画在边框内，外侧留给键盘焦点环。
- **输入** 搜索框和页码框只保留下边框。复选框悬停和按下时纸墨反转。下拉选择框用 `select-text (color)` 控制触发按钮的字色。
- **滑条** 轨道和滑块的描边均为 `0.125rem`，滑块不缩放。
- **浮窗** 直角、无阴影，组件浮窗不模糊背景。下拉浮窗的整行在悬停、选中和按下时纸墨反转。

### 特殊组件类型

| 类型 | 分组 | 覆盖元素 | 变量名称 | 缺失等级 | 鼠标指针样式 | 备注 |
| --- | --- | --- | --- | --- | --- | --- |
| **不带激活态按钮** | 按钮 | 回顶部、分页箭头、清空搜索、大图切换、Mermaid 复位、评论点赞、编辑和回复、视频快退、快进和 AirPlay | `surface-hollow (background-color)`、`surface-hollow-border (border)`、`surface-hollow-text (color)`、`button-opacity (opacity)` | `active` | `pointer` | 静止时纸底墨色字，悬停或按下时纸墨反转 |
| **带激活态按钮** | 按钮 | 侧栏和浮窗开关、分栏切换、字号预设、Gitalk 预览、视频播放、全屏、静音、画中画、更多菜单和倍速 | `surface-hollow (background-color)`、`surface-hollow-border (border)`、`surface-hollow-text (color)`、`button-opacity (opacity)` | — | `pointer` | 选中时墨底纸色字，悬停时恢复纸底墨色字 |
| **常驻激活按钮** | 按钮 | Gitalk 登录与发布、复制代码 | `surface-hollow (background-color)`、`surface-solid-border (border)`、`surface-hollow-text (color)`、`button-opacity (opacity)` | — | `pointer` | 静止时墨底纸色字，悬停或按下时纸底墨色字 |

点击后图标或文字发生变化的按钮也有激活态（`active`）。
