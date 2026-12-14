// Optional authoring step. Jekyll serves the checked-in files without Node.
const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');
const root = path.resolve(__dirname, '..');
const desk = 'images/desk';
const asset = file => path.join(root, 'assets', file);

async function encode(source, dest, width, quality) {
  await sharp(asset(source))
    .rotate()
    .resize({width, withoutEnlargement: true})
    .webp({quality, effort: 5, smartSubsample: true})
    .toFile(asset(dest));
}

async function build() {
  await fs.mkdir(asset(desk + '/web'), {recursive: true});
  for (const name of ['studio-dusk', 'studio']) {
    for (const width of [640, 960, 1280, 1672]) {
      await encode(desk + '/' + name + '.png', desk + '/web/' + name + '-' + width + '.webp',
        width, width === 1672 ? 90 : 84);
    }
  }
  // A single small, embedded first paint covers the whole room during transfer.
  const tiny = await sharp(asset(desk + '/studio-dusk.png')).resize(160).webp({quality: 42}).toBuffer();
  await fs.writeFile(path.join(root, '_includes/desk-preview.html'),
    'data:image/webp;base64,' + tiny.toString('base64'));
  for (const [name, width, quality] of [
    ['portrait', 224, 88], ['bindings', 704, 84], ['prints', 1152, 84],
    ['materials', 824, 74], ['sections', 1536, 87]
  ]) {
    await encode(desk + '/' + name + '.png', desk + '/web/' + name + '.webp', width, quality);
  }
  // Keep links and full-size originals unchanged. Unlisted sources use the
  // original image until a preview has been generated.
  const previews = {};
  for (const [source, width] of [
    ['thumbs/models/xdiyo.png', 528], ['thumbs/models/hawkes-tools.png', 528],
    ['images/xdiyo/match-heatmaps.png', 1000], ['images/xdiyo/match-heatmaps-square.png', 1080],
    ['images/hawkes-tools/nonconstant-baseline.png', 1100],
    ['thumbs/hover-feeds/about_thumb.gif', 400], ['images/about/vasconcelos.jpg', 460],
    ['images/about/sima-2022.jpg', 460], ['thumbs/blog/placeholder.jpg', 640]
  ]) {
    const dest = source.replace(/\.[a-z]+$/, '.webp');
    await encode(source, dest, width, 87);
    previews['/assets/' + source] = '/assets/' + dest;
  }
  await fs.writeFile(path.join(root, '_data/web_images.json'), JSON.stringify(previews, null, 2) + '\n');
}

build().catch(error => { console.error(error); process.exitCode = 1; });
