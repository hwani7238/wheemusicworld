"use client";

import React, { useState } from "react";

interface VideoControllerProps {
  isPlaying: boolean;
  onTogglePlay: () => void;
  volume: number;
  onChangeVolume: (val: number) => void;
  currentUrl: string;
  onLoadUrl: (url: string) => void;
}

const PRESET_VIDEOS = [
  {
    name: "Cyber Synthwave (Sound)",
    url: "/videos/movie.mp4",
  },
  {
    name: "Techno Stage",
    url: "/videos/flower.mp4",
  },
  {
    name: "Oasis Chill (Sound)",
    url: "/videos/movie.mp4",
  },
];

export default function VideoController({
  isPlaying,
  onTogglePlay,
  volume,
  onChangeVolume,
  currentUrl,
  onLoadUrl,
}: VideoControllerProps) {
  const [inputUrl, setInputUrl] = useState(currentUrl);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputUrl.trim()) {
      onLoadUrl(inputUrl.trim());
    }
  };

  return (
    <div
      className="glass"
      style={{
        position: "absolute",
        bottom: "24px",
        left: "50%",
        transform: "translateX(-50%)",
        width: "90%",
        maxWidth: "600px",
        padding: "20px",
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        zIndex: 10,
        color: "var(--foreground)",
      }}
    >
      {/* 1. 상단 컨트롤 및 볼륨 영역 */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px" }}>
        {/* 재생 / 일시정지 버튼 */}
        <button
          onClick={onTogglePlay}
          className="glow-btn-cyan"
          style={{
            padding: "10px 24px",
            border: "1px solid var(--neon-cyan)",
            borderRadius: "30px",
            background: isPlaying ? "transparent" : "var(--neon-cyan)",
            color: isPlaying ? "var(--neon-cyan)" : "#06030c",
            fontWeight: "bold",
            cursor: "pointer",
            fontSize: "14px",
            letterSpacing: "1px",
            transition: "all 0.3s ease",
            outline: "none",
          }}
        >
          {isPlaying ? "PAUSE STAGE" : "START PARTY"}
        </button>

        {/* 볼륨 제어 */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexGrow: 1, maxWidth: "200px" }}>
          <span style={{ fontSize: "12px", opacity: 0.8, color: "var(--neon-purple)" }}>VOL</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={volume}
            onChange={(e) => onChangeVolume(parseFloat(e.target.value))}
            style={{
              flexGrow: 1,
              height: "4px",
              borderRadius: "2px",
              background: "rgba(255, 255, 255, 0.2)",
              accentColor: "var(--neon-purple)",
              outline: "none",
              cursor: "pointer",
            }}
          />
          <span style={{ fontSize: "12px", minWidth: "28px", textAlign: "right" }}>
            {Math.round(volume * 100)}%
          </span>
        </div>
      </div>

      {/* 2. 비디오 URL 직접 입력 폼 */}
      <form onSubmit={handleSubmit} style={{ display: "flex", gap: "8px" }}>
        <input
          type="text"
          value={inputUrl}
          onChange={(e) => setInputUrl(e.target.value)}
          placeholder="MP4 비디오 스트림 URL 입력..."
          style={{
            flexGrow: 1,
            padding: "10px 16px",
            borderRadius: "8px",
            border: "1px solid var(--glass-border)",
            background: "rgba(0, 0, 0, 0.3)",
            color: "#fff",
            fontSize: "13px",
            outline: "none",
            transition: "border-color 0.3s",
          }}
          onFocus={(e) => (e.target.style.borderColor = "var(--neon-pink)")}
          onBlur={(e) => (e.target.style.borderColor = "var(--glass-border)")}
        />
        <button
          type="submit"
          style={{
            padding: "10px 18px",
            borderRadius: "8px",
            border: "none",
            background: "var(--neon-pink)",
            color: "#fff",
            fontWeight: "bold",
            fontSize: "13px",
            cursor: "pointer",
            boxShadow: "0 0 10px rgba(255, 0, 122, 0.3)",
            transition: "all 0.3s ease",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.boxShadow = "0 0 18px rgba(255, 0, 122, 0.6)")}
          onMouseLeave={(e) => (e.currentTarget.style.boxShadow = "0 0 10px rgba(255, 0, 122, 0.3)")}
        >
          LOAD
        </button>
      </form>

      {/* 3. 프리셋 비디오 칩 목록 */}
      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
        <div style={{ fontSize: "11px", opacity: 0.6, letterSpacing: "0.5px" }}>STAGE PRESETS</div>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          {PRESET_VIDEOS.map((video) => (
            <button
              key={video.name}
              onClick={() => {
                setInputUrl(video.url);
                onLoadUrl(video.url);
              }}
              style={{
                padding: "6px 12px",
                borderRadius: "20px",
                border: "1px solid",
                borderColor: currentUrl === video.url ? "var(--neon-cyan)" : "var(--glass-border)",
                background: currentUrl === video.url ? "rgba(0, 240, 255, 0.1)" : "rgba(255, 255, 255, 0.03)",
                color: currentUrl === video.url ? "var(--neon-cyan)" : "var(--foreground)",
                fontSize: "12px",
                cursor: "pointer",
                transition: "all 0.2s ease",
              }}
            >
              {video.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
