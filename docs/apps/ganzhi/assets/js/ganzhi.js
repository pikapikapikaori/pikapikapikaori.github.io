import { solarTerms } from '../../data/solarTerms.js'

function Lunar(date, time) {
    const [year, month, day] = date.split('-').map(Number)
    this.year = year
    this.month = month
    this.day = day
    this._leapMonth = false

    const instant = date.slice(-2) + 'T' + (time.length === 5 ? time + ':00' : time)
    const solarMonth = instant < solarTerms[year][month - 1] ? month - 1 : month
    // 立春换年，寅月为首月。小寒前仍是上一年的子月。
    this.solarYear = solarMonth < 2 ? year - 1 : year
    this.monthOffset = (solarMonth + 10) % 12
    this.init()
}

Lunar.prototype.tianGan = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸']

Lunar.prototype.yearDiZhi = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']

Lunar.prototype.monthDiZhi = ['寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑']

// 1900年-2100年每年的农历月份信息。第一位表示闰月是大月（1）还是小月（0）。第二三四位转换成二进制表示每个月份是大月（1）还是小月（0）。最后一位表示闰月在第几月，为0表示没有闰月。
Lunar.prototype.dateInfo = [
    0x04bd8, 0x04ae0, 0x0a570, 0x054d5, 0x0d260, 0x0d950, 0x16554, 0x056a0, 0x09ad0, 0x055d2,
    0x04ae0, 0x0a5b6, 0x0a4d0, 0x0d250, 0x1d255, 0x0b540, 0x0d6a0, 0x0ada2, 0x095b0, 0x14977,
    0x04970, 0x0a4b0, 0x0b4b5, 0x06a50, 0x06d40, 0x1ab54, 0x02b60, 0x09570, 0x052f2, 0x04970,
    0x06566, 0x0d4a0, 0x0ea50, 0x06e95, 0x05ad0, 0x02b60, 0x186e3, 0x092e0, 0x1c8d7, 0x0c950,
    0x0d4a0, 0x1d8a6, 0x0b550, 0x056a0, 0x1a5b4, 0x025d0, 0x092d0, 0x0d2b2, 0x0a950, 0x0b557,
    0x06ca0, 0x0b550, 0x15355, 0x04da0, 0x0a5b0, 0x14573, 0x052b0, 0x0a9a8, 0x0e950, 0x06aa0,
    0x0aea6, 0x0ab50, 0x04b60, 0x0aae4, 0x0a570, 0x05260, 0x0f263, 0x0d950, 0x05b57, 0x056a0,
    0x096d0, 0x04dd5, 0x04ad0, 0x0a4d0, 0x0d4d4, 0x0d250, 0x0d558, 0x0b540, 0x0b6a0, 0x195a6,
    0x095b0, 0x049b0, 0x0a974, 0x0a4b0, 0x0b27a, 0x06a50, 0x06d40, 0x0af46, 0x0ab60, 0x09570,
    0x04af5, 0x04970, 0x064b0, 0x074a3, 0x0ea50, 0x06b58, 0x055c0, 0x0ab60, 0x096d5, 0x092e0,
    0x0c960, 0x0d954, 0x0d4a0, 0x0da50, 0x07552, 0x056a0, 0x0abb7, 0x025d0, 0x092d0, 0x0cab5,
    0x0a950, 0x0b4a0, 0x0baa4, 0x0ad50, 0x055d9, 0x04ba0, 0x0a5b0, 0x15176, 0x052b0, 0x0a930,
    0x07954, 0x06aa0, 0x0ad50, 0x05b52, 0x04b60, 0x0a6e6, 0x0a4e0, 0x0d260, 0x0ea65, 0x0d530,
    0x05aa0, 0x076a3, 0x096d0, 0x04afb, 0x04ad0, 0x0a4d0, 0x1d0b6, 0x0d250, 0x0d520, 0x0dd45,
    0x0b5a0, 0x056d0, 0x055b2, 0x049b0, 0x0a577, 0x0a4b0, 0x0aa50, 0x1b255, 0x06d20, 0x0ada0,
    0x14b63, 0x09370, 0x049f8, 0x04970, 0x064b0, 0x168a6, 0x0ea50, 0x06aa0, 0x1a6c4, 0x0aae0,
    0x092e0, 0x0d2e3, 0x0c960, 0x0d557, 0x0d4a0, 0x0da50, 0x05d55, 0x056a0, 0x0a6d0, 0x055d4,
    0x052d0, 0x0a9b8, 0x0a950, 0x0b4a0, 0x0b6a6, 0x0ad50, 0x055a0, 0x0aba4, 0x0a5b0, 0x052b0,
    0x0b273, 0x06930, 0x07337, 0x06aa0, 0x0ad50, 0x14b55, 0x04b60, 0x0a570, 0x054e4, 0x0d160,
    0x0e968, 0x0d520, 0x0daa0, 0x16aa6, 0x056d0, 0x04ae0, 0x0a9d4, 0x0a2d0, 0x0d150, 0x0f252,
    0x0d520
]

Lunar.prototype.init = function () {
    const firstDay = Date.UTC(1900, 0, 31)
    const date = Date.UTC(this.year, this.month - 1, this.day)
    this._difDay = (date - firstDay) / 86400000
    let offset = this._difDay + 1
    let temp = 0
    let i = 1900
    for (i = 1900; i <= 2100 && offset > 0; i++) {
        temp = this.getYearDays(i)
        offset -= temp
    }
    if (offset <= 0) {
        offset += temp
        i--
    }
    this.ylYear = i
    let curMonthDays = this.monthDays(this.ylYear, 1)
    this._leap = this.leapMonth(this.ylYear)
    if (this._leap != 0) {
        this._leapDays = this.leapDays(this.ylYear)
    }
    let j = 1
    for (j = 1; j < 13 && curMonthDays < offset; curMonthDays = this.monthDays(this.ylYear, ++j)) {
        if (this._leap == j) {
            offset -= curMonthDays
            this._leapMonth = true
            if (offset > this._leapDays) {
                this._leapMonth = false
                offset -= this._leapDays
            } else {
                break
            }
        } else {
            offset -= curMonthDays
        }
    }

    this.ylMonth = j
    this.ylDay = offset
}

Lunar.prototype.getYearDays = function (year) {
    let sum = 348
    for (let i = 0x8000; i >= 0x10; i >>= 1) {
        sum += (this.dateInfo[year - 1900] & i) ? 1 : 0
    }
    let result = sum + this.leapDays(year)
    return result
}

Lunar.prototype.leapDays = function (year) {
    if (this.leapMonth(year)) {
        return (this.dateInfo[year - 1900] & 0x10000) ? 30 : 29
    } else {
        return (0)
    }
}

Lunar.prototype.leapMonth = function (year) {
    year = year ? year : this.ylYear
    return (this.dateInfo[year - 1900] & 0xf)
}

Lunar.prototype.monthDays = function (year, month) {
    return (this.dateInfo[year - 1900] & (0x10000 >> month)) ? 30 : 29
}

Lunar.prototype.getLunarTime = function () {
    let dateStr = ''
    if (this._leapMonth) {
        dateStr += '闰'
    }
    const tmp = ['初', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '廿']
    if (this.ylMonth > 10) {
        const m2 = parseInt(this.ylMonth - 10)
        if (m2 === 1) {
            dateStr += '冬月'
        }
        if (m2 === 2) {
            dateStr += '腊月'
        }
    } else if (this.ylMonth == 1) {
        if (dateStr === '闰') {
            dateStr = '闰一月'
        } else {
            dateStr += '正月'
        }

    } else {
        dateStr += tmp[this.ylMonth] + '月'
    }

    if (this.ylDay < 11) {
        dateStr += '初' + tmp[this.ylDay]
    } else if (this.ylDay === 20) {
        dateStr += '二十'
    } else if (this.ylDay === 30) {
        dateStr += '三十'
    } else {
        dateStr += (this.ylDay < 20 ? '十' : '廿') + tmp[this.ylDay % 10]
    }
    return dateStr
}

Lunar.prototype.getYearGanZhi = function () {
    const offset = this.solarYear - 4
    return this.tianGan[offset % 10] + this.yearDiZhi[offset % 12] + '年'
}

Lunar.prototype.getMonthGanZhi = function () {
    const yearStem = (this.solarYear - 4) % 10
    const firstStem = (yearStem * 2 + 2) % 10
    return this.tianGan[(firstStem + this.monthOffset) % 10] + this.monthDiZhi[this.monthOffset] + '月'
}

Lunar.prototype.getDayGanZhi = function () {
    return this.tianGan[this._difDay % 10] + this.yearDiZhi[(this._difDay + 4) % 12] + '日'
}

const calculatorInput = document.getElementById('calculatorInput')
const calculatorTime = document.getElementById('calculatorTime')
const calculatorOutputYear = document.getElementById('calculatorOutputYear')
const calculatorOutputMonth = document.getElementById('calculatorOutputMonth')
const calculatorOutputDay = document.getElementById('calculatorOutputDay')
const calculatorLunarOutput = document.getElementById('calculatorLunarOutput')
const beijingTime = new Date(Date.now() + 8 * 3600000).toISOString()
calculatorInput.value = beijingTime.slice(0, 10)
calculatorTime.value = beijingTime.slice(11, 19)

function calculate() {
    if (!calculatorInput.value || !calculatorInput.validity.valid || !calculatorTime.value || !calculatorTime.validity.valid) {
        for (const el of [calculatorOutputYear, calculatorOutputMonth, calculatorOutputDay, calculatorLunarOutput]) {
            el.textContent = ''
        }
        return
    }

    const lunar = new Lunar(calculatorInput.value, calculatorTime.value)
    calculatorOutputYear.textContent = lunar.getYearGanZhi()
    calculatorOutputMonth.textContent = lunar.getMonthGanZhi()
    calculatorOutputDay.textContent = lunar.getDayGanZhi()
    calculatorLunarOutput.textContent = '农历' + lunar.getLunarTime()
}

calculate()
for (const input of [calculatorInput, calculatorTime]) {
    input.addEventListener('input', calculate)
    input.addEventListener('change', calculate)
}
