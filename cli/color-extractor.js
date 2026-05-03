// K-means 颜色提取算法 - Node.js 版本
const sharp = require('sharp');

class ColorExtractor {
    static async extractFromImage(imagePath, k = 5, maxIterations = 8) {
        const image = sharp(imagePath);
        
        const metadata = await image.metadata();
        
        const maxSize = 80;
        let resizeWidth = metadata.width;
        let resizeHeight = metadata.height;
        
        if (resizeWidth > maxSize || resizeHeight > maxSize) {
            if (resizeWidth > resizeHeight) {
                resizeHeight = Math.round(resizeHeight * maxSize / resizeWidth);
                resizeWidth = maxSize;
            } else {
                resizeWidth = Math.round(resizeWidth * maxSize / resizeHeight);
                resizeHeight = maxSize;
            }
        }
        
        const rawData = await image
            .resize(resizeWidth, resizeHeight, { fit: 'inside' })
            .ensureAlpha()
            .raw()
            .toBuffer({ resolveWithObject: true });
        
        const pixels = rawData.data;
        const sampleStep = 2;
        
        const colors = [];
        for (let i = 0; i < pixels.length; i += 4 * sampleStep) {
            const alpha = pixels[i + 3];
            if (alpha > 0) {
                colors.push({
                    r: pixels[i],
                    g: pixels[i + 1],
                    b: pixels[i + 2],
                    a: alpha
                });
            }
        }

        if (colors.length === 0) {
            return [{ r: 0, g: 0, b: 0 }];
        }

        // 如果颜色数量少于 k，返回所有唯一颜色
        if (colors.length <= k) {
            return this.getUniqueColors(colors).slice(0, k);
        }

        // K-means++ 初始化中心点
        let centroids = this.kMeansPlusPlus(colors, k);
        let clusters = [];

        for (let iter = 0; iter < maxIterations; iter++) {
            // 分配颜色到最近的簇
            clusters = this.assignToClusters(colors, centroids);
            
            // 更新簇中心
            const newCentroids = this.updateCentroids(clusters, centroids);
            
            // 检查收敛
            if (this.centroidsConverged(centroids, newCentroids)) {
                centroids = newCentroids;
                break;
            }
            
            centroids = newCentroids;
        }

        // 按簇大小排序，返回前 k 个
        return this.sortByClusterSize(centroids, clusters);
    }

    static getUniqueColors(colors) {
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
    }

    static kMeansPlusPlus(colors, k) {
        const centroids = [];
        
        // 随机选择第一个中心
        centroids.push({ ...colors[Math.floor(Math.random() * colors.length)] });
        
        // 选择剩下的 k-1 个中心
        for (let i = 1; i < k; i++) {
            const distances = colors.map(color => {
                let minDist = Infinity;
                centroids.forEach(centroid => {
                    const dist = this.colorDistance(color, centroid);
                    if (dist < minDist) minDist = dist;
                });
                return minDist * minDist; // 平方以增加距离的权重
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
    }

    static assignToClusters(colors, centroids) {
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
    }

    static updateCentroids(clusters, oldCentroids) {
        return clusters.map((cluster, index) => {
            if (cluster.length === 0) {
                // 如果簇为空，保留旧的中心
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
    }

    static centroidsConverged(oldCentroids, newCentroids) {
        const threshold = 1; // 颜色差值阈值
        
        for (let i = 0; i < oldCentroids.length; i++) {
            const dist = this.colorDistance(oldCentroids[i], newCentroids[i]);
            if (dist > threshold) {
                return false;
            }
        }
        
        return true;
    }

    static colorDistance(c1, c2) {
        // 简单的 RGB 欧氏距离
        const dr = c1.r - c2.r;
        const dg = c1.g - c2.g;
        const db = c1.b - c2.b;
        return Math.sqrt(dr * dr + dg * dg + db * db);
    }

    static sortByClusterSize(centroids, clusters) {
        const withSize = centroids.map((centroid, index) => ({
            color: centroid,
            size: clusters[index] ? clusters[index].length : 0
        }));
        
        withSize.sort((a, b) => b.size - a.size);
        
        return withSize.map(item => item.color);
    }

    static rgbToHex(r, g, b) {
        return '#' + [r, g, b].map(x => {
            const hex = x.toString(16);
            return hex.length === 1 ? '0' + hex : hex;
        }).join('').toUpperCase();
    }

    static rgbToString(r, g, b) {
        return `rgb(${r}, ${g}, ${b})`;
    }
}

module.exports = ColorExtractor;
