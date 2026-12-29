const siteOrigin = 'https://photogramweb.online';

export default function PublicPageSchema({ path, title, description, type = 'WebPage' }: {
  path: string; title: string; description: string; type?: 'WebPage' | 'AboutPage';
}) {
  const schema = {
    '@context': 'https://schema.org', '@graph': [
      { '@type': type, '@id': siteOrigin + path + '#page', url: siteOrigin + path,
        name: title, description, inLanguage: 'en',
        isPartOf: { '@id': siteOrigin + '/#website' }, publisher: { '@id': siteOrigin + '/#organization' },
        breadcrumb: { '@id': siteOrigin + path + '#breadcrumb' } },
      { '@type': 'BreadcrumbList', '@id': siteOrigin + path + '#breadcrumb', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Photogram', item: siteOrigin + '/' },
        { '@type': 'ListItem', position: 2, name: title, item: siteOrigin + path },
      ] },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />;
}
