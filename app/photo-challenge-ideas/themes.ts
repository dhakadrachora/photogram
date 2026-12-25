export const themes = [
  { name: 'Golden hour portrait', prompt: 'Take a portrait just before sunset. Use the same 30-minute window and avoid filters that change the scene.', criterion: 'Best use of natural light' },
  { name: 'One colour', prompt: 'Agree on one colour and build a portrait around it using your clothes or background. Keep the person clearly visible.', criterion: 'Most creative use of the chosen colour' },
  { name: 'Black and white', prompt: 'Both friends use monochrome portraits. Look for contrast, shadows and expressions instead of colour.', criterion: 'Most expressive portrait' },
  { name: 'Mirror selfie', prompt: 'Shoot a mirror selfie without showing private documents, addresses or other people in the reflection.', criterion: 'Best framing and composition' },
  { name: 'Everyday style', prompt: 'Choose an everyday outfit and shoot in a safe, familiar setting. Agree that expensive clothing does not earn extra points.', criterion: 'Most original styling' },
  { name: 'Nature portrait', prompt: 'Use a safe garden, park or courtyard as a background. Leave plants and animals undisturbed.', criterion: 'Best relationship between person and setting' },
  { name: 'Window light', prompt: 'Photograph yourself or a consenting friend beside a window. Try soft light without extra equipment.', criterion: 'Most effective lighting' },
  { name: 'Same pose, different place', prompt: 'Agree on one simple pose and take portraits in different safe locations. Avoid exposing anyone’s home address.', criterion: 'Most imaginative interpretation' },
] as const;

export function challengeInvitation(index: number, duration: '1' | '6' | '24') {
  const theme = themes[index] ?? themes[0];
  return [
    'Let’s try a photo challenge!',
    'Theme: ' + theme.name,
    theme.prompt,
    'Judge: ' + theme.criterion,
    'Round: ' + duration + (duration === '1' ? ' hour' : ' hours') + ' after we both accept.',
    'Use a photo you own and agree to share. Join Photogram in your browser and follow me back so we can start a Battle:',
    'https://photogramweb.online/battle',
  ].join('\n');
}
