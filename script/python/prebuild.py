import argparse
import ast
import hashlib
import html
import json
import os
import posixpath
import re
import subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import quote, urljoin, urlsplit, urlunsplit


domain = 'https://pikapikapi.com'
docsPath = Path('docs')
packagePath = Path('package.json')
tocPath = docsPath / 'assets/js/config/tocdata.json.js'
readmeFile = 'README.md'
markdownSuffix = '.md'
markdownExcludedDirectories = ('pages', 'apps', 'assets')
feedConfig = {
    'path': docsPath / 'assets/resources/meta/feed.atom',
    'title': 'ピカピカピ',
    'description': "Don't worry, be happy.",
    'author': '李亦楊',
    'count': 10,
    'excludedTypes': ('intro',),
}
sitemapConfig = {
    'path': docsPath / 'assets/resources/meta/sitemap.xml',
    'homepagePath': '/',
}
projectConfig = {
    'homepage': 'pages/homepage',
    'indexpage': 'pages/indexpage',
    'grammar': 'apps/grammar',
    'takeout': 'apps/takeout',
    'root': '',
}
cachePath = Path('assets/resources/meta/file-cache.json')
cacheSchemaVersion = 2
cacheModes = ('precache', 'on-demand', 'network-only')
excludePathsBuiltin = ('node_modules', 'Thumbs.db', 'desktop.ini', 'sw.js')
excludePathsGlobal = ()
excludePathsProject = {
    'root': ('apps/takeout/data/bgm-data/subject.jsonlines', 'apps/takeout/data/bgm-data/episode.jsonlines'),
    'takeout': ('data/bgm-data/subject.jsonlines', 'data/bgm-data/episode.jsonlines'),
}
excludeExtensionsGlobal = ()
excludeExtensionsProject = {}
batchExtensions = {
    1: ('html', 'js', 'mjs', 'css', 'md', 'json', 'woff', 'woff2', 'ttf', 'otf', 'eot', 'cmo3', 'moc3', 'can3'),
    2: ('svg', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'ico', 'bmp', 'apng', 'tif', 'tiff', 'heic', 'heif', 'jxl', 'mp4', 'webm', 'ogv', 'ogg', 'mov', 'm4v', 'avi', 'mkv', 'mpg', 'mpeg', 'm2ts', '3gp', 'zip', 'csv'),
}
batchPaths = {1: (), 2: (), 3: ()}
sourceTimezone = timezone(timedelta(hours=8))


def includeMarkdown(path):
    return (path.suffix == markdownSuffix and not path.name.startswith('_')
            and path.relative_to(docsPath).parts[0] not in markdownExcludedDirectories)


def includeFeed(path, introRoutes):
    return path.name != readmeFile and articleRoute(path) not in introRoutes


def includeFeedBlock(block, titleBlock):
    return block is not titleBlock


def includeCachePath(path, excludedPaths):
    return not any(part.startswith('.') for part in path.parts) and not excludedPath(path, excludedPaths)


def includeCacheSource(path):
    return path.is_file() and not path.is_symlink()


def includeCacheFile(path, excludedPaths, excludedExtensions):
    return (includeCachePath(path, excludedPaths) and path != cachePath
            and fileExtension(path) not in excludedExtensions)


def cachePriority(path, extensionsByBatch):
    priority = 1 if '.' not in path.name else next((number for number, extensions in extensionsByBatch.items() if fileExtension(path) in extensions), 3)
    for number, overrides in batchPaths.items():
        if path.as_posix() in overrides:
            priority = number
    return priority


def gitOutput(repoRoot, *arguments):
    return subprocess.run(['git', *arguments], cwd=repoRoot, check=True, stdout=subprocess.PIPE).stdout


def trackedMarkdown(repoRoot):
    paths = gitOutput(repoRoot, 'ls-files', '-z', '--', docsPath.as_posix()).decode('utf-8').split('\0')
    result = []
    for value in paths:
        if not value:
            continue
        path = Path(value)
        if includeMarkdown(path):
            result.append(path)
    return sorted(result, key=lambda path: path.as_posix().encode('utf-8'))


def sourceTimes(repoRoot, path):
    value = gitOutput(repoRoot, 'log', '-1', '--format=%at%x00%ct', '--', path.as_posix()).decode('utf-8').strip()
    authorTime, commitTime = value.split('\0')
    return int(authorTime), int(commitTime)


def sourceDate(timestamp):
    return datetime.fromtimestamp(timestamp, sourceTimezone).isoformat(timespec='seconds')


def readToc(repoRoot):
    source = (repoRoot / tocPath).read_text(encoding='utf-8')
    tokenPattern = r'''("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|/\*[\s\S]*?\*/|//[^\n]*'''
    source = re.sub(tokenPattern, lambda match: match.group(1) or '', source)
    return ast.literal_eval(source.removeprefix('export default').strip().removesuffix(';'))


def articleRoute(path):
    relativePath = path.relative_to(docsPath)
    if relativePath.name == readmeFile:
        parentPath = relativePath.parent.as_posix()
        return '/' if parentPath == '.' else '/' + parentPath + '/'
    return '/' + relativePath.with_suffix('').as_posix()


def articleUrl(route, query='', fragment=''):
    route = quote(route, safe='/.~_+-%')
    if fragment:
        query += ('&' if query else '') + 'id=' + quote(fragment, safe='-._~%')
    return domain + '/#' + route + ('?' + query if query else '')


def resourceUrl(url, basePath=''):
    parsed = urlsplit(url)
    if parsed.scheme or url.startswith('//'):
        return url
    baseUrl = domain + '/' + (basePath.rstrip('/') + '/' if basePath else '')
    parsed = urlsplit(urljoin(baseUrl, url))
    return urlunsplit((parsed.scheme, parsed.netloc, quote(parsed.path, safe="/:@-._~!$&'()*+,;=%"), parsed.query, parsed.fragment))


def linkUrl(url, articlePath, ignored=False):
    parsed = urlsplit(url)
    if parsed.scheme or url.startswith('//'):
        return url
    if ignored or url.startswith('#/'):
        return resourceUrl(url)
    if not parsed.path:
        route = articleRoute(articlePath)
    else:
        parentPath = articlePath.relative_to(docsPath).parent.as_posix()
        route = posixpath.normpath(posixpath.join('/' + parentPath, parsed.path))
        if parsed.path.endswith('/') and not route.endswith('/'):
            route += '/'
        if route.endswith('/' + readmeFile):
            route = route[:-len(readmeFile)]
        elif route.endswith(markdownSuffix):
            route = route[:-len(markdownSuffix)]
    return articleUrl(route, parsed.query, parsed.fragment)


def htmlUrls(source, articlePath):
    attributePattern = r'''(\b(?:href|src|poster)\s*=\s*)(["'])(.*?)\2'''

    def replaceAttribute(match):
        url = html.unescape(match.group(3))
        resolved = linkUrl(url, articlePath) if url.startswith('#') else resourceUrl(url)
        return match.group(1) + match.group(2) + html.escape(resolved, quote=True) + match.group(2)

    return re.sub(attributePattern, replaceAttribute, source, flags=re.IGNORECASE | re.DOTALL)


def prepareMarkdown(node, articlePath):
    if isinstance(node, list):
        return [prepareMarkdown(value, articlePath) for value in node]
    if not isinstance(node, dict):
        return node
    result = {key: prepareMarkdown(value, articlePath) for key, value in node.items()}
    nodeType = result.get('t')
    if nodeType in ('Link', 'Image'):
        url, title = result['c'][2]
        directives = set()

        def removeDirective(match):
            name = match.group(1)
            if name.endswith(':'):
                return match.group(0)
            directives.add(name)
            return ''

        title = re.sub(r'(?:^|\s):([A-Za-z0-9_-]+:?)=?([A-Za-z0-9_%-]+)?', removeDirective, title).strip()
        if nodeType == 'Image' or 'include' in directives:
            parentPath = articlePath.relative_to(docsPath).parent.as_posix()
            url = resourceUrl(url, '' if parentPath == '.' else parentPath)
        else:
            url = linkUrl(url, articlePath, 'ignore' in directives)
        result['c'][2] = [url, title]
    elif nodeType in ('RawInline', 'RawBlock') and result['c'][0] == 'html':
        result['c'][1] = htmlUrls(result['c'][1], articlePath)
    return result


def inlineText(nodes):
    result = []
    for node in nodes:
        nodeType = node['t']
        if nodeType == 'Str':
            result.append(node['c'])
        elif nodeType in ('Space', 'SoftBreak', 'LineBreak'):
            result.append(' ')
        elif nodeType in ('Code', 'Math'):
            result.append(node['c'][1])
        elif nodeType in ('Link', 'Image', 'Span'):
            result.append(inlineText(node['c'][1]))
        elif nodeType in ('Emph', 'Strong', 'Strikeout', 'Superscript', 'Subscript', 'SmallCaps'):
            result.append(inlineText(node['c']))
        elif nodeType == 'Quoted':
            quotes = '“”' if node['c'][0]['t'] == 'DoubleQuote' else '‘’'
            result.append(quotes[0] + inlineText(node['c'][1]) + quotes[1])
    return ''.join(result)


def renderArticle(repoRoot, path):
    source = (repoRoot / path).read_text(encoding='utf-8')
    source = re.sub(r'<!--\s*(?:toc:|article-info:|multi-img-wrap:)[\s\S]*?-->', '', source)
    document = json.loads(subprocess.run(['pandoc', '-f', 'markdown', '-t', 'json'], input=source.encode('utf-8'), check=True, stdout=subprocess.PIPE).stdout)
    titleBlock = next(block for block in document['blocks'] if block['t'] == 'Header' and block['c'][0] == 1)
    title = inlineText(titleBlock['c'][2])
    document['blocks'] = [block for block in document['blocks'] if includeFeedBlock(block, titleBlock)]
    document = prepareMarkdown(document, path)
    rendered = subprocess.run(['pandoc', '-f', 'json', '-t', 'html', '--wrap=none'], input=json.dumps(document, ensure_ascii=False).encode('utf-8'), check=True, stdout=subprocess.PIPE).stdout.decode('utf-8')
    return title, rendered


def buildFeed(repoRoot):
    introRoutes = {item['href'] for item in readToc(repoRoot) if item['type'] in feedConfig['excludedTypes']}
    paths = [path for path in trackedMarkdown(repoRoot) if includeFeed(path, introRoutes)]
    records = [(path, *sourceTimes(repoRoot, path)) for path in paths]
    records.sort(key=lambda record: (record[1], record[0].as_posix().encode('utf-8')), reverse=True)
    records = records[:feedConfig['count']]
    updated = sourceDate(max(record[2] for record in records))
    feedUrl = domain + '/' + feedConfig['path'].relative_to(docsPath).as_posix()
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<feed xmlns="http://www.w3.org/2005/Atom">',
        '  <title>' + html.escape(feedConfig['title']) + '</title>',
        '  <subtitle>' + html.escape(feedConfig['description']) + '</subtitle>',
        '  <link href="' + html.escape(domain, quote=True) + '"/>',
        '  <link href="' + html.escape(feedUrl, quote=True) + '" rel="self"/>',
        '  <id>' + html.escape(domain) + '</id>',
        '  <updated>' + updated + '</updated>',
        '  <author><name>' + html.escape(feedConfig['author']) + '</name></author>',
    ]
    for path, authorTime, commitTime in records:
        title, content = renderArticle(repoRoot, path)
        url = html.escape(articleUrl(articleRoute(path)), quote=True)
        lines.extend([
            '  <entry>',
            '    <title>' + html.escape(title) + '</title>',
            '    <link href="' + url + '"/>',
            '    <id>' + url + '</id>',
            '    <updated>' + sourceDate(commitTime) + '</updated>',
            '    <content type="html"><![CDATA[' + content.replace(']]>', ']]]]><![CDATA[>') + ']]></content>',
            '  </entry>',
        ])
    lines.append('</feed>')
    return ('\n'.join(lines) + '\n').encode('utf-8')


def buildSitemap(repoRoot):
    records = [(path, sourceTimes(repoRoot, path)[1]) for path in trackedMarkdown(repoRoot)]
    lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    entries = [(domain + sitemapConfig['homepagePath'], max(record[1] for record in records))]
    entries.extend((articleUrl(articleRoute(path)), commitTime) for path, commitTime in records)
    for url, timestamp in entries:
        lines.extend(['  <url>', '    <loc>' + html.escape(url) + '</loc>', '    <lastmod>' + sourceDate(timestamp) + '</lastmod>', '  </url>'])
    lines.append('</urlset>')
    return ('\n'.join(lines) + '\n').encode('utf-8')


def jsonString(value):
    return '"' + ''.join('\\' + char if char in ('"', '\\') else '\\u%04x' % ord(char) if ord(char) < 32 else char for char in value) + '"'


def excludedPath(path, fragments):
    paddedPath = '/' + path.as_posix() + '/'
    return any('/' + fragment + '/' in paddedPath for fragment in fragments if fragment)


def fileExtension(path):
    return path.name.rsplit('.', 1)[-1].lower() if '.' in path.name else ''


def buildCache(repoRoot, projectName, generatedFiles=None):
    generatedFiles = {} if generatedFiles is None else generatedFiles
    projectPath = docsPath / projectConfig[projectName]
    excludedPaths = (*excludePathsBuiltin, *excludePathsGlobal, *excludePathsProject.get(projectName, ()))
    excludedExtensions = {value.lower() for value in (*excludeExtensionsGlobal, *excludeExtensionsProject.get(projectName, ()))}
    extensionsByBatch = {priority: {extension.lower() for extension in extensions} for priority, extensions in batchExtensions.items()}
    filePaths = set()
    for parentPath, directoryNames, fileNames in os.walk(repoRoot / projectPath):
        directoryNames[:] = [name for name in directoryNames if includeCachePath((Path(parentPath) / name).relative_to(repoRoot / projectPath), excludedPaths)]
        for name in fileNames:
            fullPath = Path(parentPath) / name
            if includeCacheSource(fullPath):
                filePaths.add(fullPath.relative_to(repoRoot))
    filePaths.update(path for path in generatedFiles if path.is_relative_to(projectPath))
    batches = {priority: [] for priority in range(1, len(cacheModes) + 1)}
    for path in sorted(filePaths, key=lambda value: value.relative_to(projectPath).as_posix().encode('utf-8')):
        relativePath = path.relative_to(projectPath)
        if not includeCacheFile(relativePath, excludedPaths, excludedExtensions):
            continue
        priority = cachePriority(path.relative_to(docsPath), extensionsByBatch)
        content = generatedFiles[path] if path in generatedFiles else (repoRoot / path).read_bytes()
        batches[priority].append('                {"path": ' + jsonString(relativePath.as_posix()) + ', "hash": "' + hashlib.sha256(content).hexdigest()[:16] + '", "size": ' + str(len(content)) + '}')
    lines = ['{', '    "schemaVersion": ' + str(cacheSchemaVersion) + ',', '    "batches": [']
    for priority, mode in enumerate(cacheModes, 1):
        lines.extend(['        {', '            "priority": ' + str(priority) + ',', '            "mode": "' + mode + '",', '            "files": ['])
        if batches[priority]:
            lines.append(',\n'.join(batches[priority]))
        lines.extend(['            ]', '        }' + (',' if priority < len(cacheModes) else '')])
    lines.extend(['    ]', '}'])
    policy = '\n'.join(lines) + '\n'
    package = json.loads((repoRoot / packagePath).read_text(encoding='utf-8'))
    version = package['version']
    if projectConfig[projectName]:
        version = package['projectVersions']
        for part in Path(projectConfig[projectName]).parts:
            version = version[part]
        if version == 'global':
            version = package['version']
    policyHash = hashlib.sha256(policy.encode('utf-8')).hexdigest()[:16]
    return ('{\n    "version": ' + jsonString(version) + ',\n    "hash": "' + policyHash + '",\n' + policy.split('\n', 1)[1]).encode('utf-8')


def collectOutputs(repoRoot, projectName=None):
    outputs = {}
    if projectName is None:
        outputs[feedConfig['path']] = buildFeed(repoRoot)
        outputs[sitemapConfig['path']] = buildSitemap(repoRoot)
    for name in projectConfig if projectName is None else (projectName,):
        path = docsPath / projectConfig[name] / cachePath
        outputs[path] = buildCache(repoRoot, name, outputs)
    return outputs


def main():
    parser = argparse.ArgumentParser(description='生成 Feed、Sitemap 和预缓存清单')
    parser.add_argument('--check', action='store_true', help='仅核对生成结果而不写入')
    parser.add_argument('--project', choices=tuple(projectConfig), help='仅处理指定项目的缓存清单')
    arguments = parser.parse_args()
    repoRoot = Path(__file__).resolve().parents[2]
    outputs = collectOutputs(repoRoot, arguments.project)
    changed = False
    for path, content in outputs.items():
        target = repoRoot / path
        identical = target.is_file() and target.read_bytes() == content
        if identical:
            print(path.as_posix() + ' 已是最新')
        elif arguments.check:
            print(path.as_posix() + ' 需要更新')
            changed = True
        else:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(content)
            print(path.as_posix() + ' 已更新')
    return 1 if changed else 0


if __name__ == '__main__':
    raise SystemExit(main())
