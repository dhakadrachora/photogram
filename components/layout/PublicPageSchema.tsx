const siteOrigin = 'https://photogramweb.online';

export default function PublicPageSchema({ path, title, description, type = 'WebPage' }: {
  path: string; title: string; description: string; type?: 'WebPage' | 'AboutPage';
}) {
  const schema = {
    '@context': 'https://schema.org', '@type': type,
    '@id': siteOrigin + path + '#page', url: siteOrigin + path,
    name: title, description, inLanguage: 'en',
    isPartOf: { '@type': 'WebSite', '@id': siteOrigin + '/#website', name: 'Photogram', url: siteOrigin + '/' },
    publisher: { '@type': 'Organization', '@id': siteOrigin + '/#organization', name: 'Photogram',
      url: siteOrigin + '/', logo: { '@type': 'ImageObject', url: siteOrigin + '/icon-512.png', width: 512, height: 512 } },
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />;
}
