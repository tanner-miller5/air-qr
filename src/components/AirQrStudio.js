import React, { useState, useRef, useEffect } from 'react';
import { generateQrMatrix, encodeAirQr, decodeAirQr } from '../utils/airQrCore';

const AirQrStudio = () => {
    // --- State ---
    const [imageSrc, setImageSrc] = useState(null);
    const [videoSrc, setVideoSrc] = useState(null);
    const [outputSrc, setOutputSrc] = useState(null);
    const [outputType, setOutputType] = useState(null);

    const [status, setStatus] = useState('Idle');
    const [isScanning, setIsScanning] = useState(false);
    const [qrFound, setQrFound] = useState(false);
    const [message, setMessage] = useState('Hello World');

    // --- Refs ---
    const canvasRef = useRef(null);       // Input View (Source / Processing Buffer)
    const resultCanvasRef = useRef(null); // Output View (Hidden, used for export)
    const decodeCanvasRef = useRef(null); // Decoded View (Result)
    const videoRef = useRef(null);        // Video feed element
    const requestRef = useRef(null);      // Animation loop ID

    // --- Constants ---
    const TARGET_SIZE = 512;
    const QR_SIZE = 33; // Version 4

    // --- Cleanup ---
    useEffect(() => {
        return () => stopScan();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // --- Helpers ---
    const drawMatrix = (matrix, canvas) => {
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const size = matrix.length;
        const scaleX = canvas.width / size;
        const scaleY = canvas.height / size;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#000000';
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                if (matrix[r][c]) {
                    ctx.fillRect(c * scaleX, r * scaleY, Math.ceil(scaleX), Math.ceil(scaleY));
                }
            }
        }
    };

    const validateMatrix = (matrix) => {
        if (!matrix || matrix.length !== QR_SIZE) return false;
        const checkFinder = (r, c) => {
            if (!matrix[r + 3][c + 3]) return false;
            if (matrix[r + 1][c + 3]) return false; if (matrix[r + 5][c + 3]) return false;
            if (matrix[r + 3][c + 1]) return false; if (matrix[r + 3][c + 5]) return false;
            if (!matrix[r][c]) return false;         if (!matrix[r][c + 6]) return false;
            if (!matrix[r + 6][c]) return false;     if (!matrix[r + 6][c + 6]) return false;
            return true;
        };
        return checkFinder(0, 0) && checkFinder(0, QR_SIZE - 7) && checkFinder(QR_SIZE - 7, 0);
    };

    // --- 1. File Handling ---
    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        stopScan();

        // Reset State
        setStatus('File loaded. Click Encode or Decode.');
        setQrFound(false);
        setOutputSrc(null);

        if (file.type.startsWith('video/')) {
            const url = URL.createObjectURL(file);
            setVideoSrc(url);
            setImageSrc(null);
            // Load video into element for processing (but don't play yet)
            if (videoRef.current) {
                videoRef.current.src = url;
                videoRef.current.srcObject = null;
            }
        } else {
            const reader = new FileReader();
            reader.onload = (event) => {
                setImageSrc(event.target.result);
                setVideoSrc(null);
                const img = new Image();
                img.onload = () => {
                    // Draw to canvas immediately for preview
                    const canvas = canvasRef.current;
                    const ctx = canvas.getContext('2d');
                    canvas.width = TARGET_SIZE;
                    canvas.height = TARGET_SIZE;
                    // Center crop
                    const scale = Math.max(TARGET_SIZE / img.width, TARGET_SIZE / img.height);
                    const x = (TARGET_SIZE - img.width * scale) / 2;
                    const y = (TARGET_SIZE - img.height * scale) / 2;
                    ctx.drawImage(img, x, y, img.width * scale, img.height * scale);
                };
                img.src = event.target.result;
            };
            reader.readAsDataURL(file);
        }
    };

    // --- 2. Manual Action: Encode ---
    const handleEncode = async () => {
        if (!imageSrc) return;
        setStatus('Encoding...');

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        const imageData = ctx.getImageData(0, 0, TARGET_SIZE, TARGET_SIZE);

        const qrMatrix = await generateQrMatrix(message);
        const encodedData = encodeAirQr(imageData, qrMatrix);

        const resCanvas = resultCanvasRef.current;
        resCanvas.width = TARGET_SIZE;
        resCanvas.height = TARGET_SIZE;
        resCanvas.getContext('2d').putImageData(encodedData, 0, 0);

        setOutputSrc(resCanvas.toDataURL('image/png'));
        setOutputType('image');
        setStatus('Encoding Complete.');
    };

    // --- 3. Manual Action: Decode Upload ---
    const handleDecodeUpload = () => {
        if (imageSrc) {
            // Static Image Decode
            setStatus('Decoding Image...');
            const canvas = canvasRef.current;
            const ctx = canvas.getContext('2d');
            const imageData = ctx.getImageData(0, 0, TARGET_SIZE, TARGET_SIZE);

            const matrix = decodeAirQr(imageData, QR_SIZE);
            drawMatrix(matrix, decodeCanvasRef.current);

            if (validateMatrix(matrix)) {
                setQrFound(true);
                setStatus('Valid QR Found in Image.');
            } else {
                setQrFound(false);
                setStatus('No valid signal found.');
            }
        } else if (videoSrc) {
            // Uploaded Video Decode
            if (videoRef.current) {
                videoRef.current.src = videoSrc;
                videoRef.current.play();
                setIsScanning(true);
                setQrFound(false);
                setStatus('Scanning Uploaded Video...');
                requestRef.current = requestAnimationFrame(scanFrame);
            }
        }
    };

    // --- 4. Camera Scanning ---
    const startCamera = async () => {
        stopScan();
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
            });
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                // Force play to ensure feed starts
                videoRef.current.onloadedmetadata = () => {
                    videoRef.current.play();
                };

                setIsScanning(true);
                setQrFound(false);
                setVideoSrc(null); // Ensure we are in Camera mode, not File mode
                setImageSrc(null); // Clear static image
                setStatus('Camera Active. Align phone in box.');
                requestRef.current = requestAnimationFrame(scanFrame);
            }
        } catch (err) {
            console.error(err);
            setStatus('Camera Error: ' + err.message);
        }
    };

    const stopScan = () => {
        setIsScanning(false);
        if (requestRef.current) cancelAnimationFrame(requestRef.current);
        if (videoRef.current) {
            videoRef.current.pause();
            if (videoRef.current.srcObject) {
                videoRef.current.srcObject.getTracks().forEach(t => t.stop());
                videoRef.current.srcObject = null;
            }
        }
    };

    // --- 5. Scanning Loop ---
    const scanFrame = () => {
        if (!isScanning || !videoRef.current || !canvasRef.current) return;
        const video = videoRef.current;
        const canvas = canvasRef.current;

        if (video.readyState >= video.HAVE_ENOUGH_DATA) {
            // Draw video frame to canvas for processing
            canvas.width = TARGET_SIZE;
            canvas.height = TARGET_SIZE;
            const ctx = canvas.getContext('2d');

            // Center Crop
            const scale = Math.max(TARGET_SIZE / video.videoWidth, TARGET_SIZE / video.videoHeight);
            const x = (TARGET_SIZE - video.videoWidth * scale) / 2;
            const y = (TARGET_SIZE - video.videoHeight * scale) / 2;
            ctx.drawImage(video, x, y, video.videoWidth * scale, video.videoHeight * scale);

            try {
                const imageData = ctx.getImageData(0, 0, TARGET_SIZE, TARGET_SIZE);
                const matrix = decodeAirQr(imageData, QR_SIZE);

                if (validateMatrix(matrix)) {
                    // SUCCESS
                    drawMatrix(matrix, decodeCanvasRef.current);
                    setQrFound(true);
                    setStatus('Signal Locked. Scan Complete.');
                    stopScan();
                    return;
                }
            } catch (e) {}
        }

        if (isScanning && !video.ended) {
            requestRef.current = requestAnimationFrame(scanFrame);
        } else if (video.ended) {
            stopScan();
            setStatus('Video finished.');
        }
    };

    return (
        <div style={{ color: 'white', padding: '20px', fontFamily: 'sans-serif' }}>
            {/* --- Controls --- */}
            <div style={{ marginBottom: '20px', padding: '15px', border: '1px solid #444', borderRadius: '8px', background: '#222' }}>
                <div style={{marginBottom: '15px', display:'flex', gap:'10px', alignItems:'center'}}>
                    <input
                        type="text"
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Secret Message"
                        style={{ padding: '8px', flexGrow: 1, borderRadius:'4px', border:'none' }}
                    />
                    <input
                        type="file"
                        accept="image/*, video/*"
                        onChange={handleFileUpload}
                        style={{ color: '#ccc' }}
                    />
                </div>

                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    {/* ENCODE BUTTON */}
                    <button onClick={handleEncode} disabled={!imageSrc || isScanning}
                            style={{ backgroundColor: '#007bff', color:'white', padding: '10px 15px', border: 'none', borderRadius:'4px', cursor: 'pointer', opacity: (!imageSrc || isScanning) ? 0.5 : 1 }}>
                        Encode Upload
                    </button>

                    {/* DECODE BUTTON */}
                    <button onClick={handleDecodeUpload} disabled={(!imageSrc && !videoSrc) || isScanning}
                            style={{ backgroundColor: '#6f42c1', color:'white', padding: '10px 15px', border: 'none', borderRadius:'4px', cursor: 'pointer', opacity: ((!imageSrc && !videoSrc) || isScanning) ? 0.5 : 1 }}>
                        Decode Upload
                    </button>

                    {/* CAMERA BUTTON */}
                    <button onClick={startCamera} disabled={isScanning}
                            style={{ backgroundColor: '#28a745', color:'white', padding: '10px 15px', border: 'none', borderRadius:'4px', cursor: 'pointer', opacity: isScanning ? 0.5 : 1 }}>
                        Start Camera Scan
                    </button>

                    {/* STOP BUTTON */}
                    {isScanning && (
                        <button onClick={stopScan} style={{ backgroundColor: '#dc3545', color:'white', padding: '10px 15px', border: 'none', borderRadius:'4px', cursor: 'pointer' }}>
                            Stop Scan
                        </button>
                    )}

                    {/* DOWNLOAD BUTTON */}
                    {outputSrc && outputType === 'image' && !isScanning && (
                        <a href={outputSrc} download="air-qr-result.png" style={{ textDecoration: 'none', marginLeft: 'auto' }}>
                            <button style={{ backgroundColor: '#ffc107', color:'black', padding: '10px 15px', border: 'none', borderRadius:'4px', cursor: 'pointer', fontWeight:'bold' }}>
                                Download Result
                            </button>
                        </a>
                    )}
                </div>
                <p style={{marginTop: '15px', fontWeight: 'bold', color: qrFound ? '#28a745' : '#ffc107'}}>
                    Status: {status}
                </p>
            </div>

            {/* --- Viewport --- */}
            <div style={{ display: 'flex', gap: '20px', justifyContent: 'center', flexWrap: 'wrap', alignItems: 'flex-start' }}>

                {/* 1. Source / Camera Viewer */}
                <div>
                    <h4>Source / Scan</h4>
                    <div style={{ position: 'relative', width: '300px', height: '300px', background: '#000', border: '2px solid #555', borderRadius: '4px', overflow: 'hidden' }}>

                        {/* A. Live Video (Absolute Bottom) */}
                        <video
                            ref={videoRef}
                            playsInline muted autoPlay
                            style={{
                                position: 'absolute', top: 0, left: 0,
                                width: '100%', height: '100%', objectFit: 'cover',
                                transform: videoSrc ? 'none' : 'scaleX(-1)', // Mirror if webcam
                                opacity: isScanning ? 1 : 0, // Hide if not scanning
                                transition: 'opacity 0.2s'
                            }}
                        />

                        {/* B. Static/Processing Canvas (Absolute Top) */}
                        <canvas
                            ref={canvasRef}
                            style={{
                                position: 'absolute', top: 0, left: 0,
                                width: '100%', height: '100%', objectFit: 'contain',
                                opacity: isScanning ? 0 : 1, // Hide if scanning to let video show
                                transition: 'opacity 0.2s',
                                backgroundColor: isScanning ? 'transparent' : 'black'
                            }}
                        />

                        {/* C. Guide Box (Overlay) */}
                        {isScanning && (
                            <div style={{
                                position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
                                width: '180px', height: '180px',
                                border: '3px solid #00ff00', boxShadow: '0 0 15px rgba(0,255,0,0.5)',
                                zIndex: 10, pointerEvents: 'none',
                                display: 'flex', alignItems: 'flex-end', justifyContent: 'center'
                            }}>
                                <span style={{ color: '#00ff00', fontSize: '0.8rem', fontWeight: 'bold', textShadow: '1px 1px 2px black', marginBottom: '5px' }}>
                                    Align Image Here
                                </span>
                            </div>
                        )}
                    </div>
                </div>

                {/* 2. Decoded Result */}
                <div style={{ width: '250px' }}>
                    <h4>Decoded Signal</h4>
                    <div style={{
                        opacity: qrFound ? 1 : 0.3,
                        transition: 'opacity 0.3s',
                        filter: qrFound ? 'none' : 'grayscale(100%)'
                    }}>
                        <canvas
                            ref={decodeCanvasRef}
                            width={33} height={33}
                            style={{
                                width: '100%', imageRendering: 'pixelated',
                                border: qrFound ? '3px solid #28a745' : '2px dashed #555',
                                borderRadius: '4px', background: '#eee'
                            }}
                        />
                    </div>
                    {qrFound ? (
                        <p style={{fontSize:'14px', color:'#28a745', fontWeight:'bold', marginTop:'10px', textAlign:'center'}}>
                            ✓ Valid Signal Locked
                        </p>
                    ) : (
                        <p style={{fontSize:'14px', color:'#aaa', marginTop:'10px', textAlign:'center'}}>
                            Waiting for signal...
                        </p>
                    )}
                </div>

                {/* 3. Encoded Result (Hidden Buffer) */}
                <canvas ref={resultCanvasRef} style={{ display: 'none' }} />
            </div>
        </div>
    );
};

export default AirQrStudio;