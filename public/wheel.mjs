// A small two-ink illustration. All of the rays, cabins and trees use local coordinates.
export function wheel() {
  const repeat = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join('');
  const ray = (i,r) => [Math.sin(i*Math.PI/16)*r, -Math.cos(i*Math.PI/16)*r].join(' ');
  const trees = (start,n,base,height) => repeat(n,i=>{
    const h=height*(.52+.48*Math.sin(i*31.24+start)**2);
    return '<path transform="translate('+(start+i*4)+' '+base+') scale('+h/30+')" d="M0 0h-8l5-6h-4l5-7h-3l4-7h-2l4-10 3 10H3l4 7H4l5 7H6l5 6z"/>';
  });
  return `<svg viewBox="0 0 400 160" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <pattern id="screen" patternUnits="userSpaceOnUse" width="3" height="3"><circle cx="1.5" cy="1.5" r="0.84"/></pattern>
    </defs>
    <circle cx="200" cy="85" r="53" fill="var(--accent)"/>
    <path fill="var(--paper)" d="M130 78h65l9 2h-74zm70 15h69v3h-72l-22-1zm-70 12h140v3H130zm0 9h140v4H130z"/>
    <path d="M19 134l39-4 40-13 18 1 16-4 12 1 27-12 23 7 7-2 39 14 27-7 37 15 31 4z" fill="var(--paper)"/>
    <path d="M19 134l39-4 40-13 18 1 16-4 12 1 27-12 23 7 7-2 39 14 27-7 37 15 31 4z" fill="url(#screen)"/>
    <path d="M151 96h48l-14-2h-19zm94-34h57l10 2h-85zm34 8h50l14 2h-52zm-169 15h52l12 2H96z"/>
    <g transform="translate(275 78)">
      <g fill="none" stroke="currentColor">
        <circle r="62" stroke-width="2.6"/><circle r="54" stroke-width="1.5"/><circle r="28" stroke-width="1"/>
        ${repeat(32,i=>'<path stroke-width=".9" d="M0 0L'+ray(i,62)+'L'+ray(i+.5,54)+'L'+ray(i+1,62)+'"/>')}
      </g>
      ${repeat(32,i=>'<g transform="translate('+ray(i,67)+')"><rect x="-3.5" y="-3.8" width="7" height="7.6" rx="1.6"/><path fill="var(--paper)" d="M-2-2h4v2h-4z"/></g>')}
      <path d="M-29 65L-3-1h6l28 66h-8L0 8l-21 57z"/><circle r="7"/><circle r="3" fill="var(--paper)"/>
    </g>
    ${trees(69,19,141,19)}${trees(208,12,141,23)}${trees(305,14,141,27)}
    <path d="M118 128l-15-14 102 7-2 2-94-6 12 10zm4 0 80 4v9h-85zm-19 7h19v6h-19z"/>
    <path d="M121 117v14m18-13v14m19-13v15m19-14v15m19-14v16" stroke="currentColor" stroke-width="2"/>
    <path d="M15 141l71-2h261l43 3-53 2H60zm92 8h118l-85 2zm152-1h88l-60 2z"/>
  </svg>`;
}
