# 汉阴｜技术相关

> 子貢南遊於楚，反於晉，過漢陰，見一丈人方將為圃畦，鑿隧而入井，抱甕而出灌，搰搰然用力甚多而見功寡。子貢曰：「有械於此，一日浸百畦，用力甚寡而見功多，夫子不欲乎？」為圃者仰而視之，曰：「奈何？」曰：「鑿木為機，後重前輕，挈水若抽，數如泆湯，其名為槔。」為圃者忿然作色而笑曰：「吾聞之吾師，有機械者必有機事，有機事者必有機心。機心存於胷中則純白不備，純白不備則神生不定。神生不定者，道之所不載也。吾非不知，羞而不為也。」子貢瞞然慙，俯而不對。有間，為圃者曰：「子奚為者邪？」曰：「孔丘之徒也。」為圃者曰：「子非夫博學以擬聖，於於以蓋衆，獨弦哀歌以賣名聲於天下者乎？汝方將忘汝神氣，墮汝形骸，而庶幾乎！而身之不能治，而何暇治天下乎？子往矣，無乏吾事！」\
> ——「莊子 天地」

这个分类下主要是有关计算机技术相关的文章，也包括自己实现的一些小工具或项目。此外还有过去的一些论文阅读笔记，主要方向是博弈论与机制设计。

具体可以点击[这里](/zh-cn/archive/ITtech/)。

## 一些小工具或项目

下面是我开发的一些小工具或项目：

- [docsify-simple-dark-mode](https://github.com/pikapikapikaori/docsify-simple-dark-mode)：用于 docsify 的一款插件，为 dcosify 增加黑暗模式。
- [docsify-enhanced-word-count](https://github.com/pikapikapikaori/docsify-enhanced-word-count)：用于 docsify 的一款插件，为 docsify 添加字数统计，且支持 i18n 国际化。

不再维护的项目：

- docsify-gitalk-with-footer：用于 docsify 的一款插件，修复了原生添加 gitalk 时的一些问题。

## 一个玩具解释器

### Brainfuck 语言简介

`Brainfuck` 语言仅含有 8 种有效字符，是一个图灵完备的语言。其 8 种字符的含义如下：

| 字符  |                     含义                     |
| :---: | :------------------------------------------: |
|   >   |                   指针加一                   |
|   <   |                   指针减一                   |
|   +   |               指针指向的值加一               |
|   -   |               指针指向的值减一               |
|   ,   |            输入内容到指针指向的值            |
|   .   |               输出指针指向的值               |
|   [   |  如果指针指向的值为 0，则直接跳转到对应的 ] 处  |
|   ]   | 如果指针指向的值不为 0，则直接跳转到对应的 [ 处 |

### Brainfuck 解释器

<!-- iframe-local-link:height="400px" src="apps/terminal/index.html" title="Brainfuck 解释器" aria-label="Brainfuck 解释器" -->

## 天干地支转换器

<!-- panels:start -->

<!-- div:left-panel -->

天干地支转换器，支持 2000 年 1 月 1 日至 2099 年 12 月 31 日期间的公历日期向农历与天干地支的单向转换。

<!-- div:right-panel -->

<!-- iframe-local-link:height="250px" src="apps/ganzhi/index.html" title="天干地支转换器" aria-label="天干地支转换器" -->

<!-- panels:end -->
