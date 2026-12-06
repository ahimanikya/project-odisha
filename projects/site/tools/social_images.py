"""Shared reviewed-image policy for built social metadata; no network fetches."""
import json
from pathlib import Path
from urllib.parse import unquote, urlsplit

SITE = Path(__file__).resolve().parents[1]
REVIEWED_IMAGES = json.loads((SITE / 'editions/reviewed-sharing-images.json').read_text())['images']


def valid_social_image(route, src, width, height, output_root):
    """Accept an existing local image or an exact reviewed route/image/dimension tuple."""
    remote = src.startswith('https://') and any(
        src == image['src']
        and route in image['routes']
        and str(width) == str(image['width'])
        and str(height) == str(image['height'])
        for image in REVIEWED_IMAGES
    )
    if remote:
        return True
    share = urlsplit(src)
    return (
        share.scheme == 'https'
        and share.netloc == 'projectodisha.org'
        and (Path(output_root) / unquote(share.path).lstrip('/')).is_file()
    )
