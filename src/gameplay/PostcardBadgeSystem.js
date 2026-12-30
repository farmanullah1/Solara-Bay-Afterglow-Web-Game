/**
 * Shareable Postcard Badges & 1985 Framed Postcard compositor helper.
 * Computes unlocked milestone badges from career/system stats and renders
 * crisp exportable PNG postcards on an offscreen HTML5 canvas.
 */
export const POSTCARD_BADGE_DEFS = Object.freeze([
  { id: 'badge.pink-slip', label: 'Pink-Slip Champ', desc: 'Win a rival Pink-Slip Street Duel' },
  { id: 'badge.bay-guardian', label: 'Bay Guardian', desc: 'Complete a Coast Guard helicopter rescue' },
  { id: 'badge.tape-collector', label: 'Tape Collector', desc: 'Collect 3 or more 1985 bay cassette tapes' },
  { id: 'badge.claw-legend', label: 'Claw Legend', desc: 'Grab a rare prize in Claw Catch 85' },
  { id: 'badge.storm-rider', label: 'Storm Rider', desc: 'Hit 100+ km/h during rain hydroplaning' },
  { id: 'badge.diner-regular', label: 'Coral Star Regular', desc: 'Visit the Coral Star Diner or use a vending machine' },
]);

export function evaluatePostcardBadges(stats = {}) {
  const s = stats && typeof stats === 'object' ? stats : {};
  const unlockedIds = [];
  if ((Number(s.pinkSlipWins) || 0) >= 1) unlockedIds.push('badge.pink-slip');
  if ((Number(s.rescuedTotal) || 0) >= 1) unlockedIds.push('badge.bay-guardian');
  if ((Number(s.tapesCollected) || 0) >= 3) unlockedIds.push('badge.tape-collector');
  if ((Number(s.clawGrabs) || 0) >= 1) unlockedIds.push('badge.claw-legend');
  if (s.stormRider) unlockedIds.push('badge.storm-rider');
  if ((Number(s.dinerVisits) || 0) >= 1) unlockedIds.push('badge.diner-regular');

  return {
    unlockedIds,
    badges: POSTCARD_BADGE_DEFS.map((b) => ({ ...b, unlocked: unlockedIds.includes(b.id) })),
    unlockedCount: unlockedIds.length,
    totalCount: POSTCARD_BADGE_DEFS.length,
  };
}

export function composePostcardDataUrl({
  sourceImage = null,
  caption = 'Greetings from Palm Mirage 1985',
  district = 'Ocean Mirage Strip',
  badgeLabel = null,
  width = 800,
  height = 520,
} = {}) {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return { ok: false, dataUrl: null, reason: 'no_canvas_env' };
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext?.('2d');
  if (!ctx) return { ok: false, dataUrl: null, reason: 'no_2d_context' };

  // Cream vintage border
  ctx.fillStyle = '#f8f3e6';
  ctx.fillRect(0, 0, width, height);

  // Inner photo frame
  const pad = 22;
  const imgW = width - pad * 2;
  const imgH = height - 118;
  ctx.fillStyle = '#07111e';
  ctx.fillRect(pad, pad, imgW, imgH);
  if (sourceImage) {
    try {
      ctx.drawImage(sourceImage, pad, pad, imgW, imgH);
    } catch {}
  } else {
    const grad = ctx.createLinearGradient(pad, pad, width - pad, pad + imgH);
    grad.addColorStop(0, '#1e1b4b');
    grad.addColorStop(0.55, '#db2777');
    grad.addColorStop(1, '#f59e0b');
    ctx.fillStyle = grad;
    ctx.fillRect(pad, pad, imgW, imgH);
  }

  // Postmark stamp (top right)
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(width - 96, height - 56, 32, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 9px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('AIR MAIL', width - 96, height - 60);
  ctx.fillText('1985', width - 96, height - 46);

  // Caption & district
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText(String(caption).slice(0, 48), pad + 4, height - 56);
  ctx.fillStyle = '#475569';
  ctx.font = '600 13px monospace';
  const meta = `${String(district).toUpperCase()} · PALM MIRAGE${badgeLabel ? ` · ${String(badgeLabel).toUpperCase()}` : ''}`;
  ctx.fillText(meta.slice(0, 70), pad + 4, height - 30);

  return { ok: true, dataUrl: canvas.toDataURL?.('image/png') || '' };
}
