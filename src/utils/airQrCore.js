// src/utils/airQrCore.js
import QRCode from 'qrcode';

/**
 * Generates a raw boolean matrix from a text string.
 * @param {string} text - The text to encode.
 * @returns {Promise<boolean[][]>} - A 2D array of true/false (black/white).
 */
export const generateQrMatrix = async (text) => {
    try {
        // Generate raw QR data
        const rawData = await QRCode.create(text, { errorCorrectionLevel: 'H' });
        const size = rawData.modules.size;
        const data = rawData.modules.data; // Uint8Array

        // Convert flat array to 2D boolean matrix
        const matrix = [];
        for (let r = 0; r < size; r++) {
            const row = [];
            for (let c = 0; c < size; c++) {
                // qrcode lib stores data as 1 (black) and 0 (white)
                row.push(data[r * size + c] === 1);
            }
            matrix.push(row);
        }
        return matrix;
    } catch (err) {
        console.error("QR Generation Error:", err);
        throw err;
    }
};

/**
 * Encodes a QR matrix into an image's pixel data using LSB steganography.
 * @param {ImageData} imageData - The canvas ImageData object (RGBA).
 * @param {boolean[][]} qrMatrix - The 2D boolean matrix of the QR code.
 * @param {number} offsetX - Security offset X.
 * @param {number} offsetY - Security offset Y.
 * @returns {ImageData} - The modified ImageData.
 */
export const encodeAirQr = (imageData, qrMatrix, offsetX, offsetY) => {
    const width = imageData.width;
    const height = imageData.height;
    const data = imageData.data; // RGBA array
    const qrSize = qrMatrix.length;

    // Calculate Strides
    const strideX = Math.floor(width / qrSize);
    const strideY = Math.floor(height / qrSize);

    if (offsetX >= strideX || offsetY >= strideY) {
        throw new Error(`Offsets must be smaller than strides (X:${strideX}, Y:${strideY})`);
    }

    // Iterate over the QR Matrix
    for (let r = 0; r < qrSize; r++) {
        for (let c = 0; c < qrSize; c++) {
            const bit = qrMatrix[r][c] ? 1 : 0;

            // Coordinate Mapping
            const targetX = (c * strideX) + offsetX;
            const targetY = (r * strideY) + offsetY;

            // Get the pixel index in the 1D array (4 channels: R, G, B, A)
            const pixelIndex = (targetY * width + targetX) * 4;

            // Embed into Blue Channel (Index + 2)
            // LSB Substitution: clear last bit using & 0xFE, then add QR bit
            data[pixelIndex + 2] = (data[pixelIndex + 2] & 0xFE) | bit;
        }
    }

    return imageData;
};

/**
 * Decodes the Air-QR data from an image back into a matrix.
 * @param {ImageData} imageData - The scanned image data.
 * @param {number} expectedSize - The N dimension of the expected QR (e.g., 21, 25).
 * Note: Real implementation might need to bruteforce/detect this.
 * @param {number} offsetX - Security offset X.
 * @param {number} offsetY - Security offset Y.
 * @returns {boolean[][]} - The reconstructed matrix.
 */
export const decodeAirQr = (imageData, expectedSize, offsetX, offsetY) => {
    const width = imageData.width;
    const height = imageData.height;
    const data = imageData.data;

    const strideX = Math.floor(width / expectedSize);
    const strideY = Math.floor(height / expectedSize);

    const matrix = [];

    for (let r = 0; r < expectedSize; r++) {
        const row = [];
        for (let c = 0; c < expectedSize; c++) {
            const targetX = (c * strideX) + offsetX;
            const targetY = (r * strideY) + offsetY;

            const pixelIndex = (targetY * width + targetX) * 4;

            // Extract LSB from Blue Channel
            const bit = data[pixelIndex + 2] & 1;
            row.push(bit === 1);
        }
        matrix.push(row);
    }

    return matrix;
};

// Helper to draw matrix to a canvas for verification/scanning
export const drawMatrixToCanvas = (matrix, canvas) => {
    const ctx = canvas.getContext('2d');
    const size = matrix.length;
    const scale = Math.floor(canvas.width / size); // Scale up for visibility

    ctx.fillStyle = 'white';
    ctx.fillRect(0,0, canvas.width, canvas.height);
    ctx.fillStyle = 'black';

    for(let r=0; r<size; r++){
        for(let c=0; c<size; c++){
            if(matrix[r][c]) {
                ctx.fillRect(c*scale, r*scale, scale, scale);
            }
        }
    }
}