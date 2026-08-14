import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { 
  Camera, 
  Upload, 
  Video, 
  Sparkles, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw, 
  Play, 
  Square, 
  Mic, 
  Activity,
  ChevronRight,
  Info
} from 'lucide-react';

const API_BASE_URL = 'http://localhost:8000';

const SAMPLE_LRW_WORDS = [
  "ABOUT", "ACTION", "AFTER", "BEFORE", "BUSINESS", "CHANGE", 
  "FAMILY", "INFORMATION", "PEOPLE", "QUESTION", "THINK", "TODAY"
];

export default function App() {
  const [mode, setMode] = useState('webcam'); // 'webcam' | 'upload'
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [videoBlob, setVideoBlob] = useState(null);
  const [videoUrl, setVideoUrl] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [backendStatus, setBackendStatus] = useState('checking');

  const videoRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const timerRef = useRef(null);
  const fileInputRef = useRef(null);

  // Check backend health on mount
  useEffect(() => {
    checkBackendHealth();
  }, []);

  const checkBackendHealth = async () => {
    try {
      setBackendStatus('checking');
      const res = await axios.get(`${API_BASE_URL}/health`);
      if (res.data.status === 'healthy') {
        setBackendStatus('ready');
      } else {
        setBackendStatus('error');
      }
    } catch (err) {
      setBackendStatus('error');
    }
  };

  // Start webcam preview stream
  useEffect(() => {
    if (mode === 'webcam' && !videoUrl) {
      startCamera();
    }
    return () => {
      stopCameraStream();
    };
  }, [mode, videoUrl]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: 640, height: 480, frameRate: 25 },
        audio: false 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Camera access error:", err);
      setError("Unable to access webcam. Please check permissions or upload a video file.");
    }
  };

  const stopCameraStream = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const tracks = videoRef.current.srcObject.getTracks();
      tracks.forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
  };

  // Handle webcam recording
  const startRecording = () => {
    setError(null);
    setResult(null);
    recordedChunksRef.current = [];
    
    if (!videoRef.current || !videoRef.current.srcObject) {
      setError("Webcam stream is not ready.");
      return;
    }

    try {
      const stream = videoRef.current.srcObject;
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'video/webm' });

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        setVideoBlob(blob);
        setVideoUrl(url);
        stopCameraStream();
      };

      mediaRecorder.start(100);
      mediaRecorderRef.current = mediaRecorder;
      setIsRecording(true);
      setRecordingTime(0);

      timerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } catch (err) {
      console.error("MediaRecorder start error:", err);
      setError("Failed to start recording on this browser.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  // Handle File Upload
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      const url = URL.createObjectURL(file);
      setVideoUrl(url);
      setResult(null);
      setError(null);
    }
  };

  // Reset recording or selection
  const resetVideo = () => {
    setVideoBlob(null);
    setVideoUrl(null);
    setSelectedFile(null);
    setResult(null);
    setError(null);
    setRecordingTime(0);
    if (mode === 'webcam') {
      startCamera();
    }
  };

  // Trigger POST /predict
  const handleAnalyze = async () => {
    if (!videoBlob && !selectedFile) {
      setError("Please record a video or upload a file first.");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    const formData = new FormData();
    if (mode === 'webcam' && videoBlob) {
      formData.append('file', videoBlob, `recorded_speech_${Date.now()}.webm`);
    } else if (selectedFile) {
      formData.append('file', selectedFile);
    }

    try {
      const response = await axios.post(`${API_BASE_URL}/predict`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 45000
      });
      setResult(response.data);
    } catch (err) {
      console.error("Prediction API error:", err);
      if (err.response?.data?.detail) {
        setError(`Backend Error: ${err.response.data.detail}`);
      } else {
        setError("Failed to connect to FastAPI Backend. Ensure backend server is running on port 8000.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '32px 20px' }}>
      
      {/* Header */}
      <header style={{ textAlign: 'center', marginBottom: '40px' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <span className="badge badge-indigo">
            <Sparkles size={14} /> LRW Pretrained PyTorch AI
          </span>
          <span className={`badge ${backendStatus === 'ready' ? 'badge-emerald' : 'badge-indigo'}`}>
            <Activity size={14} /> FastAPI: {backendStatus.toUpperCase()}
          </span>
        </div>
        <h1 className="glow-text" style={{ fontSize: '2.75rem', fontWeight: 800, letterSpacing: '-0.025em', marginBottom: '12px' }}>
          LipRead AI — Word Visual Speech Recognition
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '1.1rem', maxWidth: '640px', margin: '0 auto' }}>
          Word-level lip-reading POC powered by a pretrained 3D-ResNet18 + MS-TCN model trained on the 500-word Lip Reading in the Wild dataset.
        </p>
      </header>

      {/* Main Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '28px' }}>
        
        {/* Left Column: Video Input Panel */}
        <div className="glass-panel" style={{ padding: '28px' }}>
          
          {/* Mode Switcher */}
          <div style={{ display: 'flex', gap: '8px', background: 'rgba(0,0,0,0.3)', padding: '4px', borderRadius: '12px', marginBottom: '24px' }}>
            <button 
              className="btn" 
              onClick={() => { setMode('webcam'); resetVideo(); }}
              style={{
                flex: 1,
                background: mode === 'webcam' ? 'var(--primary)' : 'transparent',
                color: mode === 'webcam' ? 'white' : 'var(--text-muted)'
              }}
            >
              <Camera size={18} /> Live Webcam
            </button>
            <button 
              className="btn" 
              onClick={() => { setMode('upload'); resetVideo(); }}
              style={{
                flex: 1,
                background: mode === 'upload' ? 'var(--primary)' : 'transparent',
                color: mode === 'upload' ? 'white' : 'var(--text-muted)'
              }}
            >
              <Upload size={18} /> Upload Video
            </button>
          </div>

          {/* Video Container */}
          <div style={{ 
            position: 'relative', 
            width: '100%', 
            height: '280px', 
            borderRadius: '12px', 
            overflow: 'hidden', 
            background: '#040711',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '1px solid var(--border-color)',
            marginBottom: '20px'
          }}>
            {mode === 'webcam' && !videoUrl && (
              <video 
                ref={videoRef} 
                autoPlay 
                playsInline 
                muted 
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            )}

            {videoUrl && (
              <video 
                src={videoUrl} 
                controls 
                autoPlay 
                loop 
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            )}

            {mode === 'upload' && !videoUrl && (
              <div 
                onClick={() => fileInputRef.current?.click()}
                style={{ textAlign: 'center', padding: '24px', cursor: 'pointer' }}
              >
                <Upload size={48} style={{ color: 'var(--primary)', marginBottom: '12px' }} />
                <p style={{ fontWeight: 600, fontSize: '1rem', marginBottom: '4px' }}>Click to upload video file</p>
                <p style={{ color: 'var(--text-dim)', fontSize: '0.85rem' }}>Supports .MP4, .WEBM, .MOV (Short clip of mouth speaking)</p>
                <input 
                  type="file" 
                  ref={fileInputRef}
                  accept="video/*"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />
              </div>
            )}

            {/* Live Recording Overlay Badge */}
            {isRecording && (
              <div style={{
                position: 'absolute',
                top: '16px',
                left: '16px',
                background: 'rgba(244, 63, 94, 0.9)',
                padding: '6px 14px',
                borderRadius: '9999px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                color: 'white',
                fontWeight: 600,
                fontSize: '0.85rem'
              }}>
                <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'white' }} className="pulse-recording" />
                REC 00:0{recordingTime}s
              </div>
            )}
          </div>

          {/* Video Control Buttons */}
          <div style={{ display: 'flex', gap: '12px' }}>
            {mode === 'webcam' && !videoUrl && (
              !isRecording ? (
                <button className="btn btn-danger" onClick={startRecording} style={{ flex: 1 }}>
                  <Square size={16} fill="white" /> Record Lip Motion
                </button>
              ) : (
                <button className="btn btn-primary" onClick={stopRecording} style={{ flex: 1 }}>
                  <Square size={16} fill="white" /> Stop Recording
                </button>
              )
            )}

            {videoUrl && (
              <button className="btn btn-secondary" onClick={resetVideo}>
                <RefreshCw size={16} /> Reset Video
              </button>
            )}

            <button 
              className="btn btn-primary" 
              onClick={handleAnalyze}
              disabled={loading || (!videoUrl && !selectedFile)}
              style={{ flex: 1 }}
            >
              {loading ? (
                <>
                  <RefreshCw size={18} style={{ animation: 'spin 1s linear infinite' }} /> Analyzing...
                </>
              ) : (
                <>
                  <Sparkles size={18} /> Predict Word
                </>
              )}
            </button>
          </div>

          {/* Sample Words Guide */}
          <div style={{ marginTop: '24px', padding: '16px', borderRadius: '12px', background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '10px' }}>
              <Info size={14} /> Example 500-LRW Words to Speak:
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {SAMPLE_LRW_WORDS.map(w => (
                <span key={w} style={{ background: 'rgba(99, 102, 241, 0.12)', color: '#c7d2fe', padding: '3px 8px', borderRadius: '6px', fontSize: '0.75rem', fontFamily: 'JetBrains Mono' }}>
                  {w}
                </span>
              ))}
            </div>
          </div>

        </div>

        {/* Right Column: Inference Results Panel */}
        <div className="glass-panel" style={{ padding: '28px', display: 'flex', flexDirection: 'column' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Activity size={20} style={{ color: 'var(--accent-cyan)' }} /> Visual Prediction Results
          </h2>

          {error && (
            <div style={{ padding: '16px', borderRadius: '12px', background: 'rgba(244, 63, 94, 0.15)', border: '1px solid rgba(244, 63, 94, 0.3)', color: '#fecdd3', marginBottom: '20px', display: 'flex', gap: '10px' }}>
              <AlertCircle size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <p style={{ fontWeight: 600, fontSize: '0.9rem' }}>Prediction Failed</p>
                <p style={{ fontSize: '0.85rem', opacity: 0.9 }}>{error}</p>
              </div>
            </div>
          )}

          {!result && !loading && !error && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-dim)', textAlign: 'center', padding: '40px 20px' }}>
              <Video size={48} style={{ opacity: 0.3, marginBottom: '16px' }} />
              <p style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Ready for Inference</p>
              <p style={{ fontSize: '0.85rem', maxWidth: '300px' }}>Record a short clip of your mouth speaking a word and click "Predict Word".</p>
            </div>
          )}

          {loading && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '40px 20px' }}>
              <RefreshCw size={40} style={{ color: 'var(--primary)', animation: 'spin 1s linear infinite', marginBottom: '16px' }} />
              <p style={{ fontWeight: 700, fontSize: '1.1rem', marginBottom: '4px' }}>Processing Mouth Sequence...</p>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Extracting 96x96 ROI frames & evaluating PyTorch ResNet18 + MS-TCN logits</p>
            </div>
          )}

          {result && !loading && (
            <div style={{ flex: 1 }}>
              {/* Primary Output Hero Box */}
              <div style={{ 
                background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.2), rgba(6, 182, 212, 0.15))',
                border: '1px solid rgba(99, 102, 241, 0.4)',
                borderRadius: '16px',
                padding: '24px',
                textAlign: 'center',
                marginBottom: '24px',
                boxShadow: 'var(--shadow-glow)'
              }}>
                <span className="badge badge-emerald" style={{ marginBottom: '12px' }}>
                  <CheckCircle2 size={14} /> Highest Probability Match
                </span>
                <div style={{ fontSize: '2.5rem', fontWeight: 800, letterSpacing: '0.05em', color: 'white', textTransform: 'uppercase', margin: '8px 0', fontFamily: 'JetBrains Mono' }}>
                  "{result.predicted_word}"
                </div>
                <div style={{ fontSize: '0.95rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  Model Confidence: <span style={{ color: 'var(--accent-cyan)', fontWeight: 700 }}>{(result.confidence * 100).toFixed(1)}%</span>
                </div>
              </div>

              {/* Top-5 Breakdown List */}
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '12px' }}>
                TOP CANDIDATE PROBABILITIES
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {result.top_k.map((item, idx) => (
                  <div key={item.word} style={{ background: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '12px 16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '0.9rem', fontWeight: 600 }}>
                      <span style={{ fontFamily: 'JetBrains Mono', color: idx === 0 ? 'white' : 'var(--text-muted)' }}>
                        #{idx + 1} {item.word}
                      </span>
                      <span style={{ color: idx === 0 ? 'var(--accent-cyan)' : 'var(--text-dim)' }}>
                        {(item.confidence * 100).toFixed(1)}%
                      </span>
                    </div>
                    {/* Progress Bar */}
                    <div style={{ height: '6px', background: 'rgba(255,255,255,0.08)', borderRadius: '9999px', overflow: 'hidden' }}>
                      <div style={{ 
                        height: '100%', 
                        width: `${Math.max(item.confidence * 100, 2)}%`, 
                        background: idx === 0 ? 'linear-gradient(90deg, var(--primary), var(--accent-cyan))' : 'rgba(255,255,255,0.3)',
                        borderRadius: '9999px',
                        transition: 'width 0.5s ease-out'
                      }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

      </div>

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
