const pad = n => String(n).padStart(2, '0');

// Composite over a freshly painted 640 × 360 frame. All timing follows tape playback.
export function drawSignal(c, t, reduced, tape, lang, paused=false) {
  const zh = lang === 'zh';
  const now = (tape.start + t) % 86400;
  const clock = `${pad(Math.floor(now / 3600))}:${pad(Math.floor(now / 60) % 60)}:${pad(Math.floor(now) % 60)}`;
  const phase = now - (18 * 3600 - 1);
  // One soft loss of picture during 17:59:59, not a repeating glitch.
  const loss = phase > 0 && phase < 0.84 ? Math.sin(Math.PI * phase / 0.84) ** 2 : 0;

  c.save();
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
  c.filter = 'none';
  c.shadowColor = 'transparent';
  c.fillStyle = `rgba(9,23,30,${loss * (reduced ? 0.12 : 0.78)})`;
  c.fillRect(0, 0, 640, 360);
  c.fillStyle = 'rgba(3,9,12,0.085)';
  for (let y = 1; y < 360; y += 3) c.fillRect(0, y, 640, 1);

  // The head-switch seam normally stays in overscan. It lifts as sync slips.
  const seam = reduced ? 352 : 352 + 1.5 * Math.sin(t * 1.6) - 46 * loss;
  c.fillStyle = 'rgba(3,9,12,0.21)';
  c.fillRect(0, seam, 640, 4);
  c.fillStyle = `rgba(166,194,188,${0.14 + 0.14 * loss})`;
  c.fillRect(0, seam, 391, 1);
  c.fillRect(402, seam + 1, 238, 1);
  c.fillRect(82, seam + 4, 137, 1);

  // Keep the deck readout locked even when the camera feed drops out.
  const shade = c.createLinearGradient(0, 0, 0, 360);
  shade.addColorStop(0, 'rgba(6,11,16,0.72)');
  shade.addColorStop(0.21, 'rgba(6,11,16,0)');
  shade.addColorStop(0.79, 'rgba(6,11,16,0)');
  shade.addColorStop(1, 'rgba(6,11,16,0.72)');
  c.fillStyle = shade;
  c.fillRect(0, 0, 640, 360);

  c.textBaseline = 'middle';
  c.textAlign = 'left';
  c.lineJoin = 'round';
  c.lineWidth = 3;
  c.strokeStyle = 'rgba(3,9,12,0.85)';
  c.fillStyle = '#e3efe7';
  function label(text, x, y, width, size = 16) {
    c.font = `bold ${size}px Menlo, Consolas, 'Courier New', 'PingFang SC', monospace`;
    c.strokeText(text, x, y, width);
    c.fillText(text, x, y, width);
  }
  label(`${tape.code}  ${tape.title[zh ? 1 : 0]}`, 32, 32, 436, 18);
  c.textAlign = 'right';
  label(clock, 608, 32, 124, 21);
  label(t>=10 ? (zh?'带尾':'END') : paused ? (zh?'定格':'HOLD') : (zh?'回放':'PLAY'), 608, 328, 48);
  c.textAlign = 'left';
  label(`${zh ? '录像带' : 'TAPE'} ${tape.number}`, 66, 328, 120);

  // Pixel-stepped transport glyphs leave the centre clear for dialogue.
  c.fillStyle = '#a6c2bc';
  const playX = zh ? 554 : 548;
  if(paused){for(const dx of [0,7]) c.fillRect(playX+dx,322,4,12);}
  else for (let i = 0; i < 6; i++) c.fillRect(playX + 2 * i, 322 + i, 2, 12 - 2 * i);
  c.fillRect(32, 321, 26, 14);
  c.fillStyle = '#09171e';
  c.fillRect(35, 324, 20, 6);
  c.fillRect(39, 333, 12, 2);
  c.fillStyle = '#e3efe7';
  c.fillRect(37, 325, 4, 4);
  c.fillRect(49, 325, 4, 4);
  c.restore();
}
