const palettes = {
  fog: { paper: '#e4e9dc', ink: '#344632', accent: '#b47b55', title: 'Fog register' },
  tide: { paper: '#d6e1e3', ink: '#1a4c59', accent: '#a4533e', title: 'Tide register' },
  dusk: { paper: '#e8d7c7', ink: '#4e3441', accent: '#996845', title: 'Dusk register' },
};
export const specimenProfiles = {
  quick: 0,
  slow: 850,
  staged: 1700,
};

function readings(plate) {
  return Array.from({ length: 24 }, (_, index) => {
    const height = Math.round(36 + 26 * Math.cos(index / 3) + 22 * Math.sin(index / 2.2));
    return {
      height,
      x: 54 + 34 * index,
      y: 272 - height,
      flag: (index + plate.length) % 5 === 0,
    };
  });
}

function scale(palette) {
  return [70, 120, 170, 220, 270].map((y, i) =>
    '<path stroke="' + palette.ink + '" opacity=".24" d="M54 ' + y + 'h810"/>'
    + '<text x="19" y="' + (y + 4) + '">' + (80 - i * 20) + '</text>'
  ).join('');
}

function bars(plate, palette) {
  return readings(plate).map(({ height, x, y, flag }, i) => {
    const top = Math.max(3, height + 13);
    const fill = flag ? palette.accent : palette.ink;
    const bar = '<rect x="' + x + '" y="' + y + '" width="12" height="' + top + '" rx="2" fill="' + fill + '"/>';
    const label = i % 4 ? '' : '<text x="' + x + '" y="316">' + (i + 1) + '</text>';
    return bar + label;
  }).join('');
}

export function makePlate(plate) {
  const palette = palettes[plate];
  if (!palette) return null;
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="920" height="420" viewBox="0 0 920 420">',
    '<title>' + palette.title + '</title>',
    '<rect width="920" height="420" rx="12" fill="' + palette.paper + '"/>',
    '<g fill="' + palette.ink + '" font-family="Georgia,serif" font-size="14">',
    scale(palette),
    bars(plate, palette),
    '<path stroke="' + palette.ink + '" d="M52 331h812"/>',
    '<text x="52" y="378" font-size="27">' + palette.title + '</text>',
    '<text x="595" y="377">Typeface and scale proof · specimen ' + plate + '</text>',
    '</g></svg>',
  ].join('');
}

export function plateType(path) {
  const match = /^\/plates\/(fog|tide|dusk)\.svg$/.exec(path);
  return match?.[1] ?? null;
}

export function servePlate(res, url, type, record) {
  const profile = Object.hasOwn(specimenProfiles, url.searchParams.get('profile'))
    ? url.searchParams.get('profile')
    : 'quick';
  const body = makePlate(type);
  const start = Date.now();
  res.writeHead(200, {
    'content-type': 'image/svg+xml; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
    'server-timing': 'specimen;dur=' + specimenProfiles[profile],
  });
  res.flushHeaders();
  const timer = setTimeout(() => {
    res.end(body);
    record({ type, profile, url: url.pathname + url.search, status: 'sent', elapsedMs: Date.now() - start });
  }, specimenProfiles[profile]);
  res.once('close', () => {
    if (res.writableEnded) return;
    clearTimeout(timer);
    record({ type, profile, url: url.pathname + url.search, status: 'abandoned', elapsedMs: Date.now() - start });
  });
}
