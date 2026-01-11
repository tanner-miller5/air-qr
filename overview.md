Project Summary: Air-QR
Air-QR is a web-based application designed to bridge the gap between digital data storage and visual aesthetics through steganography. By leveraging advanced image processing techniques, the project aims to seamlessly embed QR codes into standard media formats, effectively making the data "invisible" to human observers while remaining machine-readable through a specialized decoding process.

Core Objectives
Steganographic Encoding: To encode standard QR codes into images or video files without significantly altering the visual integrity of the original media.

Data Retrieval: To provide a reliable decoding mechanism that extracts the hidden QR data from the processed media and reconstructs the original code for scanning.

Platform Accessibility: To deliver this utility via a web application, ensuring accessibility across different devices without the need for native software installation.

How It Works
The core innovation of Air-QR lies in its manipulation of the QR code structure:

Interweaving Technique: Rather than overlaying a blocky QR code on top of an image, Air-QR deconstructs the QR code's individual rows and columns.

Distribution: These deconstructed elements are "spread out" and interweaved directly into the pixels of the target image or the individual frames of a video.

Invisibility: This dispersion ensures that the QR code patterns blend into the noise or texture of the host media, rendering it hidden to the naked eye.

Supported Media
Static Images: Encoding data into single photo files.

Video: Encoding data across the frames of a video file, potentially allowing for dynamic or larger data payload management.

Implementation Plan: The Interweaving Algorithm
This algorithm focuses on the spatial distribution of QR code modules (pixels) across a larger host image grid (the container), ensuring the code is machine-readable after reconstruction but visually imperceptible to the naked eye.

Phase 1: Pre-Processing & Matrix Extraction

Before the interweaving process begins, the QR code and the host media must be normalized to compatible data structures.

QR Binary Matrix Generation: Generate the raw QR code as a standard binary matrix (0s and 1s) rather than an image file.

Input: Text/URL string.

Output: N×N Boolean Matrix (e.g., 21×21 for Version 1).

Host Image Flattening: Read the host image (or video frame) into a pixel array. If the image is color (RGB), split it into channels. The Blue channel is often preferred for steganography.

Phase 2: Spatial Mapping (The "Spread")

We map the dense N×N QR matrix to the sparse W×H Host matrix.

Calculate Distribution Stride:

Stride
X
​
=floor(Host_Width/QR_Width)

Stride
Y
​
=floor(Host_Height/QR_Height)

Coordinate Mapping Function:

Target Row (T
r
​
): (r×Stride_Y)+Offset
Y
​


Target Column (T
c
​
): (c×Stride_X)+Offset
X
​


Constraint: Offsets must be less than the Stride values.

Phase 3: Pixel Embedding (The "Weave")

The QR data is "woven" into the host pixels using Least Significant Bit (LSB) substitution.

LSB Substitution: Replace the last bit of the host pixel with the QR module bit.

Luminance Adjustment (Optional): Use delta modulation for video compression resilience.

Phase 4: Decoding & Reconstruction

To retrieve the QR code, the system reverses the mapping logic using the known Stride and Offset values, extracts the bits, and passes the matrix through Reed-Solomon error correction.

Project Roadmap
This roadmap outlines the development stages for the Air-QR web application, moving from core logic to advanced real-time features.

Milestone 1: Core Logic Implementation

Goal: Develop the standalone JavaScript libraries for encoding and decoding.

QR Logic: Implement a helper to convert text strings into raw binary matrices (bypassing image generation).

Steganography Engine:

Develop encode(hostPixelArray, qrMatrix, offset) function.

Develop decode(stegoPixelArray, offset) function.

Unit Testing: Validate data integrity by encoding random strings into noise patterns and attempting retrieval.

Milestone 2: Basic Web Interface (MVP)

Goal: Create a user-friendly React interface for static file processing.

UI Components:

File Uploader (Drag & Drop for .png, .jpg, .mp4).

Input fields for "Secret Message" (to encode) and "Security Offset Key".

Split-screen view: Original vs. Processed media.

Canvas Integration: Use HTML5 Canvas to manipulate pixel data client-side (ensuring privacy by not sending images to a server).

Download: Functionality to export the processed image/video.

Milestone 3: Live Recording & Real-Time Decoding

Goal: Implement the "Live Scan" feature to decode Air-QR codes from a camera stream.

Camera Integration:

Utilize the navigator.mediaDevices.getUserMedia API to access the user's webcam or mobile camera.

Render the live stream into a hidden <video> element.

Frame Sampling Pipeline:

Capture: Extract frames from the video stream at a rate of 5–10 frames per second to a canvas buffer.

Processing: Run the decode() function on the buffered frame in real-time.

Optimization: Use Web Workers to run the decoding algorithm off the main thread to prevent UI lag during scanning.

UX Indicators:

Overlay a visual "Scanning..." grid on the camera feed.

Trigger a success notification/modal immediately when a valid QR matrix is detected and decoded.

Milestone 4: Optimization & Release

Video Performance: Optimize the embedding algorithm for video files to handle compression artifacts (e.g., MP4/H.264).

Mobile Responsiveness: Ensure the camera scanning interface works seamlessly on mobile browsers.

Security: Implement basic validation to ensure the "Offset Key" is within valid bounds for the uploaded media size.