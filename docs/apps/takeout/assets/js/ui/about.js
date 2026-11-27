import {
    importTimeoutMs, maxFileSize, zipMaxOutputBytes,
} from '../config.js'
import { getExternal } from '../external.js'
import { escapeHtml } from '../dom.js'

function formatBytes(bytes) {
    const gib = bytes / 1024 / 1024 / 1024
    if (gib >= 1) return `${Number(gib.toFixed(1))} GiB`
    return `${Math.round(bytes / 1024 / 1024)} MB`
}

export function renderAbout() {
    const main = document.getElementById('main')
    const fileLimit = formatBytes(maxFileSize)
    const zipLimit = formatBytes(zipMaxOutputBytes)
    const importSeconds = Math.round(importTimeoutMs / 1000)
    const source = getExternal().pages
    main.innerHTML = `
        <div class="about">
            <h1>关于本站</h1>
            <p>${escapeHtml(source.aboutDescription)}</p>

            ${source.aboutSections.map(section => `
                <h2>${escapeHtml(section.title)}</h2>
                ${(section.paragraphs || []).map(text => `<p>${escapeHtml(text)}</p>`).join('')}
                ${section.items?.length ? `<ul>${section.items.map(text => `<li>${escapeHtml(text)}</li>`).join('')}</ul>` : ''}
            `).join('')}

            <h2>限制</h2>
            <p>${escapeHtml(source.aboutRequestLimits || '')}导入单个文件上限 ${fileLimit}，ZIP 仅解压 JSON 且解压输出上限 ${zipLimit}；链接下载 ${importSeconds} 秒超时，可在导入页取消。超过限制会直接报错，达到上限即停止读取或解压。</p>

            <h2>搜索</h2>
            <p>搜索条目原名、中文名与简介，不搜索标签与评论。</p>

            <h2>问题反馈</h2>
            <p>如遇到问题或有建议，请到 GitHub 的<a href="https://github.com/pikapikapikaori/pikapikapikaori.github.io/issues/445" target="_blank" rel="noopener">issues/445</a>提交。</p>
        </div>
    `
}
