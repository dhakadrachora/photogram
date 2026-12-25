import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Photogram',
    short_name: 'Photogram',
    description: 'Share your world in frames on Photogram.',
    start_url: '/?launch=app',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#ffffff',
    theme_color: '#ffffff',
    lang: 'en',
    dir: 'ltr',
    categories: ['social', 'photo', 'lifestyle'],
    shortcuts:[
      {name:'Explore',url:'/explore',description:'Explore photos and creators'},
      {name:'Friend Battles',url:'/battle',description:'Open Friend Battles'},
      {name:'Inbox',url:'/direct',description:'Open private chats after sign-in'},
    ],
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
