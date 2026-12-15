export type DemoGroup = 'men' | 'women';
const men = ['आरव', 'विवान', 'कबीर', 'नील', 'ईशान', 'समर', 'राघव', 'रोहन', 'मानव', 'अर्जुन'];
const women = ['मीरा', 'काव्या', 'अन्वी', 'ज़ोया', 'तारा', 'ईरा', 'माही', 'सिया', 'नैना', 'रुही'];
const interests = [
  'बारिश की खिड़की', 'कागज़ और रंग', 'सुबह की सैर', 'किताबों की अलमारी',
  'चाय का वक्त', 'पुरानी गलियाँ', 'पौधों का कोना', 'मिट्टी के बर्तन',
  'शाम का आसमान', 'सप्ताहांत की डायरी',
] as const;
const notes = [
  'बारिश की बूंदों के पीछे धुंधली रोशनी।', 'दो रंगों से बना छोटा-सा स्केच।',
  'खाली रास्ता और पहली धूप।', 'पुरानी किताब के पन्नों पर पीली रोशनी।',
  'खिड़की के पास रखा गरम कप।', 'एक मोड़ पर दीवार की लंबी परछाईं।',
  'नई पत्ती का हल्का हरा रंग।', 'अधबने बर्तन पर उँगलियों के निशान।',
  'छत से दिखती शाम की आखिरी रोशनी।', 'सप्ताहांत में देखी एक छोटी-सी चीज़।',
] as const;
const replies = [
  'इस रंग का चुनाव अच्छा लगा।', 'रोशनी पर ध्यान गया।',
  'यह छोटा विवरण सबसे अच्छा लगा।', 'दूसरा फ्रेम भी देखना चाहूँगा।',
  'कहानी तस्वीर से अच्छी तरह जुड़ती है।', 'यह नज़रिया अलग है।',
] as const;
const SIZE = 100;
const move = (id: number, offset: number) => (id + offset) % SIZE;

export const demoProfiles = Array.from({ length: SIZE }, (_, id) => {
  const group: DemoGroup = id % 2 === 0 ? 'men' : 'women';
  const position = Math.floor(id / 2);
  const serial = String(id + 1).padStart(3, '0');
  const topic = (position + (group === 'women' ? 4 : 0)) % interests.length;
  return {
    id, group, handle: `demo_${serial}`, name: `${(group === 'men' ? men : women)[position % 10]} · ${serial}`,
    interest: interests[topic], hue: (id * 43 + 200) % 360,
    follows: [1, 7, 18].map(offset => move(id, offset)),
    posts: [0, 1].map(slot => {
      const t = (topic + slot * 3) % interests.length;
      return {
        id: `demo_${serial}_${slot + 1}`,
        title: interests[t],
        caption: notes[t],
        hue: (id * 43 + slot * 68 + 200) % 360,
        likesFrom: Array.from({ length: 4 + (id + slot) % 7 }, (_, index) => move(id, index + 2 + slot)),
        comments: [5, 11].map((offset, index) => ({
          who: move(id, offset + slot),
          body: replies[(id + slot + index) % replies.length],
        })),
      };
    }),
  };
});
