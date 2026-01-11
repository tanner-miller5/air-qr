// src/components/AirQrStudio.js
import React, { useState, useRef, useEffect } from 'react';
import { generateQrMatrix, encodeAirQr, decodeAirQr, drawMatrixToCanvas } from '../utils/airQrCore';

const AirQrStudio = () => {
    const [imageSrc, setImageSrc] = useState(null);
    const [message, setMessage] = useState('Hello World');
    const [offsetKey, setOffsetKey] = useState(5);
    const [status, setStatus] = useState('Idle');

    const canvasRef = useRef(null);
    const resultCanvasRef = useRef(null);
    const decodeCanvasRef = useRef(null);

    // Handle File Upload
    const handleImageUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                const img = new Image();
                img.onload = () => {
                    setImageSrc(img);
                    drawImageToCanvas(img, canvasRef.current);
                };
                img.src = event.target.result;
            };
            reader.readAsDataURL(file);
        }
    };

    const drawImageToCanvas = (img, canvas) => {
        if(!canvas) return;
        const ctx = canvas.getContext('2d');
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);
    };

    // Phase 3: Pixel Embedding
    const handleEncode = async () => {
        if (!imageSrc) return alert("Please upload an image first.");
        setStatus('Processing...');

        try {
            // 1. Generate Matrix
            const matrix = await generateQrMatrix(message);

            // 2. Prepare Canvas
            const ctx = canvasRef.current.getContext('2d');
            const imageData = ctx.getImageData(0, 0, canvasRef.current.width, canvasRef.current.height);

            // 3. Encode (The "Weave")
            const encodedData = encodeAirQr(imageData, matrix, parseInt(offsetKey), parseInt(offsetKey));

            // 4. Render Result
            const resCtx = resultCanvasRef.current.getContext('2d');
            resultCanvasRef.current.width = canvasRef.current.width;
            resultCanvasRef.current.height = canvasRef.current.height;
            resCtx.putImageData(encodedData, 0, 0);

            setStatus('Encoded! (Hidden in Blue Channel)');
        } catch (err) {
            setStatus('Error: ' + err.message);
        }
    };

    // Phase 4: Decoding
    const handleDecode = async () => {
        if (!resultCanvasRef.current) return;

        try {
            const ctx = resultCanvasRef.current.getContext('2d');
            const imageData = ctx.getImageData(0,0, resultCanvasRef.current.width, resultCanvasRef.current.height);

            // Note: We need to know the matrix size.
            // In a real app, we might encode the size in the first few pixels or bruteforce common sizes.
            // Here we assume a standard Version 2 QR (25x25) or Version 4 (33x33) etc based on input.
            // For the demo, we re-generate to get size, or assume a fixed size if we knew it.
            // Let's cheat slightly and re-calc size from message for this demo,
            // OR just assume the user knows it.
            const tempMatrix = await generateQrMatrix(message);
            const size = tempMatrix.length;

            const decodedMatrix = decodeAirQr(imageData, size, parseInt(offsetKey), parseInt(offsetKey));

            // Render the recovered QR code
            decodeCanvasRef.current.width = 200;
            decodeCanvasRef.current.height = 200;
            drawMatrixToCanvas(decodedMatrix, decodeCanvasRef.current);
            setStatus('Decoded successfully!');
        } catch (err) {
            setStatus('Decode Error: ' + err.message);
        }
    };

    return (
        <div style={{ padding: '20px', color: 'white' }}>
            <h2>Air-QR Studio</h2>

            <div style={{ marginBottom: '20px', border: '1px solid #444', padding: '20px' }}>
                <h3>1. Configuration</h3>
                <input type="file" onChange={handleImageUpload} accept="image/*" />
                <br /><br />
                <input
                    type="text"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Secret Message"
                />
                <input
                    type="number"
                    value={offsetKey}
                    onChange={(e) => setOffsetKey(e.target.value)}
                    placeholder="Offset Key"
                    style={{marginLeft: '10px', width: '60px'}}
                />
                <br /><br />
                <button onClick={handleEncode}>Encrypt into Image</button>
                <button onClick={handleDecode} style={{marginLeft: '10px'}}>Decrypt & Verify</button>
                <p>Status: {status}</p>
            </div>

            <div style={{ display: 'flex', gap: '20px', justifyContent: 'center' }}>
                <div>
                    <h4>Original</h4>
                    <canvas ref={canvasRef} style={{ maxWidth: '300px', border: '1px solid grey' }} />
                </div>
                <div>
                    <h4>Air-QR Processed (Steganography)</h4>
                    <canvas ref={resultCanvasRef} style={{ maxWidth: '300px', border: '1px solid cyan' }} />
                </div>
                <div>
                    <h4>Decoded Data View</h4>
                    <canvas ref={decodeCanvasRef} style={{ maxWidth: '300px', border: '1px solid lime' }} />
                </div>
            </div>
        </div>
    );
};

export default AirQrStudio;