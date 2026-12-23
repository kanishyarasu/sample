/**
 * Canvas 2D renderer for Monsoon Periscope.
 * Draws the monsoon sky, distant hills, terraced hillside paddy fields,
 * swaying rice stalks, rain streaks, mist, targets, and the periscope reticle.
 */
export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.raindrops = [];
    this.ripples = [];
    this.initRain(160);
  }

  initRain(count) {
    this.raindrops = Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 12 + Math.random() * 18,
      speed: 0.6 + Math.random() * 0.7,
    }));
  }

  render(state) {
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;
    const { time, level, pointer, targets, sluiceNodes, prisms, sentries, beamPoints, corridorAligned, waterLevel, gravityDir, gravityAngle, gravityFlash, alertFlash, isPlaying } = state;

    ctx.clearRect(0, 0, w, h);

    this.drawSky(ctx, w, h, level.palette);
    this.drawDistantHills(ctx, w, h, level.mistDensity, level.palette);
    this.drawPaddyTerraces(ctx, w, h, time, level.windSpeed, level.palette);
    this.drawEnvironmentProps(ctx, w, h, time, level);
    if (isPlaying) {
      this.drawSluiceGate(ctx, w, h, sluiceNodes);
      this.drawSafeCorridorBeam(ctx, w, h, beamPoints, corridorAligned, alertFlash);
      this.drawPrisms(ctx, w, h, prisms, time, gravityAngle);
      this.drawSentries(ctx, w, h, sentries, time);
      this.drawRunoffWater(ctx, w, h, time, waterLevel, gravityAngle);
    }
    this.drawTargets(ctx, w, h, targets, time);
    this.drawRain(ctx, w, h, time, level.rainIntensity, level.windSpeed);
    this.drawMist(ctx, w, h, time, level.mistDensity);

    if (isPlaying) {
      this.drawPeriscopeOverlay(ctx, w, h, pointer);
      if (gravityFlash > 0) {
        this.drawGravityShiftBanner(ctx, w, h, gravityFlash, gravityDir);
      }
    } else {
      this.drawAmbientVignette(ctx, w, h);
    }
  }

  drawSky(ctx, w, h, palette) {
    const grad = ctx.createLinearGradient(0, 0, 0, h * 0.52);
    grad.addColorStop(0, palette?.skyTop || "#102229");
    grad.addColorStop(0.55, palette?.skyMid || "#1f3e46");
    grad.addColorStop(1, palette?.skyBot || "#3b5f63");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  drawDistantHills(ctx, w, h, mistDensity, palette) {
    const hillColor = palette?.hill || "#1d383c";
    const layers = [
      { y: 0.34, amp: 0.045, freq: 2.2, color: hillColor, phase: 0.4 },
      { y: 0.41, amp: 0.038, freq: 3.1, color: hillColor, phase: 1.7 },
    ];

    layers.forEach((layer) => {
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 16) {
        const nx = x / w;
        const y =
          h * layer.y +
          Math.sin(nx * Math.PI * layer.freq + layer.phase) * h * layer.amp +
          Math.cos(nx * Math.PI * (layer.freq * 1.7)) * h * (layer.amp * 0.4);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = layer.color;
      ctx.fill();
    });

    // Soft mist band between hills and paddies
    const mistGrad = ctx.createLinearGradient(0, h * 0.32, 0, h * 0.52);
    mistGrad.addColorStop(0, `rgba(175, 208, 202, ${0.06 + mistDensity * 0.14})`);
    mistGrad.addColorStop(1, "rgba(175, 208, 202, 0)");
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, h * 0.32, w, h * 0.2);
  }

  drawPaddyTerraces(ctx, w, h, time, windSpeed, palette) {
    const waterBase = palette?.water || "#274a49";
    const stalkBase = palette?.stalk || "#4e8763";
    const terraces = [
      { y: 0.47, water: waterBase, bund: "#1c3631", stalkColor: stalkBase, rows: 14 },
      { y: 0.57, water: waterBase, bund: "#19312c", stalkColor: stalkBase, rows: 18 },
      { y: 0.69, water: waterBase, bund: "#152b26", stalkColor: stalkBase, rows: 22 },
      { y: 0.83, water: waterBase, bund: "#112420", stalkColor: stalkBase, rows: 26 },
    ];

    terraces.forEach((t, idx) => {
      const topY = h * t.y;
      const nextY = idx < terraces.length - 1 ? h * terraces[idx + 1].y : h;

      // Watered paddy surface
      ctx.beginPath();
      ctx.moveTo(0, topY);
      for (let x = 0; x <= w; x += 24) {
        const curve = Math.sin((x / w) * Math.PI * 2 + idx * 1.1) * 7;
        ctx.lineTo(x, topY + curve);
      }
      ctx.lineTo(w, nextY + 20);
      ctx.lineTo(0, nextY + 20);
      ctx.closePath();
      ctx.fillStyle = t.water;
      ctx.fill();

      // Subtle sky reflection sheen on water
      const sheen = ctx.createLinearGradient(0, topY, 0, nextY);
      sheen.addColorStop(0, "rgba(155, 205, 198, 0.10)");
      sheen.addColorStop(1, "rgba(15, 35, 36, 0.12)");
      ctx.fillStyle = sheen;
      ctx.fill();

      // Earthen bund rim
      ctx.beginPath();
      for (let x = 0; x <= w; x += 24) {
        const curve = Math.sin((x / w) * Math.PI * 2 + idx * 1.1) * 7;
        if (x === 0) ctx.moveTo(x, topY + curve);
        else ctx.lineTo(x, topY + curve);
      }
      ctx.strokeStyle = t.bund;
      ctx.lineWidth = 4 + idx * 1.2;
      ctx.stroke();

      // Swaying rice stalks
      ctx.strokeStyle = t.stalkColor;
      ctx.lineWidth = 1.4;
      const step = w / t.rows;
      for (let i = 0; i < t.rows; i++) {
        const bx = i * step + step * 0.5;
        const by = topY + 12 + ((i * 19) % Math.max(12, (nextY - topY) * 0.55));
        const sway = Math.sin(time * (1.8 + windSpeed) + i * 0.7 + idx) * (4 + windSpeed * 3);
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx + sway * 0.5, by - 9, bx + sway, by - 16 - idx * 2);
        ctx.stroke();
      }
    });
  }

  drawEnvironmentProps(ctx, w, h, time, level) {
    const seed = level.id || 1;
    // Water channels between terraces
    ctx.save();
    ctx.strokeStyle = "rgba(145, 206, 204, 0.22)";
    ctx.lineWidth = 3;
    for (let c = 0; c < 2; c++) {
      const cx = w * (0.18 + ((seed * 0.17 + c * 0.35) % 0.65));
      ctx.beginPath();
      ctx.moveTo(cx, h * 0.48);
      ctx.quadraticCurveTo(cx + Math.sin(time + c) * 8, h * 0.68, cx + 18, h * 0.92);
      ctx.stroke();
    }

    // Rocks & water plants
    const propCount = 4 + (seed % 4);
    for (let i = 0; i < propCount; i++) {
      const px = w * (0.12 + ((seed * 29 + i * 47) % 76) / 100);
      const py = h * (0.52 + ((seed * 13 + i * 19) % 38) / 100);
      if (i % 2 === 0) {
        // Mossy rock
        ctx.fillStyle = "#263836";
        ctx.beginPath();
        ctx.ellipse(px, py, 10 + (i % 3) * 3, 6 + (i % 2) * 2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Floating lily/water plant
        ctx.fillStyle = "rgba(92, 158, 114, 0.65)";
        ctx.beginPath();
        ctx.arc(px + Math.sin(time * 1.5 + i) * 2, py, 6, 0.2, Math.PI * 1.85);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawTargets(ctx, w, h, targets, time) {
    targets.forEach((target) => {
      if (target.found) return;
      const x = target.x * w;
      const y = target.y * h;
      const pulse = 1 + Math.sin(time * 3.5 + target.phase) * 0.12;
      const r = target.radius * pulse;

      // Warm lantern glow
      const glow = ctx.createRadialGradient(x, y, 2, x, y, r * 1.7);
      glow.addColorStop(0, "rgba(244, 199, 114, 0.85)");
      glow.addColorStop(0.5, "rgba(232, 184, 109, 0.28)");
      glow.addColorStop(1, "rgba(232, 184, 109, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.7, 0, Math.PI * 2);
      ctx.fill();

      // Bamboo float marker
      ctx.fillStyle = "#f7d488";
      ctx.beginPath();
      ctx.arc(x, y, Math.max(5, target.radius * 0.35), 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(255, 240, 200, 0.7)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.75, 0, Math.PI * 2);
      ctx.stroke();
    });
  }

  drawRain(ctx, w, h, time, intensity, windSpeed) {
    const activeCount = Math.floor(this.raindrops.length * intensity);
    const windOffset = 0.14 * windSpeed;

    ctx.strokeStyle = `rgba(195, 226, 228, ${0.18 + intensity * 0.22})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();

    for (let i = 0; i < activeCount; i++) {
      const drop = this.raindrops[i];
      const x = ((drop.x + time * windOffset * drop.speed) % 1) * w;
      const y = ((drop.y + time * drop.speed * 1.45) % 1) * h;
      ctx.moveTo(x, y);
      ctx.lineTo(x + drop.len * windOffset * 1.8, y + drop.len);
    }
    ctx.stroke();
  }

  drawMist(ctx, w, h, time, mistDensity) {
    const drift = Math.sin(time * 0.25) * 30;
    const grad = ctx.createLinearGradient(0, h * 0.4, 0, h);
    grad.addColorStop(0, `rgba(180, 212, 206, ${mistDensity * 0.12})`);
    grad.addColorStop(1, `rgba(12, 28, 32, ${mistDensity * 0.25})`);
    ctx.fillStyle = grad;
    ctx.fillRect(drift * 0.1, h * 0.4, w, h * 0.6);
  }

  drawPeriscopeOverlay(ctx, w, h, pointer) {
    const px = pointer.x * w;
    const py = pointer.y * h;
    const lensRadius = Math.min(w, h) * 0.26;

    // Darkened outer mask outside the periscope lens
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.arc(px, py, lensRadius, 0, Math.PI * 2, true);
    ctx.fillStyle = "rgba(6, 14, 17, 0.72)";
    ctx.fill();
    ctx.restore();

    // Brass/slate periscope ring
    ctx.strokeStyle = "rgba(232, 184, 109, 0.65)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, lensRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Crosshair lines
    ctx.strokeStyle = "rgba(168, 213, 194, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px - lensRadius, py);
    ctx.lineTo(px - 14, py);
    ctx.moveTo(px + 14, py);
    ctx.lineTo(px + lensRadius, py);
    ctx.moveTo(px, py - lensRadius);
    ctx.lineTo(px, py - 14);
    ctx.moveTo(px, py + 14);
    ctx.lineTo(px, py + lensRadius);
    ctx.stroke();

    // Center reticle dot
    ctx.strokeStyle = "rgba(232, 184, 109, 0.85)";
    ctx.beginPath();
    ctx.arc(px, py, 10, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawAmbientVignette(ctx, w, h) {
    const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.75);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(5, 12, 15, 0.55)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  drawSluiceGate(ctx, w, h, sluiceNodes = [{ x: 0.08, y: 0.52 }]) {
    sluiceNodes.forEach((node) => {
      const sx = w * node.x;
      const sy = h * node.y;
      ctx.fillStyle = "#162d2b";
      ctx.strokeStyle = "rgba(232, 184, 109, 0.75)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(sx - 14, sy - 18, 28, 36, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#e8b86d";
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  drawSafeCorridorBeam(ctx, w, h, beamPoints, corridorAligned, alertFlash) {
    if (!beamPoints || beamPoints.length < 2) return;
    ctx.save();
    ctx.beginPath();
    beamPoints.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x * w, pt.y * h);
      else ctx.lineTo(pt.x * w, pt.y * h);
    });
    if (alertFlash > 0) {
      ctx.strokeStyle = "rgba(235, 95, 85, 0.85)";
      ctx.lineWidth = 5;
    } else if (corridorAligned) {
      ctx.strokeStyle = "rgba(107, 232, 168, 0.9)";
      ctx.lineWidth = 6;
      ctx.shadowColor = "rgba(107, 232, 168, 0.65)";
      ctx.shadowBlur = 12;
    } else {
      ctx.strokeStyle = "rgba(107, 196, 156, 0.45)";
      ctx.lineWidth = 3.5;
      ctx.setLineDash([8, 6]);
    }
    ctx.stroke();
    ctx.restore();
  }

  drawPrisms(ctx, w, h, prisms, time, gravityAngle = 0) {
    if (!prisms) return;
    prisms.forEach((prism) => {
      const px = prism.x * w;
      const py = prism.y * h;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(prism.angle + gravityAngle);

      // Prism stalk base
      ctx.fillStyle = prism.selected ? "rgba(232, 184, 109, 0.25)" : "rgba(107, 196, 156, 0.14)";
      ctx.beginPath();
      ctx.arc(0, 0, 20 + Math.sin(time * 3) * 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Rotating crystal mirror with subtle prism lighting
      ctx.shadowColor = prism.selected ? "rgba(242, 200, 130, 0.65)" : "rgba(107, 196, 156, 0.4)";
      ctx.shadowBlur = prism.selected ? 14 : 8;
      ctx.fillStyle = "#a8e6cf";
      ctx.strokeStyle = prism.selected ? "#f2c882" : "#6bc49c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(11, 8);
      ctx.lineTo(-11, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
  }

  drawSentries(ctx, w, h, sentries, time) {
    if (!sentries) return;
    const minDim = Math.min(w, h);
    sentries.forEach((sentry) => {
      const sx = sentry.x * w;
      const sy = sentry.y * h;
      const r = sentry.radius * minDim;
      const warnR = sentry.warningRadius * minDim;

      // Warning ring when sentry approaches player
      if (sentry.warning) {
        ctx.strokeStyle = `rgba(235, 95, 85, ${0.45 + Math.sin(time * 10) * 0.3})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(sx, sy, warnR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = "#ff8a80";
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("!", sx, sy - 16);
      }

      // Patrol collision zone
      const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
      grad.addColorStop(0, "rgba(235, 95, 85, 0.55)");
      grad.addColorStop(1, "rgba(235, 95, 85, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();

      // Sentry lantern
      ctx.fillStyle = "#eb5f55";
      ctx.beginPath();
      ctx.arc(sx, sy, 6 + Math.sin(time * 5) * 1, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  drawRunoffWater(ctx, w, h, time, waterLevel, gravityAngle = 0) {
    if (!waterLevel || waterLevel <= 0) return;
    const surfaceY = h * (1 - waterLevel * 0.52);

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(gravityAngle);
    ctx.translate(-w / 2, -h / 2);
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 20) {
      const wave = Math.sin(x * 0.025 + time * 2.6) * 5 + Math.cos(x * 0.012 - time * 1.8) * 3;
      ctx.lineTo(x, surfaceY + wave);
    }
    ctx.lineTo(w, h);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, surfaceY, 0, h);
    grad.addColorStop(0, waterLevel >= 0.72 ? "rgba(215, 110, 95, 0.36)" : "rgba(56, 138, 142, 0.38)");
    grad.addColorStop(1, "rgba(12, 42, 48, 0.65)");
    ctx.fillStyle = grad;
    ctx.fill();

    // Water crest highlight
    ctx.beginPath();
    for (let x = 0; x <= w; x += 20) {
      const wave = Math.sin(x * 0.025 + time * 2.6) * 5 + Math.cos(x * 0.012 - time * 1.8) * 3;
      if (x === 0) ctx.moveTo(x, surfaceY + wave);
      else ctx.lineTo(x, surfaceY + wave);
    }
    ctx.strokeStyle = waterLevel >= 0.72 ? "rgba(255, 138, 128, 0.8)" : "rgba(168, 226, 224, 0.65)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  drawGravityShiftBanner(ctx, w, h, gravityFlash, gravityDir) {
    const labels = ["DOWN", "LEFT", "UP", "RIGHT"];
    const alpha = Math.min(1, gravityFlash);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "rgba(13, 30, 36, 0.85)";
    ctx.strokeStyle = "#e8b86d";
    ctx.lineWidth = 2;
    const bw = 240;
    const bh = 44;
    ctx.beginPath();
    ctx.roundRect(w / 2 - bw / 2, h * 0.16, bw, bh, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#e8b86d";
    ctx.font = "bold 14px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`GRAVITY SHIFT 90° → ${labels[gravityDir]}`, w / 2, h * 0.16 + bh / 2);
    ctx.restore();
  }
}
