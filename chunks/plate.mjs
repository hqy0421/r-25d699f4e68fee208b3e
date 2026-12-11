const names = {
  fog: '灰绿图版',
  tide: '潮蓝图版',
  dusk: '暮色图版',
};

export function describePlate(name) {
  return names[name] ?? '样图';
}

export async function decodePlate(name, profile, request) {
  const image = new Image();
  image.alt = describePlate(name);
  image.dataset.plate = name;
  image.decoding = 'async';
  const url = new URL('/plates/' + name + '.svg', location.href);
  url.searchParams.set('profile', profile);
  url.searchParams.set('case', request);
  image.src = url.href;
  await image.decode();
  if (!image.naturalWidth || !image.naturalHeight) throw new Error('图版缺少尺寸。');
  image.width = image.naturalWidth;
  image.height = image.naturalHeight;
  return image;
}

export function snapshotImage(image) {
  if (!image?.naturalWidth) return null;
  const canvas = document.createElement('canvas');
  canvas.width = Math.min(690, image.naturalWidth);
  canvas.height = Math.ceil(image.naturalHeight * canvas.width / image.naturalWidth);
  const graphics = canvas.getContext('2d');
  if (!graphics) return null;
  graphics.drawImage(image, 0, 0, canvas.width, canvas.height);
  return {
    plate: image.dataset.plate,
    source: new URL(image.src).pathname,
    dimensions: [canvas.width, canvas.height],
    image: canvas.toDataURL('image/webp', 0.82),
  };
}
