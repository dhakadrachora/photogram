const origin = 'https://photogramweb.online/';
export default function SiteIdentitySchema() {
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': origin + '#organization', name: 'Photogram', url: origin,
        logo: { '@type': 'ImageObject', url: origin + 'icon-512.png', width: 512, height: 512 } },
      { '@type': 'WebSite', '@id': origin + '#website', name: 'Photogram', alternateName: 'Photogram Web Online', url: origin,
        publisher: { '@id': origin + '#organization' }, inLanguage: 'en' },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />;
}
