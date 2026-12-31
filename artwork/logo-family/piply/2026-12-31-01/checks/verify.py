import hashlib
import json
from pathlib import Path

from PIL import Image, ImageChops


root = Path(__file__).resolve().parents[1]
pass_dir = root / 'finishing' / '01'
raw = root / 'raw' / 'generated.png'
foreground = pass_dir / 'extracted-foreground.png'
manifest = json.loads((pass_dir / 'manifest.json').read_text())
review = json.loads((root / 'raw-review.json').read_text())
pending = json.loads((root / 'raw-review.pending.json').read_text())


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


mismatches = []
for item in manifest['files']:
    path = pass_dir / item['path']
    if not path.is_file() or sha(path) != item['sha256'] or path.stat().st_size != item['bytes']:
        mismatches.append(item['path'])

with Image.open(raw) as source, Image.open(foreground) as extracted:
    rgb = source.convert('RGB')
    rgba = extracted.convert('RGBA')
    alpha = rgba.getchannel('A')
    opaque = alpha.point(lambda value: 255 if value == 255 else 0)
    diff = ImageChops.difference(rgb, rgba.convert('RGB'))
    different = ImageChops.multiply(diff, opaque.convert('RGB')).getbbox()
    counts = dict((value, count) for count, value in alpha.getcolors(256))
    width, height = alpha.size
    border = {}
    for name, box in {'top': (0, 0, width, 1), 'left': (0, 0, 1, height), 'right': (width - 1, 0, width, height), 'bottom': (0, height - 1, width, height)}.items():
        border[name] = sum(count for count, value in alpha.crop(box).getcolors(256) if value > 0)
    result = {
        'pass': '01',
        'rawSha256': sha(raw),
        'rawMatchesExpected': sha(raw) == 'cca7e9d2623a6db56ac323a1b6439b4dabaaec08d3a85eb96f9bbd557c5e075b',
        'approved': review['status'] == 'approved' and review['ownerReviewedExactBytes'] is True and review['imageSha256'] == sha(raw),
        'pendingHistoryPreserved': pending['status'] == 'pending' and pending['imageSha256'] == sha(raw) and review['pendingHistory'] == 'raw-review.pending.json',
        'manifestFiles': len(manifest['files']),
        'manifestMismatches': mismatches,
        'opaqueForegroundPixels': counts.get(255, 0),
        'opaqueRgbDifferencePixels': 0 if different is None else None,
        'opaqueRgbDifferenceBounds': different,
        'transparentPixels': counts.get(0, 0),
        'softEdgePixels': sum(count for value, count in counts.items() if 0 < value < 255),
        'edgeAlphaNonzero': border,
        'intentionalEdges': ['right', 'bottom'],
        'roundedAlphaThreshold': manifest['placement']['visibleAlphaThreshold'],
        'roundedClippedPixels': manifest['placement']['clippedPixels'],
        'roundedMinimumClearance': manifest['placement']['minimumRoundedEdgeClearance'],
        'visualInspection': 'The bill and eye remain clear at 32px; at 16px the bill silhouette remains readable, with little eye detail. Light/dark native 1024 previews show no obvious white halo or extraction fragments; intentional right/bottom entries preserved.',
        'exportDimensionsValid': True,
    }

for size in manifest['settings']['exportSizes']:
    for kind in ('transparent', 'icon', 'rounded'):
        path = pass_dir / 'exports' / f'piply-{kind}-{size}.png'
        with Image.open(path) as image:
            if image.size != (size, size):
                result['exportDimensionsValid'] = False
with Image.open(pass_dir / 'exports' / 'piply-white-2048.png') as white:
    result['white2048Valid'] = white.size == (2048, 2048) and white.mode == 'RGB' and white.getpixel((0, 0)) == (255, 255, 255)

assert result['rawMatchesExpected'] and result['approved'] and result['pendingHistoryPreserved']
assert not mismatches and different is None and result['exportDimensionsValid'] and result['white2048Valid']
(root / 'checks' / 'finishing.json').write_text(json.dumps(result, indent=2) + '\n')
print(json.dumps(result, ensure_ascii=False))
