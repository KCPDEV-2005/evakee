import React, { useEffect, useState, useRef } from 'react';
import { useLocation } from 'react-router-dom';

export default function DebugHUD() {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const isDebug = searchParams.get('debug') === '1';

  const [stats, setStats] = useState({
    fps: 60,
    avgMs: 16.6,
    p95Ms: 16.6,
    p99Ms: 16.6,
    maxMs: 16.6,
    over20: 0,
    over33: 0,
    judderCount: 0,
    alternating1633: 0,
    drawCalls: 0,
    triangles: 0,
    textures: 0,
    dpr: 1,
    resolution: '',
    histogram: { u12: 0, b12_20: 0, b20_28: 0, b28_40: 0, o40: 0 },
  });

  const frameTimes = useRef([]);
  const lastTime = useRef(performance.now());
  const over20Count = useRef(0);
  const over33Count = useRef(0);
  const judderCountRef = useRef(0);
  const alternatingCountRef = useRef(0);
  const prevDeltaRef = useRef(16.6);
  const prevPrevDeltaRef = useRef(16.6);

  useEffect(() => {
    if (!isDebug) return;

    let animId;
    let sampleCounter = 0;

    const updateStats = (now) => {
      const delta = now - lastTime.current;
      lastTime.current = now;

      if (delta > 20) over20Count.current++;
      if (delta > 33) over33Count.current++;

      // Judder count: interval > 1.5x previous interval
      if (delta > 1.5 * prevDeltaRef.current && prevDeltaRef.current > 4) {
        judderCountRef.current++;
      }

      // Check alternating 16/33 pattern (e.g. 16->33->16 or 33->16->33)
      if (
        (prevPrevDeltaRef.current < 20 && prevDeltaRef.current > 28 && delta < 20) ||
        (prevPrevDeltaRef.current > 28 && prevDeltaRef.current < 20 && delta > 28)
      ) {
        alternatingCountRef.current++;
      }

      prevPrevDeltaRef.current = prevDeltaRef.current;
      prevDeltaRef.current = delta;

      // 5-second window (~300 frames)
      frameTimes.current.push(delta);
      if (frameTimes.current.length > 300) frameTimes.current.shift();

      sampleCounter++;
      if (sampleCounter % 6 === 0) {
        const sorted = [...frameTimes.current].sort((a, b) => a - b);
        const p95Idx = Math.floor(sorted.length * 0.95);
        const p99Idx = Math.floor(sorted.length * 0.99);
        const p95Ms = sorted[p95Idx] || delta;
        const p99Ms = sorted[p99Idx] || delta;
        const maxMs = sorted[sorted.length - 1] || delta;
        const avgMs = frameTimes.current.reduce((a, b) => a + b, 0) / frameTimes.current.length;
        const fps = Math.round(1000 / Math.max(avgMs, 1));

        // Histogram over 5s window
        const hist = { u12: 0, b12_20: 0, b20_28: 0, b28_40: 0, o40: 0 };
        frameTimes.current.forEach((t) => {
          if (t < 12) hist.u12++;
          else if (t <= 20) hist.b12_20++;
          else if (t <= 28) hist.b20_28++;
          else if (t <= 40) hist.b28_40++;
          else hist.o40++;
        });

        const rInfo = window.__webglRendererInfo;
        const dpr = window.__currentDPR || window.devicePixelRatio || 1;
        const canvas = document.querySelector('canvas');
        const resolution = canvas ? `${canvas.width}x${canvas.height}` : '';

        setStats({
          fps,
          avgMs: parseFloat(avgMs.toFixed(1)),
          p95Ms: parseFloat(p95Ms.toFixed(1)),
          p99Ms: parseFloat(p99Ms.toFixed(1)),
          maxMs: parseFloat(maxMs.toFixed(1)),
          over20: over20Count.current,
          over33: over33Count.current,
          judderCount: judderCountRef.current,
          alternating1633: alternatingCountRef.current,
          drawCalls: rInfo?.render?.calls || 0,
          triangles: rInfo?.render?.triangles || 0,
          textures: rInfo?.memory?.textures || 0,
          dpr: parseFloat(dpr.toFixed(2)),
          resolution,
          histogram: hist,
        });
      }

      animId = requestAnimationFrame(updateStats);
    };

    animId = requestAnimationFrame(updateStats);
    return () => cancelAnimationFrame(animId);
  }, [isDebug]);

  if (!isDebug) return null;

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 16,
        left: 16,
        zIndex: 99999,
        background: 'rgba(10, 10, 10, 0.94)',
        color: '#00ff88',
        fontFamily: 'monospace',
        fontSize: '11px',
        padding: '10px 14px',
        borderRadius: '8px',
        border: '1px solid #00ff8844',
        pointerEvents: 'none',
        lineHeight: 1.6,
        boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
        width: '320px',
      }}
    >
      <div style={{ fontWeight: 700, color: '#fff', borderBottom: '1px solid #333', paddingBottom: 4, marginBottom: 4 }}>
        FRAME PACING HUD (?debug=1)
      </div>
      <div>FPS: <strong style={{ color: stats.fps >= 55 ? '#00ff88' : '#ffaa00' }}>{stats.fps}</strong> (avg {stats.avgMs}ms | p95 {stats.p95Ms}ms | p99 {stats.p99Ms}ms)</div>
      <div>Max frame: <span style={{ color: stats.maxMs > 33 ? '#ff4444' : '#00ff88' }}>{stats.maxMs}ms</span> | Judder (&gt;1.5x): {stats.judderCount}</div>
      <div>Alt 16/33: {stats.alternating1633} | &gt;20ms: {stats.over20} | &gt;33ms: {stats.over33}</div>
      <div style={{ fontSize: '10px', color: '#aaa', marginTop: 2 }}>
        Hist 5s: [&lt;12:{stats.histogram.u12} | 12-20:{stats.histogram.b12_20} | 20-28:{stats.histogram.b20_28} | 28-40:{stats.histogram.b28_40} | &gt;40:{stats.histogram.o40}]
      </div>
      <div style={{ fontSize: '10px', color: '#888', borderTop: '1px solid #222', paddingTop: 2, marginTop: 4 }}>
        Draw Calls: {stats.drawCalls} | Triangles: {stats.triangles.toLocaleString()} | DPR: {stats.dpr}
      </div>
    </div>
  );
}
