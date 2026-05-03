document.addEventListener('DOMContentLoaded', function() {
    const dropZone = document.getElementById('dropZone');
    const fileInput = document.getElementById('fileInput');
    const selectBtn = document.getElementById('selectBtn');
    const resultSection = document.getElementById('resultSection');
    const colorPalette = document.getElementById('colorPalette');
    const colorCountSelect = document.getElementById('colorCount');
    const reExtractBtn = document.getElementById('reExtractBtn');
    const copyToast = document.getElementById('copyToast');
    const canvas = document.getElementById('canvas');
    const ctx = canvas.getContext('2d');
    const previewGrid = document.getElementById('previewGrid');
    const imageCount = document.getElementById('imageCount');
    const clearBtn = document.getElementById('clearBtn');
    const exportCssBtn = document.getElementById('exportCssBtn');
    const exportJsonBtn = document.getElementById('exportJsonBtn');

    let uploadedImages = [];
    let currentColors = [];
    let isProcessing = false;

    function showLoading() {
        colorPalette.innerHTML = `
            <div class="loading-container">
                <div class="loading-spinner"></div>
                <p>正在提取颜色...</p>
            </div>
        `;
        isProcessing = true;
        reExtractBtn.disabled = true;
        colorCountSelect.disabled = true;
        exportCssBtn.disabled = true;
        exportJsonBtn.disabled = true;
    }

    function hideLoading() {
        isProcessing = false;
        reExtractBtn.disabled = false;
        colorCountSelect.disabled = false;
        exportCssBtn.disabled = false;
        exportJsonBtn.disabled = false;
    }

    function updateImageCount() {
        const count = uploadedImages.length;
        imageCount.textContent = `${count} 张图片`;
    }

    selectBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', handleFileSelect);
    
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('drag-over');
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('drag-over');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('drag-over');
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            processFiles(files);
        }
    });

    reExtractBtn.addEventListener('click', () => {
        if (uploadedImages.length > 0 && !isProcessing) {
            extractColorsFromAllImages();
        }
    });

    colorCountSelect.addEventListener('change', () => {
        if (uploadedImages.length > 0 && !isProcessing) {
            extractColorsFromAllImages();
        }
    });

    clearBtn.addEventListener('click', () => {
        uploadedImages = [];
        currentColors = [];
        previewGrid.innerHTML = '';
        resultSection.classList.add('hidden');
        fileInput.value = '';
    });

    exportCssBtn.addEventListener('click', () => {
        if (currentColors.length === 0) return;
        const cssContent = generateCSS(currentColors);
        downloadFile('color-palette.css', cssContent, 'text/css');
        showCopyToast();
    });

    exportJsonBtn.addEventListener('click', () => {
        if (currentColors.length === 0) return;
        const jsonContent = generateJSON(currentColors);
        downloadFile('color-palette.json', jsonContent, 'application/json');
        showCopyToast();
    });

    function handleFileSelect(e) {
        const files = e.target.files;
        if (files.length > 0) {
            processFiles(files);
        }
    }

    function processFiles(files) {
        const imageFiles = Array.from(files).filter(f => f.type.startsWith('image/'));
        
        if (imageFiles.length === 0) {
            alert('请选择图片文件！');
            return;
        }

        let loadedCount = 0;
        const totalToLoad = imageFiles.length;

        imageFiles.forEach(file => {
            const reader = new FileReader();
            reader.onload = function(e) {
                const img = new Image();
                img.onload = function() {
                    uploadedImages.push({
                        img: img,
                        name: file.name,
                        dataUrl: e.target.result
                    });
                    
                    addPreviewImage(e.target.result, file.name);
                    
                    loadedCount++;
                    if (loadedCount === totalToLoad) {
                        updateImageCount();
                        resultSection.classList.remove('hidden');
                        extractColorsFromAllImages();
                        resultSection.scrollIntoView({ behavior: 'smooth' });
                    }
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        });
    }

    function addPreviewImage(dataUrl, name) {
        const previewItem = document.createElement('div');
        previewItem.className = 'preview-item';
        
        previewItem.innerHTML = `
            <img src="${dataUrl}" alt="${name}" title="${name}">
            <div class="preview-overlay">
                <span class="preview-name">${name}</span>
            </div>
        `;
        
        previewGrid.appendChild(previewItem);
    }

    async function extractColorsFromAllImages() {
        if (isProcessing || uploadedImages.length === 0) return;
        
        showLoading();
        
        const colorCount = parseInt(colorCountSelect.value);
        const allPixels = [];
        
        const maxSize = 80;
        
        for (const imageData of uploadedImages) {
            const img = imageData.img;
            
            let width = img.width;
            let height = img.height;
            
            if (width > maxSize || height > maxSize) {
                if (width > height) {
                    height = Math.round(height * maxSize / width);
                    width = maxSize;
                } else {
                    width = Math.round(width * maxSize / height);
                    height = maxSize;
                }
            }
            
            canvas.width = width;
            canvas.height = height;
            ctx.drawImage(img, 0, 0, width, height);
            
            const imageDataCtx = ctx.getImageData(0, 0, width, height);
            const pixels = imageDataCtx.data;
            
            const sampleStep = 2;
            for (let i = 0; i < pixels.length; i += 4 * sampleStep) {
                if (pixels[i + 3] > 0) {
                    allPixels.push({
                        r: pixels[i],
                        g: pixels[i + 1],
                        b: pixels[i + 2],
                        a: pixels[i + 3]
                    });
                }
            }
            
            await new Promise(resolve => setTimeout(resolve, 10));
        }
        
        if (allPixels.length === 0) {
            currentColors = [{ r: 0, g: 0, b: 0 }];
        } else {
            currentColors = KMeansExtractor.extractFromColors(allPixels, colorCount);
        }
        
        displayColors(currentColors);
        hideLoading();
    }

    function displayColors(colors) {
        colorPalette.innerHTML = '';
        
        colors.forEach((color, index) => {
            const colorItem = document.createElement('button');
            colorItem.className = 'color-item';
            colorItem.type = 'button';
            
            const hex = rgbToHex(color.r, color.g, color.b);
            const rgbText = `rgb(${color.r}, ${color.g}, ${color.b})`;
            
            colorItem.setAttribute('aria-label', `颜色 ${index + 1}: ${hex}, ${rgbText}，点击复制色码`);
            colorItem.setAttribute('title', `点击复制 ${hex}`);
            
            colorItem.innerHTML = `
                <div class="color-block" style="background-color: ${hex};" aria-hidden="true"></div>
                <div class="color-info">
                    <div class="color-hex">${hex}</div>
                    <div class="color-rgb">${rgbText}</div>
                </div>
            `;
            
            function handleCopy() {
                copyToClipboard(hex);
            }
            
            colorItem.addEventListener('click', handleCopy);
            colorItem.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCopy();
                }
            });
            
            colorPalette.appendChild(colorItem);
        });
    }

    function generateCSS(colors) {
        let css = `:root {\n`;
        
        colors.forEach((color, index) => {
            const hex = rgbToHex(color.r, color.g, color.b);
            css += `  --color-${index + 1}: ${hex};\n`;
            css += `  --color-${index + 1}-rgb: ${color.r}, ${color.g}, ${color.b};\n`;
        });
        
        css += `}\n\n`;
        css += `/* 调色板导出 - ${new Date().toISOString().split('T')[0]} */\n`;
        css += `/* 共 ${colors.length} 种颜色 */\n`;
        
        return css;
    }

    function generateJSON(colors) {
        const result = {
            exportedAt: new Date().toISOString(),
            colorCount: colors.length,
            colors: colors.map((color, index) => ({
                index: index + 1,
                hex: rgbToHex(color.r, color.g, color.b),
                rgb: {
                    r: color.r,
                    g: color.g,
                    b: color.b
                },
                rgbString: `rgb(${color.r}, ${color.g}, ${color.b})`
            }))
        };
        
        return JSON.stringify(result, null, 2);
    }

    function downloadFile(filename, content, mimeType) {
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    function copyToClipboard(text) {
        navigator.clipboard.writeText(text).then(() => {
            showCopyToast();
        }).catch(() => {
            const textarea = document.createElement('textarea');
            textarea.value = text;
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
            showCopyToast();
        });
    }

    function showCopyToast() {
        copyToast.classList.remove('hidden');
        setTimeout(() => {
            copyToast.classList.add('hidden');
        }, 2000);
    }

    function rgbToHex(r, g, b) {
        return '#' + [r, g, b].map(x => {
            const hex = x.toString(16);
            return hex.length === 1 ? '0' + hex : hex;
        }).join('').toUpperCase();
    }
});

const KMeansExtractor = {
    extract(pixels, k, maxIterations = 8) {
        const colors = [];
        const sampleStep = 2;
        
        for (let i = 0; i < pixels.length; i += 4 * sampleStep) {
            if (pixels[i + 3] > 0) {
                colors.push({
                    r: pixels[i],
                    g: pixels[i + 1],
                    b: pixels[i + 2],
                    a: pixels[i + 3]
                });
            }
        }

        return this.extractFromColors(colors, k, maxIterations);
    },

    extractFromColors(colors, k, maxIterations = 8) {
        if (colors.length === 0) {
            return [{ r: 0, g: 0, b: 0 }];
        }

        if (colors.length <= k) {
            return this.getUniqueColors(colors).slice(0, k);
        }

        let centroids = this.kMeansPlusPlus(colors, k);
        let clusters = [];

        for (let iter = 0; iter < maxIterations; iter++) {
            clusters = this.assignToClusters(colors, centroids);
            
            const newCentroids = this.updateCentroids(clusters, centroids);
            
            if (this.centroidsConverged(centroids, newCentroids)) {
                centroids = newCentroids;
                break;
            }
            
            centroids = newCentroids;
        }

        return this.sortByClusterSize(centroids, clusters);
    },

    getUniqueColors(colors) {
        const unique = [];
        const seen = new Set();
        
        colors.forEach(color => {
            const key = `${color.r},${color.g},${color.b}`;
            if (!seen.has(key)) {
                seen.add(key);
                unique.push({ r: color.r, g: color.g, b: color.b });
            }
        });
        
        return unique;
    },

    kMeansPlusPlus(colors, k) {
        const centroids = [];
        
        centroids.push({ ...colors[Math.floor(Math.random() * colors.length)] });
        
        for (let i = 1; i < k; i++) {
            const distances = colors.map(color => {
                let minDist = Infinity;
                centroids.forEach(centroid => {
                    const dist = this.colorDistance(color, centroid);
                    if (dist < minDist) minDist = dist;
                });
                return minDist * minDist;
            });
            
            const totalDistance = distances.reduce((a, b) => a + b, 0);
            let random = Math.random() * totalDistance;
            
            for (let j = 0; j < colors.length; j++) {
                random -= distances[j];
                if (random <= 0) {
                    centroids.push({ ...colors[j] });
                    break;
                }
            }
        }
        
        return centroids;
    },

    assignToClusters(colors, centroids) {
        const clusters = new Array(centroids.length).fill(null).map(() => []);
        
        colors.forEach(color => {
            let minDist = Infinity;
            let closestIndex = 0;
            
            centroids.forEach((centroid, index) => {
                const dist = this.colorDistance(color, centroid);
                if (dist < minDist) {
                    minDist = dist;
                    closestIndex = index;
                }
            });
            
            clusters[closestIndex].push(color);
        });
        
        return clusters;
    },

    updateCentroids(clusters, oldCentroids) {
        return clusters.map((cluster, index) => {
            if (cluster.length === 0) {
                return oldCentroids[index];
            }
            
            let sumR = 0, sumG = 0, sumB = 0;
            cluster.forEach(color => {
                sumR += color.r;
                sumG += color.g;
                sumB += color.b;
            });
            
            return {
                r: Math.round(sumR / cluster.length),
                g: Math.round(sumG / cluster.length),
                b: Math.round(sumB / cluster.length)
            };
        });
    },

    centroidsConverged(oldCentroids, newCentroids) {
        const threshold = 1;
        
        for (let i = 0; i < oldCentroids.length; i++) {
            const dist = this.colorDistance(oldCentroids[i], newCentroids[i]);
            if (dist > threshold) {
                return false;
            }
        }
        
        return true;
    },

    colorDistance(c1, c2) {
        const dr = c1.r - c2.r;
        const dg = c1.g - c2.g;
        const db = c1.b - c2.b;
        return Math.sqrt(dr * dr + dg * dg + db * db);
    },

    sortByClusterSize(centroids, clusters) {
        const withSize = centroids.map((centroid, index) => ({
            color: centroid,
            size: clusters[index] ? clusters[index].length : 0
        }));
        
        withSize.sort((a, b) => b.size - a.size);
        
        return withSize.map(item => item.color);
    }
};
