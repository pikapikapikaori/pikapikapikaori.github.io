import { boot } from './bootstrap.js'
import { renderLayout } from './layout.js'
import { startRouter } from './router.js'

// 启动失败时遮罩保留并显示错误，这里只负责避免未处理的拒绝
boot({
    render: async () => {
        renderLayout()
        await startRouter()
    },
}).catch(() => {})
