/* global Terminal, brainfuck */

const term = new Terminal({
    cursorBlink: true,
    minimumContrastRatio: 4.5,
    theme: {
        foreground: '#c6a2eb',
        background: '#F3F5F6',
        cursor: '#7c3aed',
    }
})

term.open(document.getElementById('terminal'))
term.textarea.title = term.textarea.getAttribute('aria-label')
const fullPrompt = 'Hello from \x1B[1;3;35mPikapikapi Blog\x1B[0m $ '
const welcomeProgram = 'brainfuck +[--->++<]>+.++[->++++<]>+.+++++++.---------.++++++++++++.--.--------.--[--->+<]>-.---[->++++<]>.-----.[--->+<]>-----.[-->+++++<]>.--[--->++++<]>+.++.----------.-[++>-----<]>.-------.++.----------.-[++>-----<]>.-------.[--->+<]>---.+[->++<]>.-[--->+<]>+.+++.--------.-[--->+<]>-.'
const promptWidth = fullPrompt.replace(/\x1b\[[\d;]*m/gi, '').length
const maxCols = term.cols
const terminalScreen = term.element.querySelector('.xterm-screen')

function availableCols() {
    const cellWidth = terminalScreen.getBoundingClientRect().width / term.cols
    if (!cellWidth) return term.cols
    const cols = Math.min(maxCols, Math.floor(term.element.getBoundingClientRect().width / cellWidth))
    return cols < 2 ? term.cols : cols
}

function getPrompt() {
    return term.cols >= promptWidth + 'brainfuck '.length ? fullPrompt : '$ '
}

function writeCentered(text, color) {
    while (text) {
        const split = text.length > term.cols ? text.lastIndexOf(' ', term.cols) : text.length
        const line = text.slice(0, split > 0 ? split : term.cols)
        const indent = Math.floor((term.cols - line.length) / 2)
        term.writeln(' '.repeat(indent) + color + line + '\x1b[0m')
        text = text.slice(line.length).trimStart()
    }
}

function writeWelcome() {
    term.write('\r\n\r\n')
    writeCentered('Welcome to Pikapikapi Blog!', '\x1b[36m')
    writeCentered('This terminal is a minimal brainfuck interpreter, you can try doing like this:', '\x1b[36m')
    term.writeln('')
    writeCentered('brainfuck <brainfuck code> [your input for brainfuck code]', '\x1b[32m')
    term.writeln('')
    writeCentered('And here is an example:', '\x1b[36m')
    term.writeln('')
    term.writeln(getPrompt() + welcomeProgram)
    term.writeln('Welcome to Pikapikapi Blog!')
}

term.resize(availableCols(), term.rows)
writeWelcome()
term.write(getPrompt())

const historyLines = [welcomeProgram]
let currentLineIndex = historyLines.length
let currentLine = ''
let currentArrowIndex = 0
let cursorRow = 0
const graphemes = new Intl.Segmenter()
const edits = []
let pending = Promise.resolve()

function eraseInput() {
    const reset = (cursorRow ? '\x1b[' + cursorRow + 'F' : '\r') + '\x1b[J'
    cursorRow = 0
    return reset
}

function write(text) {
    return new Promise(resolve => term.write(text, resolve))
}

function queueEdit(edit) {
    edits.push(edit)
    if (edits.length > 1) return
    pending = pending.then(() => {
        for (const apply of edits) apply()
        edits.length = 0
        return redrawInput()
    })
}

async function redrawInput() {
    const prefix = getPrompt()
    const width = prefix === fullPrompt ? promptWidth : prefix.length
    let capacity = term.rows * term.cols - width - 1
    // Wide characters can occupy two cells and leave a gap at a wrap.
    if (/[^ -~]/.test(currentLine)) capacity = Math.floor((capacity - term.rows) / 2)
    let start = Math.max(0, Math.ceil((currentArrowIndex - capacity) / term.cols) * term.cols)
    const segments = graphemes.segment(currentLine)
    if (start) {
        const { index, segment } = segments.containing(start - 1)
        start = index + segment.length
    }
    const end = segments.containing(start + capacity)?.index ?? currentLine.length
    await write(eraseInput() + prefix + currentLine.slice(start, end) + ' ')

    const buffer = term.buffer.active
    const last = buffer.baseY + buffer.cursorY
    let first = last
    while (first > buffer.baseY && buffer.getLine(first).isWrapped) first--
    let offset = width + currentArrowIndex - start
    for (let y = first; y <= last; y++) {
        const row = buffer.getLine(y)
        for (let x = 0; x < term.cols; x++) {
            const chars = row.getCell(x).getChars()
            if (!chars) continue
            if (offset <= 0) {
                cursorRow = y - first
                const up = y < last ? '\x1b[' + (last - y) + 'A' : ''
                term.write(up + '\x1b[' + (x + 1) + 'G')
                return
            }
            offset -= chars.length
        }
    }
}

async function resizeTerminal() {
    const cols = availableCols()
    if (cols === term.cols) return
    await write(eraseInput())
    term.resize(cols, term.rows)
    if (historyLines.length === 1) {
        term.reset()
        writeWelcome()
    }
    return redrawInput()
}

new ResizeObserver(() => {
    pending = pending.then(resizeTerminal)
}).observe(term.element)

let judgeInput = function (input) {
    let inputContents = input.split(' ')
    switch (inputContents[0]) {
        case 'brainfuck':
            if (inputContents.length === 3 || inputContents.length === 2) {
                let output
                if (inputContents.length === 2) {
                    inputContents.push('')
                }

                if (new RegExp('^[,.<>+\\[\\]\\s-]+$').test(inputContents[1])) {
                    output = brainfuck(inputContents[1], inputContents[2] + String.fromCharCode(255))
                }
                else {
                    output = ''
                }

                if (output.length === 0) {
                    output = '\x1B[1;3;35mPikapikapi Blog\x1B[0m: Syntax Error'
                }
                term.write('\r\n')
                term.write(output)
            }
            else {
                term.write('\r\n')
                term.write('\x1B[1;3;35mPikapikapi Blog\x1B[0m: Command not found: ' + input)
            }
            break
        default:
            term.write('\r\n')
            term.write('\x1B[1;3;35mPikapikapi Blog\x1B[0m: Command not found: ' + input)
    }
}

let allowTabExit = false
term.textarea.addEventListener('blur', () => {
    allowTabExit = false
})
term.attachCustomKeyEventHandler(event => {
    if (event.isComposing) return false
    if (event.type !== 'keydown' || event.key === 'Shift' || event.key === 'Alt') return true
    if (event.key === 'Escape') {
        event.preventDefault()
        allowTabExit = true
        return false
    }
    const exit = allowTabExit && event.key === 'Tab'
    allowTabExit = false
    return !exit
})

function editInput(key) {
    switch (key) {
        case 'Enter':
            if (!currentLine) return
            term.write(eraseInput() + getPrompt() + currentLine)
            historyLines.push(currentLine)
            judgeInput(currentLine)
            currentLine = ''
            currentLineIndex = historyLines.length
            currentArrowIndex = 0
            term.write('\r\n')
            return
        case 'Backspace':
        case 'ArrowLeft': {
            if (!currentArrowIndex) return
            const prev = graphemes.segment(currentLine).containing(currentArrowIndex - 1).index
            if (key === 'Backspace') currentLine = currentLine.slice(0, prev) + currentLine.slice(currentArrowIndex)
            currentArrowIndex = prev
            break
        }
        case 'ArrowRight': {
            if (currentArrowIndex === currentLine.length) return
            const { index, segment } = graphemes.segment(currentLine).containing(currentArrowIndex)
            currentArrowIndex = index + segment.length
            break
        }
        case 'ArrowUp':
        case 'ArrowDown':
            const next = currentLineIndex + (key === 'ArrowUp' ? -1 : 1)
            if (next < 0 || next > historyLines.length) return
            currentLineIndex = next
            currentLine = historyLines[next] || ''
            currentArrowIndex = currentLine.length
            break
        default:
            return
    }
}

term.onKey(({ domEvent }) => {
    const { key } = domEvent
    if (key === 'Enter' || key === 'Backspace' || key.startsWith('Arrow')) queueEdit(() => editInput(key))
})

term.onData(data => {
    if (data.length > 1) data = data.replace(/^[\r\n]+|[\r\n]+$/g, '').replace(/[\r\n\t]+/g, ' ')
    if (!data || /[\x00-\x1f\x7f-\x9f]/.test(data)) return
    queueEdit(() => {
        currentLine = currentLine.slice(0, currentArrowIndex) + data + currentLine.slice(currentArrowIndex)
        currentArrowIndex += data.length
    })
})
