// Segment against the pickup volume. A dash can cross a carrot between two frames.
export function collect(c, g, x, y, z) {
  if (c.taken || c.floor !== g.floor) return false;
  const dx = g.px-x, dz = g.pz-z;
  const t = Math.max(0, Math.min(1, ((c.x-x)*dx+(c.z-z)*dz)/(dx*dx+dz*dz || 1)));
  const h = c.y - (y + t*(g.py-y));
  if (h < -0.55 || h > 1.42 || Math.hypot(c.x-x-t*dx,c.z-z-t*dz) > 0.81) return false;
  c.taken = true;
  g.carrots++;
  return true;
}

export function loadJourney(store, key) {
  const defaults = {maxFloor:0, clears:0, bestTime:0, bestRank:"", name:"", floors:[], harvest:0};
  try {
    const current = JSON.parse(store.get(key) ?? "null");
    if (current) return {...defaults, ...current};
    const old = JSON.parse(store.get("sugarCastleProgress"));
    if (old) {
      defaults.maxFloor = Math.max(0,Math.min(9,old.maxFloor|0));
      defaults.name = String(old.name || "");
      defaults.legacy = {time:Number(old.bestTime)||0, clears:old.clears|0};
    }
  } catch {}
  return defaults;
}

export function surface(g, floor, info, dt) {
  const time = g.floorTime;
  let kind = "plain";
  for (const p of floor.platforms) {
    if (p.kind === "key") {
      const y = p.baseY + 0.15*Math.sin(3*time+p.phase);
      if (g.grounded && p.id === g.lastPlatformId) g.py += y-p.y;
      p.y = y;
    }
    if (g.grounded && p.id === g.lastPlatformId) {
      kind = p.kind;
      if (kind === "press" && pulse(time,p.phase) > .8) g.pz += dt*1.65;
      if (kind === "flow") g.px += dt*.95;
    }
  }
  if (g.moved && !g.grounded && info.wind) g.px += dt*info.wind*Math.sin(time*1.5);
  return kind;
}
export const pulse = (time, phase) => (1+Math.sin(time*2+phase))*.5;
