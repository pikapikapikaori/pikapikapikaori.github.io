import {
    importTimeoutMs, maxFileSize, zipMaxOutputBytes,
    copyrightStartYear, copyrightHolder,
} from '../config.js'
import { escapeHtml } from '../dom.js'

const aboutIntro = '备份与查看特定网站的条目标记信息，现支持：豆瓣、Bangumi。支持导出全部文本信息，暂不支持导出图片（条目封面图）。'

const versionFile = new URL('../../resources/meta/file-cache.json', import.meta.url)

let versionPromise = null

function loadVersion() {
    if (!versionPromise) {
        versionPromise = fetch(versionFile)
            .then(response => (response.ok ? response.json() : null))
            .then(data => (data?.version ? String(data.version) : ''))
            .catch(() => '')
    }
    return versionPromise
}

function copyrightLine() {
    const year = new Date().getFullYear()
    const range = year <= copyrightStartYear ? `${copyrightStartYear}` : `${copyrightStartYear} - ${year}`
    return `© ${range} ${copyrightHolder}`
}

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
    main.innerHTML = `
        <div class="about">
            <h1>关于本站</h1>
            <p>${escapeHtml(aboutIntro)}</p>

            <h2>限制</h2>
            <p>导入单个文件上限 ${fileLimit}，ZIP 仅解压 JSON 且解压输出上限 ${zipLimit}；链接下载 ${importSeconds} 秒超时，可在导入页取消。超过限制会直接报错，达到上限即停止读取或解压。</p>

            <h2>搜索</h2>
            <p>搜索条目原名、中文名与简介，不搜索标签与评论。</p>

            <h2>问题反馈</h2>
            <p>如遇到问题或有建议，请到 GitHub 的<a href="https://github.com/pikapikapikaori/pikapikapikaori.github.io/issues/445" target="_blank" rel="noopener">issues/445</a>提交。</p>

            <h2>本站信息</h2>
            <p id="about-version" hidden></p>
            <p>版权 ${escapeHtml(copyrightLine())}</p>
        </div>
    `
    const versionLine = main.querySelector('#about-version')
    loadVersion().then(version => {
        if (!version || !versionLine.isConnected) return
        versionLine.textContent = `版本 ${version}`
        versionLine.hidden = false
    })
}
