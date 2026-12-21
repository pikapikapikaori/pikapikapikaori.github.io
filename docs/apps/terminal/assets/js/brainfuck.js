function brainfuck(code, input) {
    const stack = []
    const jumps = []
    for (let i = 0; i < code.length; i++) {
        if (code[i] === '[') stack.push(i)
        if (code[i] === ']') {
            if (!stack.length) return ''
            const start = stack.pop()
            jumps[start] = i
            jumps[i] = start
        }
    }
    if (stack.length) return ''

    const inputChars = input.split('')
    let codeIdx = 0

    const arr = []
    let arrIdx = 0
    let outputStr = ''

    while (codeIdx < code.length) {
        switch (code[codeIdx]) {
            case '>':
                arrIdx += 1
                break
            case '<':
                arrIdx -= 1
                break
            case '+':
                arr[arrIdx] = (~~arr[arrIdx] + 1) % 256
                break
            case '-':
                arr[arrIdx] = (~~arr[arrIdx] || 256) - 1
                break
            case ',':
                const iptChar = inputChars.shift()
                arr[arrIdx] = iptChar ? iptChar.charCodeAt(0) : arr[arrIdx]
                break
            case '.':
                outputStr += String.fromCharCode(arr[arrIdx])
                break
            case '[':
                if (!arr[arrIdx]) codeIdx = jumps[codeIdx]
                break
            case ']':
                if (arr[arrIdx]) codeIdx = jumps[codeIdx]
                break
        }

        codeIdx++
    }

    return outputStr
}
