const prompts = [
  { title: 'A moment of everyday life', hi: 'रोज़मर्रा की एक खूबसूरत झलक', tip: 'Share one ordinary moment that made you smile.' },
  { title: 'Nature near you', hi: 'अपने आसपास की प्रकृति', tip: 'Find a tree, flower, cloud or landscape near home.' },
  { title: 'A splash of colour', hi: 'रंगों की दुनिया', tip: 'Capture an interesting colour in your surroundings.' },
  { title: 'Your local streets', hi: 'अपने शहर या गाँव की गली', tip: 'Show a public place without revealing anyone’s private information.' },
  { title: 'Light and shadows', hi: 'रोशनी और परछाईं', tip: 'Notice how sunlight changes an everyday scene.' },
  { title: 'Something handmade', hi: 'हाथ से बनी कोई चीज़', tip: 'Photograph your own craft, meal or creative project.' },
  { title: 'A peaceful moment', hi: 'सुकून का एक पल', tip: 'Share a photo that makes you feel relaxed.' },
];
export function dailyPhoto(now = Date.now()) {
  // All members get the same prompt; days reset at midnight India time.
  const shifted = now + 330 * 60000;
  const day = Math.floor(shifted / 86400000);
  const date = new Date(shifted).toISOString().slice(0,10);
  const prompt = prompts[((day % prompts.length) + prompts.length) % prompts.length];
  return { ...prompt, date, tag: 'PG' + date.replace(/-/g, '') };
}
