#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const ColorExtractor = require('./color-extractor');

// 解析命令行参数
function parseArgs() {
    const args = process.argv.slice(2);
    let imagePath = null;
    let colorCount = 5;
    let format = 'hex'; // hex, rgb, both
    let jsonOutput = false;
    let help = false;

    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        
        if (arg === '--help' || arg === '-h') {
            help = true;
        } else if (arg === '--count' || arg === '-c') {
            if (i + 1 < args.length) {
                colorCount = parseInt(args[++i]);
                if (isNaN(colorCount) || colorCount < 1 || colorCount > 20) {
                    console.error('错误: 颜色数量必须是 1-20 之间的整数');
                    process.exit(1);
                }
            } else {
                console.error('错误: --count 参数需要一个值');
                process.exit(1);
            }
        } else if (arg === '--format' || arg === '-f') {
            if (i + 1 < args.length) {
                const f = args[++i];
                if (['hex', 'rgb', 'both'].includes(f)) {
                    format = f;
                } else {
                    console.error('错误: 格式必须是 hex, rgb 或 both');
                    process.exit(1);
                }
            } else {
                console.error('错误: --format 参数需要一个值');
                process.exit(1);
            }
        } else if (arg === '--json' || arg === '-j') {
            jsonOutput = true;
        } else if (!arg.startsWith('-')) {
            if (imagePath === null) {
                imagePath = arg;
            } else {
                console.error('错误: 只能指定一个图片路径');
                process.exit(1);
            }
        } else {
            console.error(`错误: 未知参数 ${arg}`);
            process.exit(1);
        }
    }

    return { imagePath, colorCount, format, jsonOutput, help };
}

// 显示帮助信息
function showHelp() {
    console.log(`
图片颜色提取工具 - colorpick

用法:
  colorpick <image-path> [选项]

选项:
  -h, --help              显示此帮助信息
  -c, --count <number>    提取的颜色数量 (默认: 5，范围: 1-20)
  -f, --format <type>     输出格式: hex, rgb, both (默认: hex)
  -j, --json              以 JSON 格式输出

示例:
  colorpick image.jpg
  colorpick logo.png -c 8
  colorpick photo.jpg -c 3 -f both
  colorpick icon.png -j

支持的图片格式: JPEG, PNG, WebP, GIF, AVIF, TIFF, SVG 等
    `);
}

function validateImagePath(imagePath) {
    if (!imagePath) {
        console.error('错误: 请指定图片路径');
        process.exit(1);
    }

    if (!fs.existsSync(imagePath)) {
        console.error(`错误: 文件不存在: ${imagePath}`);
        process.exit(1);
    }

    const stats = fs.statSync(imagePath);
    if (!stats.isFile()) {
        console.error(`错误: 不是文件: ${imagePath}`);
        process.exit(1);
    }
}

// 主函数
async function main() {
    const { imagePath, colorCount, format, jsonOutput, help } = parseArgs();

    if (help) {
        showHelp();
        process.exit(0);
    }

    validateImagePath(imagePath);

    try {
        if (!jsonOutput) {
            console.log(`正在提取图片颜色...`);
            console.log(`图片: ${path.basename(imagePath)}`);
            console.log(`提取颜色数量: ${colorCount}`);
            console.log();
        }

        const colors = await ColorExtractor.extractFromImage(imagePath, colorCount);

        if (jsonOutput) {
            const result = colors.map(color => ({
                hex: ColorExtractor.rgbToHex(color.r, color.g, color.b),
                rgb: {
                    r: color.r,
                    g: color.g,
                    b: color.b
                },
                rgbString: ColorExtractor.rgbToString(color.r, color.g, color.b)
            }));
            console.log(JSON.stringify(result, null, 2));
        } else {
            console.log('='.repeat(50));
            console.log('提取的主色调 (按重要性排序):');
            console.log('='.repeat(50));
            console.log();

            colors.forEach((color, index) => {
                const hex = ColorExtractor.rgbToHex(color.r, color.g, color.b);
                const rgbStr = ColorExtractor.rgbToString(color.r, color.g, color.b);
                
                console.log(`${index + 1}.`);
                
                if (format === 'hex' || format === 'both') {
                    console.log(`   HEX: ${hex}`);
                }
                if (format === 'rgb' || format === 'both') {
                    console.log(`   RGB: ${rgbStr}`);
                }
                
                // 输出带有背景色的颜色块 (仅在支持 ANSI 的终端)
                // 这里简化处理，不显示颜色块
                
                console.log();
            });

            console.log('='.repeat(50));
            console.log('提示: HEX 格式可直接用于 CSS 等设计工具');
        }

    } catch (error) {
        console.error(`错误: ${error.message}`);
        
        if (error.message.includes('Input buffer') || 
            error.message.includes('unsupported') ||
            error.message.includes('format')) {
            console.error('提示: 无法读取该图片格式，请确认文件是有效的图片文件');
            console.error('支持的格式: JPEG, PNG, WebP, GIF, AVIF, TIFF, SVG');
        } else if (error.message.includes('sharp')) {
            console.error('提示: 请确保已安装 sharp 依赖，运行 npm install');
        }
        
        process.exit(1);
    }
}

main();
