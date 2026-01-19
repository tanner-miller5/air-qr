// src/utils/mathUtils.js

// --- 1. Haar Discrete Wavelet Transform (DWT) ---
// Simple 1-level DWT. Input: 2D array. Output: Object {LL, LH, HL, HH}
export const haarDWT = (data) => {
    const h = data.length;
    const w = data[0].length;
    const halfH = h / 2;
    const halfW = w / 2;

    const LL = createMatrix(halfH, halfW);
    const LH = createMatrix(halfH, halfW);
    const HL = createMatrix(halfH, halfW);
    const HH = createMatrix(halfH, halfW);

    for (let r = 0; r < h; r += 2) {
        for (let c = 0; c < w; c += 2) {
            const p1 = data[r][c];
            const p2 = data[r][c + 1];
            const p3 = data[r + 1][c];
            const p4 = data[r + 1][c + 1];

            // Rows
            const L1 = (p1 + p2) / 2;
            const H1 = (p1 - p2) / 2;
            const L2 = (p3 + p4) / 2;
            const H2 = (p3 - p4) / 2;

            // Cols (Result)
            LL[r/2][c/2] = (L1 + L2) / 2;
            LH[r/2][c/2] = (L1 - L2) / 2;
            HL[r/2][c/2] = (H1 + H2) / 2;
            HH[r/2][c/2] = (H1 - H2) / 2;
        }
    }
    return { LL, LH, HL, HH };
};

// --- 2. Inverse Haar DWT ---
export const inverseHaarDWT = (coeffs) => {
    const { LL, LH, HL, HH } = coeffs;
    const halfH = LL.length;
    const halfW = LL[0].length;
    const h = halfH * 2;
    const w = halfW * 2;

    const output = createMatrix(h, w);

    for (let r = 0; r < halfH; r++) {
        for (let c = 0; c < halfW; c++) {
            const ll = LL[r][c];
            const lh = LH[r][c];
            const hl = HL[r][c];
            const hh = HH[r][c];

            const L1 = ll + lh;
            const L2 = ll - lh;
            const H1 = hl + hh;
            const H2 = hl - hh;

            output[r*2][c*2]     = L1 + H1;
            output[r*2][c*2+1]   = L1 - H1;
            output[r*2+1][c*2]   = L2 + H2;
            output[r*2+1][c*2+1] = L2 - H2;
        }
    }
    return output;
};

// --- 3. Discrete Cosine Transform (4x4 DCT) ---
const C = [0.5, 0.65328, 0.5, 0.27059]; // Constants for 4x4
const COS = [
    [0.5, 0.5, 0.5, 0.5],
    [0.653, 0.270, -0.270, -0.653],
    [0.5, -0.5, -0.5, 0.5],
    [0.270, -0.653, 0.653, -0.270]
];

export const dct4x4 = (block) => {
    // Simple naive implementation O(N^4) - fast enough for 4x4
    const res = createMatrix(4, 4);
    for (let u = 0; u < 4; u++) {
        for (let v = 0; v < 4; v++) {
            let sum = 0;
            for (let i = 0; i < 4; i++) {
                for (let j = 0; j < 4; j++) {
                    sum += block[i][j] * Math.cos(((2*i+1)*u*Math.PI)/8) * Math.cos(((2*j+1)*v*Math.PI)/8);
                }
            }
            const Cu = u === 0 ? 1/Math.sqrt(2) : 1;
            const Cv = v === 0 ? 1/Math.sqrt(2) : 1;
            res[u][v] = 0.25 * Cu * Cv * sum;
        }
    }
    return res;
};

export const idct4x4 = (block) => {
    const res = createMatrix(4, 4);
    for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
            let sum = 0;
            for (let u = 0; u < 4; u++) {
                for (let v = 0; v < 4; v++) {
                    const Cu = u === 0 ? 1/Math.sqrt(2) : 1;
                    const Cv = v === 0 ? 1/Math.sqrt(2) : 1;
                    sum += Cu * Cv * block[u][v] * Math.cos(((2*i+1)*u*Math.PI)/8) * Math.cos(((2*j+1)*v*Math.PI)/8);
                }
            }
            res[i][j] = 0.25 * sum;
        }
    }
    return res;
};

// --- Helper: Matrix Creator ---
const createMatrix = (rows, cols) => Array.from({ length: rows }, () => new Array(cols).fill(0));