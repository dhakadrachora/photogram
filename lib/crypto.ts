// Helper: ArrayBuffer to Base64
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return typeof window !== 'undefined' ? window.btoa(binary) : Buffer.from(binary, 'binary').toString('base64');
}

// Helper: Base64 to ArrayBuffer
function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = typeof window !== 'undefined' ? window.atob(base64) : Buffer.from(base64, 'base64').toString('binary');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export interface UserKeyPair {
  publicKey: string;  // Base64 exported SPKI
  privateKey: string; // Base64 exported PKCS8
}

/**
 * Generate a new ECDH (P-256) key pair for the user on this device.
 */
export async function generateUserE2EEKeys(): Promise<UserKeyPair> {
  if (typeof window === 'undefined' || !window.crypto || !window.crypto.subtle) {
    throw new Error('Web Crypto API is not supported in this environment.');
  }

  const keyPair = await window.crypto.subtle.generateKey(
    {
      name: 'ECDH',
      namedCurve: 'P-256',
    },
    true, // extractable
    ['deriveKey', 'deriveBits']
  );

  const exportedPublic = await window.crypto.subtle.exportKey('spki', keyPair.publicKey);
  const exportedPrivate = await window.crypto.subtle.exportKey('pkcs8', keyPair.privateKey);

  return {
    publicKey: arrayBufferToBase64(exportedPublic),
    privateKey: arrayBufferToBase64(exportedPrivate),
  };
}

/**
 * Load or generate the current user's local private key.
 */
export async function getOrCreateDeviceKeyPair(userId: string): Promise<UserKeyPair> {
  const storageKey = `photogram_e2ee_${userId}`;
  const stored = localStorage.getItem(storageKey);

  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {}
  }

  // Generate fresh keys for this device
  const pair = await generateUserE2EEKeys();
  const existing = localStorage.getItem(storageKey);
  if (existing && existing !== stored) return JSON.parse(existing);
  localStorage.setItem(storageKey, JSON.stringify(pair));
  return pair;
}

async function deriveMessageKey(peerPublicKey: string, privateKey: string) {
  const subtle = window.crypto.subtle;
  const algorithm = { name: 'ECDH', namedCurve: 'P-256' };
  const [peer, own] = await Promise.all([
    subtle.importKey('spki', base64ToArrayBuffer(peerPublicKey), algorithm, false, []),
    subtle.importKey('pkcs8', base64ToArrayBuffer(privateKey), algorithm, false, ['deriveKey']),
  ]);
  return subtle.deriveKey(
    { name: 'ECDH', public: peer }, own,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
  );
}

export async function encryptTextMessage(
  text: string,
  sender: UserKeyPair,
  recipientPublicKey: string
): Promise<{ encryptedText: string; iv: string }> {
  const key = await deriveMessageKey(recipientPublicKey, sender.privateKey);
  const nonce = window.crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: nonce }, key, new TextEncoder().encode(text)
  );

  return {
    encryptedText: arrayBufferToBase64(ciphertext),
    iv: ['v1', arrayBufferToBase64(nonce.buffer), sender.publicKey, recipientPublicKey].join('.'),
  };
}

export async function decryptTextMessage(
  encryptedText: string,
  envelope: string | null,
  device: UserKeyPair,
  sentByViewer: boolean
): Promise<string> {
  try {
    if (!envelope || envelope === 'plain') {
      return new TextDecoder('utf-8', { fatal: true }).decode(base64ToArrayBuffer(encryptedText));
    }

    let nonce = envelope;
    let peerPublicKey = device.publicKey;
    if (envelope.startsWith('v1.')) {
      const [, storedNonce, senderKey, recipientKey] = envelope.split('.');
      nonce = storedNonce;
      if (device.publicKey !== (sentByViewer ? senderKey : recipientKey)) {
        throw new Error('Message belongs to a different device key.');
      }
      peerPublicKey = sentByViewer ? recipientKey : senderKey;
    } else if (!sentByViewer) {
      throw new Error('Older messages were encrypted for the sender only.');
    }

    const key = await deriveMessageKey(peerPublicKey, device.privateKey);
    const plaintext = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToArrayBuffer(nonce) },
      key, base64ToArrayBuffer(encryptedText)
    );
    return new TextDecoder().decode(plaintext);
  } catch {
    return 'This message cannot be opened on this device.';
  }
}
