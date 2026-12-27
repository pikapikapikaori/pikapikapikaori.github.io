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

function fitTerminal() {
    const cellWidth = terminalScreen.getBoundingClientRect().width / term.cols
    if (!cellWidth) return
    const cols = Math.min(maxCols, Math.floor(term.element.getBoundingClientRect().width / cellWidth))
    if (cols < 2 || cols === term.cols) return
    term.resize(cols, term.rows)
    return true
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

fitTerminal()
writeWelcome()
term.write(getPrompt())

const historyLines = [welcomeProgram]
let currentLineIndex = historyLines.length
let currentLine = ''
let currentArrowIndex = 0
let cursorRow = 0

function clearInput() {
    term.write((cursorRow ? '\x1b[' + cursorRow + 'F' : '\r') + '\x1b[J')
    cursorRow = 0
}

function redrawInput() {
    clearInput()
    const prefix = getPrompt()
    const width = prefix === fullPrompt ? promptWidth : prefix.length
    const capacity = term.rows * term.cols - width - 1
    const start = Math.max(0, Math.ceil((currentArrowIndex - capacity) / term.cols) * term.cols)
    const visible = currentLine.slice(start, start + capacity)
    const end = width + visible.length
    const caret = width + currentArrowIndex - start
    cursorRow = Math.floor(caret / term.cols)
    const rowsUp = Math.floor(end / term.cols) - cursorRow

    term.write(prefix + visible + (end % term.cols ? '' : ' '))
    if (rowsUp) term.write('\x1b[' + rowsUp + 'A')
    term.write('\x1b[' + (caret % term.cols + 1) + 'G')
}

function resizeTerminal() {
    if (!fitTerminal()) return
    if (historyLines.length === 1) {
        term.reset()
        cursorRow = 0
        writeWelcome()
    }
    redrawInput()
}

new ResizeObserver(() => term.write('', resizeTerminal)).observe(term.element)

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

term.onKey(({ key, domEvent }) => {
    switch (domEvent.key) {
        case 'Enter':
            if (!currentLine) return
            clearInput()
            term.write(getPrompt() + currentLine)
            historyLines.push(currentLine)
            judgeInput(currentLine)
            currentLine = ''
            currentLineIndex = historyLines.length
            currentArrowIndex = 0
            term.write('\r\n' + getPrompt())
            return
        case 'Backspace':
            if (!currentArrowIndex) return
            currentLine = currentLine.slice(0, currentArrowIndex - 1) + currentLine.slice(currentArrowIndex)
            currentArrowIndex--
            break
        case 'ArrowLeft':
            if (!currentArrowIndex) return
            currentArrowIndex--
            break
        case 'ArrowRight':
            if (currentArrowIndex === currentLine.length) return
            currentArrowIndex++
            break
        case 'ArrowUp':
        case 'ArrowDown':
            const next = currentLineIndex + (domEvent.key === 'ArrowUp' ? -1 : 1)
            if (next < 0 || next > historyLines.length) return
            currentLineIndex = next
            currentLine = historyLines[next] || ''
            currentArrowIndex = currentLine.length
            break
        default:
            if (/[\x00-\x1f\x7f]/.test(key)) return
            currentLine = currentLine.slice(0, currentArrowIndex) + key + currentLine.slice(currentArrowIndex)
            currentArrowIndex += key.length
    }
    redrawInput()
})
