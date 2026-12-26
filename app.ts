type MediaKind = 'image' | 'video' | 'audio';

interface MediaTile {
  kind: MediaKind;
  label: string;
  format: string;
}

const tiles: MediaTile[] = [
  { kind: 'image', label: 'night-market.png', format: 'PNG' },
  { kind: 'video', label: 'opening-scene.mp4', format: 'MP4' },
  { kind: 'audio', label: 'theme-song.wav', format: 'WAV' },
];

const artwork: Record<MediaKind, string> = {
  image: `
    <svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true">
      <rect width="160" height="90" fill="#FF6F61" />
      <rect y="60" width="160" height="30" fill="#25263A" />
      <rect x="112" y="10" width="24" height="24" fill="#FFFFFF" />
      <rect x="118" y="16" width="12" height="12" fill="#F2F4FA" />
      <rect x="0" y="42" width="32" height="18" fill="#5A5FEF" />
      <rect x="16" y="34" width="16" height="8" fill="#5A5FEF" />
      <rect x="32" y="50" width="24" height="10" fill="#35D0BA" />
      <rect x="56" y="38" width="32" height="22" fill="#5A5FEF" />
      <rect x="72" y="30" width="16" height="8" fill="#5A5FEF" />
      <rect x="88" y="52" width="32" height="8" fill="#35D0BA" />
      <rect x="120" y="44" width="24" height="16" fill="#5A5FEF" />
      <rect x="8" y="68" width="8" height="8" fill="#FF6F61" />
      <rect x="40" y="72" width="8" height="8" fill="#35D0BA" />
      <rect x="72" y="68" width="8" height="8" fill="#FFFFFF" />
      <rect x="104" y="76" width="8" height="8" fill="#FF6F61" />
    </svg>`,
  video: `
    <svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true">
      <rect width="160" height="90" fill="#35D0BA" />
      <rect x="8" y="8" width="144" height="74" fill="#25263A" />
      <rect x="16" y="16" width="128" height="8" fill="#5A5FEF" />
      <rect x="16" y="66" width="128" height="8" fill="#FF6F61" />
      <rect x="64" y="28" width="8" height="8" fill="#FFFFFF" />
      <rect x="72" y="36" width="8" height="8" fill="#FFFFFF" />
      <rect x="80" y="44" width="8" height="8" fill="#FFFFFF" />
      <rect x="72" y="52" width="8" height="8" fill="#FFFFFF" />
      <rect x="64" y="60" width="8" height="8" fill="#FFFFFF" />
      <rect x="24" y="28" width="8" height="8" fill="#FF6F61" />
      <rect x="128" y="28" width="8" height="8" fill="#35D0BA" />
    </svg>`,
  audio: `
    <svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true">
      <rect width="160" height="90" fill="#5A5FEF" />
      <rect y="72" width="160" height="18" fill="#25263A" />
      <rect x="16" y="34" width="8" height="22" fill="#FFFFFF" />
      <rect x="32" y="22" width="8" height="46" fill="#35D0BA" />
      <rect x="48" y="14" width="8" height="62" fill="#FF6F61" />
      <rect x="64" y="28" width="8" height="34" fill="#FFFFFF" />
      <rect x="80" y="18" width="8" height="54" fill="#35D0BA" />
      <rect x="96" y="30" width="8" height="30" fill="#FF6F61" />
      <rect x="112" y="10" width="8" height="70" fill="#FFFFFF" />
      <rect x="128" y="26" width="8" height="38" fill="#35D0BA" />
      <rect x="144" y="36" width="8" height="18" fill="#FF6F61" />
    </svg>`,
};

function renderMosaic(): void {
  const root = document.querySelector<HTMLElement>('[data-pixel-mosaic]');
  if (!root) return;

  root.innerHTML = tiles.map((tile) => `
    <div class="pixel-tile tile-${tile.kind}">
      ${artwork[tile.kind]}
      <span class="tile-label"><strong>${tile.format}</strong> ${tile.label}</span>
    </div>
  `).join('');
}

renderMosaic();
