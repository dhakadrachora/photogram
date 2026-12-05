export function parseVideoUrl(input: string) {
  try {
    const url = new URL(input.trim());
    if (url.protocol !== 'https:') return null;

    const hostname = url.hostname.replace(/^www\./, '');
    if (['youtube.com', 'm.youtube.com', 'youtu.be', 'youtube-nocookie.com'].includes(hostname)) {
      const segments = url.pathname.split('/').filter(Boolean);
      const videoId = hostname === 'youtu.be' ? segments[0] : url.searchParams.get('v') || segments[1];
      if (!videoId || !/^[\w-]{11}$/.test(videoId)) return null;
      return {
        isYouTube: true,
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&mute=1&loop=1&playlist=${videoId}&playsinline=1`,
        directUrl: url.href,
      };
    }

    return { isYouTube: false, embedUrl: url.href, directUrl: url.href };
  } catch {
    return null;
  }
}
