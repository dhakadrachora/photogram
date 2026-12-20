import { encryptTextMessage, getOrCreateDeviceKeyPair } from './crypto';
import { supabase } from './supabase';

export async function sendDirectMessage(senderId: string, receiverId: string, text: string, mediaPath?: string) {
  const [keys, { data: recipient, error: recipientError }] = await Promise.all([
    getOrCreateDeviceKeyPair(senderId),
    supabase.from('profiles').select('public_key').eq('id', receiverId).single(),
  ]);
  if (recipientError) throw new Error('Could not find the recipient’s messaging key. Please try again.');
  if (!recipient?.public_key) {
    throw new Error('The recipient needs to open Photogram once before receiving new messages.');
  }

  const { encryptedText, iv } = await encryptTextMessage(text, keys, recipient.public_key);
  const { data, error } = await supabase.from('messages').insert({
    sender_id: senderId,
    receiver_id: receiverId,
    encrypted_text: encryptedText,
    iv,
    media_path: mediaPath,
  }).select('id, created_at').single();
  if (error || !data) throw new Error('Could not send the message.');
  return data;
}
