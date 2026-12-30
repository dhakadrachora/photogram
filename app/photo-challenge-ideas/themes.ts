export const themes = [
  { name: 'Golden hour portrait', prompt: 'Take a portrait just before sunset. Use the same 30-minute window and avoid filters that change the scene.', criterion: 'Best use of natural light' },
  { name: 'One-colour festive outfit', prompt: 'Pick one festive colour together. Pair a kurta, dupatta or jacket with a plain wall. Keep the camera at eye level and let the colour frame your face.', criterion: 'Most creative use of the chosen colour' },
  { name: 'Black and white', prompt: 'Both friends use monochrome portraits. Look for contrast, shadows and expressions instead of colour.', criterion: 'Most expressive portrait' },
  { name: 'Mirror selfie', prompt: 'Shoot a mirror selfie without showing private documents, addresses or other people in the reflection.', criterion: 'Best framing and composition' },
  { name: 'Thrift flip outfit challenge', prompt: 'Restyle an old shirt, scarf or thrift find without buying anything. Try a rolled sleeve or a scarf as a headband. Frame the portrait from the waist up so the change is visible.', criterion: 'Most creative reuse of one garment' },
  { name: 'Nature portrait', prompt: 'Use a safe garden, park or courtyard as a background. Leave plants and animals undisturbed.', criterion: 'Best relationship between person and setting' },
  { name: 'Window light', prompt: 'Photograph yourself beside a window. Try soft light without extra equipment.', criterion: 'Most effective lighting' },
  { name: 'Same pose, different place', prompt: 'Agree on one simple pose and take portraits in different safe locations. Avoid exposing anyone’s home address.', criterion: 'Most imaginative interpretation' },
] as const;

export function challengeInvitation(index: number) {
  const theme = themes[index] ?? themes[0];
  return [
    'Let’s try a photo challenge!',
    'Theme: ' + theme.name,
    theme.prompt,
    'Judge: ' + theme.criterion,
    'Round: 24 hours after we both accept.',
    'Use one real photo of yourself that you agree to share. Join Photogram in your browser and follow me back so we can start a Battle:',
    'https://photogramweb.online/battle',
  ].join('\n');
}
