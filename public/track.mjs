// Local equirectangular projection. Rotate the drawing to leave two open corners.
export function project(coords, degrees = -37) {
  const [lon, lat] = coords[0];
  const angle = degrees * Math.PI / 180;
  const c = Math.cos(angle), s = Math.sin(angle);
  const points = coords.slice(0, -1).map(([x,y]) => {
    const east = (x-lon) * Math.cos(lat * Math.PI / 180);
    const south = lat-y;
    return [east*c - south*s, east*s + south*c];
  });
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  const left = Math.min(...xs), top = Math.min(...ys);
  const scale = 1100 / (Math.max(...xs)-left);
  return points.map(([x,y]) => [(x-left)*scale+50, (y-top)*scale+72]);
}

// Close with a continuous tangent, even at the unevenly sampled start straight.
export function circuit(points) {
  const at = i => points[(i+points.length)%points.length];
  const point = p => p.map(n => n.toFixed(2)).join(' ');
  const tangent = i => at(i+1).map((v,j) => v-at(i-1)[j]);
  const control = (i, distance) => {
    const t = tangent(i);
    return point(at(i).map((v,j) => v+t[j]*distance/(3*Math.hypot(...t))));
  };
  return 'M'+point(at(0)) + points.map(([x,y],i) => {
    const next=at(i+1);
    const distance = Math.hypot(next[0]-x, next[1]-y);
    return 'C'+control(i,distance)+' '+control(i+1,-distance)+' '+point(next);
  }).join('')+'Z';
}

export function advance(lap, dt, rate, seconds) {
  return (lap + dt * rate / seconds) % 1;
}
