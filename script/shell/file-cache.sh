#!/bin/bash

docs_base=docs
projects=(homepage indexpage grammar takeout root)
dir_root=''
dir_homepage=pages/homepage
dir_indexpage=pages/indexpage
dir_grammar=apps/grammar
dir_takeout=apps/takeout

exclude_paths_builtin=(node_modules Thumbs.db desktop.ini sw.js)

p1_exts=(html js mjs css md json woff woff2 ttf otf eot cmo3 moc3 can3)
p2_exts=(svg png jpg jpeg gif webp avif ico bmp apng tif tiff heic heif jxl mp4 webm ogv ogg mov m4v avi mkv mpg mpeg m2ts 3gp zip csv)

# 可选 exclude_paths_global、exclude_exts_global 及对应项目后缀数组缺省为空。
# 路径排除按完整路径片段匹配；项目规则相对该项目根目录。
# batch_paths_1、batch_paths_2、batch_paths_3 为相对 docs 的精确文件路径。

check_mode=0
project_arg=''
usage='用法：bash script/shell/file-cache.sh [--check] [--project <项目名>]'
while [ "$#" -gt 0 ]; do
    case "$1" in
        --check)
            if [ "$check_mode" -eq 1 ]; then echo "重复选项 --check" >&2; echo "$usage" >&2; exit 1; fi
            check_mode=1
            shift ;;
        --project)
            if [ -n "$project_arg" ]; then echo "重复选项 --project" >&2; echo "$usage" >&2; exit 1; fi
            case "${2:-}" in
                ''|-*) echo "选项 --project 缺少项目名" >&2; echo "$usage" >&2; exit 1 ;;
            esac
            project_arg="$2"
            shift 2 ;;
        -*)
            echo "未知选项 $1" >&2
            echo "$usage" >&2
            exit 1 ;;
        *)
            # 项目名只经 --project 传入，位置参数一律报错。
            echo "不支持位置参数 $1" >&2
            echo "$usage" >&2
            exit 1 ;;
    esac
done
targets=("${projects[@]}")
if [ -n "$project_arg" ]; then
    # 只处理指定项目，缺省处理全部。
    targets=()
    for project in "${projects[@]}"; do
        if [ "$project" = "$project_arg" ]; then targets=("$project"); break; fi
    done
    if [ "${#targets[@]}" -eq 0 ]; then
        echo "未知项目 $project_arg" >&2
        echo "可用项目：${projects[*]}" >&2
        exit 1
    fi
fi

export LC_ALL=C
created_build_lib=0
if [ ! -d build-lib ]; then
    mkdir -p build-lib || exit 1
    created_build_lib=1
fi
cleanup() {
    if [ -n "${work_dir:-}" ]; then rm -rf "$work_dir"; fi
    if [ "$created_build_lib" -eq 1 ]; then rmdir build-lib 2>/dev/null || :; fi
}
trap cleanup EXIT
work_dir=$(mktemp -d build-lib/file-cache.XXXXXX) || exit 1
trap 'exit 1' HUP INT TERM
failed=0

json_escape() {
    local s="$1" ch code i
    for ((i=0; i<${#s}; i++)); do
        ch="${s:i:1}"
        case "$ch" in
            '\') printf '\\\\' ;;
            '"') printf '\\"' ;;
            *)
                printf -v code '%d' "'$ch"
                if [ "$code" -ge 0 ] && [ "$code" -lt 32 ]; then
                    printf '\\u%04x' "$code"
                else
                    printf '%s' "$ch"
                fi
                ;;
        esac
    done
}

is_fragment() {
    case "$1" in
        "$2"|"$2"/*|*/"$2"|*/"$2"/*) return 0 ;;
    esac
    return 1
}

is_ext_match() {
    local name="$1" ext item
    shift
    case "$name" in *.*) ext="${name##*.}" ;; *) return 1 ;; esac
    shopt -s nocasematch
    for item in "$@"; do
        if [[ "$ext" == "$item" ]]; then shopt -u nocasematch; return 0; fi
    done
    shopt -u nocasematch
    return 1
}

hash16() {
    local sum
    # 从 stdin 读取，避免特殊文件名改变 shasum 的输出格式。
    if command -v shasum >/dev/null 2>&1; then
        sum=$(shasum -a 256 < "$1") || return 1
    else
        sum=$(sha256sum < "$1") || return 1
    fi
    printf '%s' "${sum:0:16}"
}

load_project() {
    local project="$1"
    dir=''
    exclude_paths=()
    exclude_exts=()
    eval 'dir=${dir_'"$project"'-}'
    version=$(node -e '
        const config = require("./package.json")
        const dir = process.argv[1]
        const value = dir ? dir.split("/").reduce((value, key) => value[key], config.projectVersions) : config.version
        console.log(value === "global" ? config.version : value)
    ' "$dir") || exit 1
    eval 'exclude_paths=("${exclude_paths_'"$project"'[@]}")'
    eval 'exclude_exts=("${exclude_exts_'"$project"'[@]}")'
    base="$docs_base${dir:+/$dir}"
}

is_excluded() {
    local rel="$1" frag
    case "/$rel" in */.*) return 0 ;; esac
    # 只排除本项目自身的清单，其他项目清单须登记以供离线读取。
    if [ "$rel" = 'assets/resources/meta/file-cache.json' ]; then return 0; fi
    for frag in "${exclude_paths_builtin[@]}" "${exclude_paths_global[@]}" "${exclude_paths[@]}"; do
        if [ -n "$frag" ] && is_fragment "$rel" "$frag"; then return 0; fi
    done
    is_ext_match "${rel##*/}" "${exclude_exts_global[@]}" "${exclude_exts[@]}"
}

for priority in 1 2 3; do
    eval 'rules=("${batch_paths_'"$priority"'[@]}")'
    for rule in "${rules[@]}"; do
        case "$rule" in
            ''|/*|./*|../*|*/../*|*/..|*/./*|*/.|*//*|*/) echo "无效批次路径 $rule" >&2; exit 1 ;;
        esac
        if [ ! -f "$docs_base/$rule" ]; then echo "批次路径不存在或非文件 $rule" >&2; exit 1; fi
        for other in 1 2 3; do
            if [ "$other" = "$priority" ]; then continue; fi
            eval 'others=("${batch_paths_'"$other"'[@]}")'
            for candidate in "${others[@]}"; do
                if [ "$candidate" = "$rule" ]; then echo "批次规则冲突 $rule" >&2; exit 1; fi
            done
        done
        for project in "${projects[@]}"; do
            load_project "$project"
            if [ -n "$dir" ]; then
                case "$rule" in "$dir"/*) rel="${rule#"$dir"/}" ;; *) continue ;; esac
            else
                rel="$rule"
            fi
            if is_excluded "$rel"; then echo "批次路径已排除 [$project] $rule" >&2; exit 1; fi
        done
    done
done

for project in "${targets[@]}"; do
    load_project "$project"
    if ! find "$base" -type f -print0 > "$work_dir/all"; then failed=1; break; fi
    : > "$work_dir/list"
    while IFS= read -r -d '' abs; do
        rel="${abs#"$base"/}"
        if ! is_excluded "$rel"; then printf '%s\0' "$rel" >> "$work_dir/list"; fi
    done < "$work_dir/all"
    if ! sort -z -u "$work_dir/list" -o "$work_dir/list"; then failed=1; break; fi
    for priority in 1 2 3; do : > "$work_dir/batch-$priority"; done
    count=0
    while IFS= read -r -d '' rel; do
        name="${rel##*/}"
        case "$name" in
            *.*)
                if is_ext_match "$name" "${p1_exts[@]}"; then priority=1
                elif is_ext_match "$name" "${p2_exts[@]}"; then priority=2
                else priority=3
                fi ;;
            *) priority=1 ;;
        esac
        docs_rel="${dir:+$dir/}$rel"
        for override in 1 2 3; do
            eval 'rules=("${batch_paths_'"$override"'[@]}")'
            for rule in "${rules[@]}"; do
                if [ "$rule" = "$docs_rel" ]; then priority="$override"; fi
            done
        done
        abs="$base/$rel"
        if ! h=$(hash16 "$abs") || ! size=$(wc -c < "$abs"); then failed=1; break; fi
        size="${size//[[:space:]]/}"
        if [ -s "$work_dir/batch-$priority" ]; then printf ',\n' >> "$work_dir/batch-$priority"; fi
        {
            printf '                {"path": "'
            json_escape "$rel"
            printf '", "hash": "%s", "size": %s}' "$h" "$size"
        } >> "$work_dir/batch-$priority"
        count=$((count + 1))
    done < "$work_dir/list"
    if [ "$failed" -ne 0 ]; then break; fi
    # 总 hash 取此确定 JSON 的字节，包含 schemaVersion、策略及排序后的文件项。
    {
        printf '{\n    "schemaVersion": 2,\n    "batches": [\n'
        for priority in 1 2 3; do
            case "$priority" in 1) mode=precache ;; 2) mode=on-demand ;; 3) mode=network-only ;; esac
            printf '        {\n            "priority": %s,\n            "mode": "%s",\n            "files": [\n' "$priority" "$mode"
            cat "$work_dir/batch-$priority"
            if [ -s "$work_dir/batch-$priority" ]; then printf '\n'; fi
            printf '            ]\n        }'
            if [ "$priority" -lt 3 ]; then printf ','; fi
            printf '\n'
        done
        printf '    ]\n}\n'
    } > "$work_dir/policy"
    if ! total=$(hash16 "$work_dir/policy"); then failed=1; break; fi
    {
        printf '{\n    "version": "'
        json_escape "$version"
        printf '",\n    "hash": "%s",\n' "$total"
        tail -n +2 "$work_dir/policy"
    } > "$work_dir/$project.json"
    echo "[$project] $count 个文件 hash $total"
    if [ "$check_mode" -eq 0 ] && ! cp "$work_dir/$project.json" "$base/assets/resources/meta/file-cache.json"; then
        failed=1
        break
    fi
done

if [ "$failed" -ne 0 ]; then echo '清单生成失败' >&2; exit 1; fi
if [ "$check_mode" -eq 1 ]; then
    for project in "${targets[@]}"; do
        load_project "$project"
        manifest_path="$base/assets/resources/meta/file-cache.json"
        if cmp -s "$work_dir/$project.json" "$manifest_path"; then
            echo "[$project] 已是最新"
        else
            echo "[$project] 需要更新"
            failed=1
        fi
    done
fi
exit "$failed"
