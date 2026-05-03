const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.ico': 'image/x-icon',
    '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
    let filePath = req.url;
    
    // 默认页面
    if (filePath === '/') {
        filePath = '/index.html';
    }
    
    // 构建完整文件路径
    filePath = path.join(PUBLIC_DIR, filePath);
    
    // 检查文件是否存在
    fs.exists(filePath, (exists) => {
        if (!exists) {
            res.writeHead(404, { 'Content-Type': 'text/plain' });
            res.end('404 Not Found');
            return;
        }
        
        // 获取文件扩展名
        const extname = path.extname(filePath);
        const contentType = MIME_TYPES[extname] || 'application/octet-stream';
        
        // 读取文件并发送
        fs.readFile(filePath, (err, content) => {
            if (err) {
                if (err.code === 'ENOENT') {
                    res.writeHead(404, { 'Content-Type': 'text/plain' });
                    res.end('404 Not Found');
                } else {
                    res.writeHead(500);
                    res.end('Server Error: ' + err.code);
                }
            } else {
                res.writeHead(200, { 'Content-Type': contentType });
                res.end(content, 'utf-8');
            }
        });
    });
});

server.listen(PORT, () => {
    console.log(`
========================================
  图片颜色提取工具
========================================

前端页面已启动: http://localhost:${PORT}

使用方法:
  1. 在浏览器中打开上述地址
  2. 拖拽图片或点击选择图片
  3. 查看提取的主色调
  4. 点击颜色块可复制色码

CLI 工具使用:
  安装依赖后运行: colorpick <图片路径>
  示例: colorpick image.jpg -c 5

========================================
按 Ctrl+C 停止服务器
========================================
    `);
});
