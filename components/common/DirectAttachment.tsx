'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { loadDirectAttachment } from '@/lib/direct-attachments';

export function DirectAttachment({ path }: { path: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | null = null;
    void loadDirectAttachment(path, controller.signal).then((blob) => {
      if (controller.signal.aborted) return;
      objectUrl = URL.createObjectURL(blob);
      setSrc(objectUrl);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path]);

  if (!src) return <p className="px-3.5 py-2">{failed ? 'Photo unavailable.' : 'Loading private photo…'}</p>;
  return (
    <div className="relative w-52 max-w-full aspect-square overflow-hidden bg-neutral-900">
      <Image src={src} alt="Private chat photo" fill unoptimized className="object-cover" />
    </div>
  );
}
