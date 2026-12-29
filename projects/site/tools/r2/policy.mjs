// One policy for the offline build, publisher and Worker. Six historical PNG
// addresses contain JPEG files. Keep those URLs and serve the actual bytes.
import pinned from './manifest.json' with {type:'json'};
const jpegAliases = new Set([
  "/characters/downloads/koraput-pilot-english-v1.png",
  "/characters/downloads/koraput-pilot-odia-v1.png",
  "/characters/travelling-duo/pilot-story/finished-english-v1.png",
  "/characters/travelling-duo/pilot-story/finished-odia-v1.png",
  "/characters/young-makers/pilot-story/finished-english-v1.png",
  "/characters/young-makers/pilot-story/finished-odia-v1.png"
]);
export const prefixes = ['archive','assets','books','characters','dhaga','downloads','images',
  'stories','media','audio','video','videos','photos','posters','music','_astro','files','uploads'];
export const maxBytes = 99_000_000;
const formats = {
  jpg:'image/jpeg', jpeg:'image/jpeg', jfif:'image/jpeg', png:'image/png', apng:'image/apng',
  webp:'image/webp', avif:'image/avif', gif:'image/gif', svg:'image/svg+xml', ico:'image/x-icon',
  bmp:'image/bmp', tif:'image/tiff', tiff:'image/tiff', heic:'image/heic', heif:'image/heif', jxl:'image/jxl',
  pdf:'application/pdf', epub:'application/epub+zip', mobi:'application/x-mobipocket-ebook',
  docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  odt:'application/vnd.oasis.opendocument.text', zip:'application/zip',
  mp3:'audio/mpeg', m4a:'audio/mp4', aac:'audio/aac', wav:'audio/wav', flac:'audio/flac',
  ogg:'audio/ogg', oga:'audio/ogg', opus:'audio/ogg', weba:'audio/webm',
  mp4:'video/mp4', m4v:'video/mp4', mov:'video/quicktime', webm:'video/webm', ogv:'video/ogg',
  avi:'video/x-msvideo', mkv:'video/x-matroska', vtt:'text/vtt', srt:'application/x-subrip'
};
export function mediaType(path) {
  if (jpegAliases.has(path)) return 'image/jpeg';
  const suffix = /\.([a-z0-9]+)$/i.exec(path)?.[1].toLowerCase();
  return Object.hasOwn(formats, suffix) ? formats[suffix] : null;
}
export function isAutomaticPath(path) {
  return Boolean(mediaType(path)) && !Object.hasOwn(pinned,path);
}
export function descriptor(path) {
  if (!isAutomaticPath(path) || !prefixes.includes(path.split('/')[1]) ||
      !/^\/(?:[\p{L}\p{M}\p{N}_-][\p{L}\p{M}\p{N}_(). -]*\/)+[\p{L}\p{M}\p{N}_-][\p{L}\p{M}\p{N}_(). -]*$/u.test(path) ||
      path.includes('..') || new TextEncoder().encode(path).length > 900) return null;
  return {key:'v2/public'+path,type:mediaType(path)};
}
