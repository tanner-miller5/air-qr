// src/utils/airQrCore.js
import qrcode from 'qrcode-generator';
import { haarDWT, inverseHaarDWT, dct4x4, idct4x4 } from './mathUtils';

// --- Configuration ---
// We work on a fixed 512x512 center crop for consistency
const WORK_SIZE = 512;
const BLOCK_SIZE = 4; // DCT Block size
const STRENGTH = 30;  // Embedding strength (Higher = more robust, visible artifacts)

/**
 * 1. GENERATE MATRIX
 * Same as before, returns boolean matrix
 */
export const generateQrMatrix = async (text) => {
    const qr = qrcode(4, 'L'); // Version 4 (33x33) fits nicely in our grid
    qr.addData(text);
    qr.make();
    const count = qr.getModuleCount();
    const matrix = [];
    for (let r = 0; r < count; r++) {
        const row = [];
        for (let c = 0; c < count; c++) row.push(qr.isDark(r, c));
        matrix.push(row);
    }
    return matrix;
};

/**
 * 2. ENCODE (DWT-DCT)
 * Embeds QR data into the HL (Vertical Detail) band
 */
export const encodeAirQr = (imageData, qrMatrix) => {
    const { width, height, data } = imageData;

    // 1. Convert to Y (Luminance) channel matrix
    let Y = [];
    for (let y = 0; y < height; y++) {
        let row = [];
        for (let x = 0; x < width; x++) {
            const idx = (y * width + x) * 4;
            // Standard RGB to Y conversion
            row.push(0.299 * data[idx] + 0.587 * data[idx+1] + 0.114 * data[idx+2]);
        }
        Y.push(row);
    }

    // 2. Perform Haar DWT
    const coeffs = haarDWT(Y);
    // We use the HL band (Vertical Details) for embedding
    // HL is size (width/2) x (height/2)
    let HL = coeffs.HL;

    // 3. Flatten QR Matrix to bit stream
    const flatBits = qrMatrix.flat();
    let bitIndex = 0;

    // 4. Embed in 4x4 Blocks of HL
    // We scan HL in 4x4 blocks.
    const rows = HL.length;
    const cols = HL[0].length;

    for (let r = 0; r < rows - BLOCK_SIZE; r += BLOCK_SIZE) {
        for (let c = 0; c < cols - BLOCK_SIZE; c += BLOCK_SIZE) {
            if (bitIndex >= flatBits.length) break;

            // Extract 4x4 block
            let block = [];
            for(let i=0; i<4; i++) block.push(HL[r+i].slice(c, c+4));

            // DCT Transform
            let dctBlock = dct4x4(block);

            // EMBEDDING LOGIC: Relationship between Coeff(1,2) and Coeff(2,1)
            // These are mid-frequency coefficients.
            const v1 = dctBlock[1][2];
            const v2 = dctBlock[2][1];
            const bit = flatBits[bitIndex];
            const P = STRENGTH;

            // If Bit 1: Make v1 > v2 + P
            // If Bit 0: Make v2 > v1 + P
            if (bit === true) { // 1
                if (v1 - v2 < P) {
                    const avg = (v1 + v2) / 2;
                    dctBlock[1][2] = avg + (P/2) + 2;
                    dctBlock[2][1] = avg - (P/2) - 2;
                }
            } else { // 0
                if (v2 - v1 < P) {
                    const avg = (v1 + v2) / 2;
                    dctBlock[1][2] = avg - (P/2) - 2;
                    dctBlock[2][1] = avg + (P/2) + 2;
                }
            }

            // Inverse DCT
            let idctBlock = idct4x4(dctBlock);

            // Place back into HL
            for(let i=0; i<4; i++) {
                for(let j=0; j<4; j++) {
                    HL[r+i][c+j] = idctBlock[i][j];
                }
            }

            bitIndex++;
        }
    }

    // 5. Inverse DWT
    coeffs.HL = HL;
    const newY = inverseHaarDWT(coeffs);

    // 6. Write back to ImageData (Update RGB based on new Y)
    // We keep original Cb/Cr approx by scaling RGB
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const idx = (y * width + x) * 4;
            const oldY = 0.299 * data[idx] + 0.587 * data[idx+1] + 0.114 * data[idx+2];
            const diff = newY[y][x] - oldY;

            // Simple additive brightness change
            data[idx] = clamp(data[idx] + diff);     // R
            data[idx+1] = clamp(data[idx+1] + diff); // G
            data[idx+2] = clamp(data[idx+2] + diff); // B
        }
    }

    return new ImageData(data, width, height);
};

/**
 * 3. DECODE
 */
export const decodeAirQr = (imageData, qrSize) => {
    // 1. Get Y Channel
    const { width, height, data } = imageData;
    let Y = [];
    for (let y = 0; y < height; y++) {
        let row = [];
        for (let x = 0; x < width; x++) {
            const idx = (y * width + x) * 4;
            row.push(0.299 * data[idx] + 0.587 * data[idx+1] + 0.114 * data[idx+2]);
        }
        Y.push(row);
    }

    // 2. DWT
    const coeffs = haarDWT(Y);
    const HL = coeffs.HL;

    // 3. Extract Bits
    const bits = [];
    const rows = HL.length;
    const cols = HL[0].length;
    const totalBits = qrSize * qrSize;

    for (let r = 0; r < rows - BLOCK_SIZE; r += BLOCK_SIZE) {
        for (let c = 0; c < cols - BLOCK_SIZE; c += BLOCK_SIZE) {
            if (bits.length >= totalBits) break;

            let block = [];
            for(let i=0; i<4; i++) block.push(HL[r+i].slice(c, c+4));

            let dctBlock = dct4x4(block);

            // Compare Coefficients
            const v1 = dctBlock[1][2];
            const v2 = dctBlock[2][1];

            // If v1 > v2 it's a 1, else 0
            bits.push(v1 > v2);
        }
    }

    // 4. Reconstruct Matrix
    const matrix = [];
    while(bits.length) matrix.push(bits.splice(0, qrSize));

    return matrix;
};

const clamp = (v) => Math.max(0, Math.min(255, v));
export const drawMatrixToCanvas = (matrix, canvas) => { /* Keep your existing function */ };