'use client';

import React, { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import {
  X,
  Check,
  MapPin,
  Image as ImageIcon,
  Loader2,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { uploadToCloudinary, validateFreeTierMedia } from '@/lib/cloudinary';
import { usePosts } from '@/context/PostsContext';
import { useAuth } from '@/context/AuthContext';
import { PostMedia } from '@/lib/types';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

const postLimitMessage = 'One photo post per account. To share a new one, remove your existing post from My Profile.';

interface CreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialHashtag?: string;
}

export function CreateModal({ isOpen, onClose, initialHashtag = '' }: CreateModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);
  const { createPost, posts } = usePosts();
  const { user } = useAuth();

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [activePreviewIdx, setActivePreviewIdx] = useState(0);

  const [caption, setCaption] = useState(initialHashtag ? '#' + initialHashtag : '');
  const [location, setLocation] = useState('');
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [limitReached, setLimitReached] = useState(false);
  const userId = user?.id;

  useEffect(() => {
    if (!isOpen || !userId || !isSupabaseConfigured()) return;
    const controller = new AbortController();
    void supabase.from('posts').select('id').eq('user_id', userId).limit(1)
      .abortSignal(controller.signal).then(({ data, error }) => {
        if (!controller.signal.aborted && !error) setLimitReached(Boolean(data?.length));
      });
    return () => controller.abort();
  }, [isOpen, userId]);
  const hasPost = limitReached || (!isSupabaseConfigured() && posts.some(post => post.user_id === userId));

  useEffect(() => () => previewUrls.forEach((url) => URL.revokeObjectURL(url)), [previewUrls]);

  if (!isOpen) return null;

  const processFiles = (filesList: FileList | null) => {
    if (hasPost || submittingRef.current || !filesList || filesList.length === 0) return;
    setErrorMessage(null);

    const filesArray = Array.from(filesList);
    if (filesArray.length > 10) {
      setErrorMessage('Choose up to 10 photos per post.');
      return;
    }

    const category = filesArray.length > 1 ? 'allow_carousel_images' : 'allow_image_posts';
    for (const file of filesArray) {
      const check = validateFreeTierMedia(file, category);
      if (!check.valid) {
        setErrorMessage(check.error || 'This photo could not be uploaded.');
        return;
      }
    }

    setSelectedFiles(filesArray);
    setPreviewUrls(filesArray.map((file) => URL.createObjectURL(file)));
    setActivePreviewIdx(0);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    processFiles(e.target.files);
    e.target.value = ""; // Allow retrying the same filename after validation.
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    processFiles(e.dataTransfer.files);
  };

  const addHashtag = (tag: string) => {
    setCaption((prev) => (prev ? `${prev} #${tag}` : `#${tag}`));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || isDone || hasPost) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    setUploadProgress(10);
    setErrorMessage(null);

    try {
      if (!user) throw new Error('Sign in to publish a post.');
      if (isSupabaseConfigured()) {
        const { data, error } = await supabase.from('posts').select('id').eq('user_id', user.id).limit(1);
        if (error) throw new Error('Could not check your post limit. Please try again.');
        if (data?.length) {
          setLimitReached(true);
          return;
        }
      }
      const mediaList: PostMedia[] = [];

      if (!selectedFiles.length) throw new Error('Please select a photo to share.');
      const category = selectedFiles.length > 1 ? 'allow_carousel_images' : 'allow_image_posts';
      for (const [index, file] of selectedFiles.entries()) {
        const result = await uploadToCloudinary(file, (percent) => {
          setUploadProgress(Math.round((index * 100 + percent) / selectedFiles.length));
        }, category);
        if (isSupabaseConfigured() && !result.secure_url.startsWith('https://')) {
          throw new Error('Could not save the photo online. Please try again.');
        }
        mediaList.push({
          id: `m_${Date.now()}_${index}`,
          media_url: result.secure_url,
          media_type: 'image',
          display_order: index,
        });
      }

      await createPost({
        user_id: user.id,
        user,
        caption,
        location,
        media: mediaList,
      });

      setIsDone(true);
      setTimeout(() => {
        handleReset();
        onClose();
      }, 1200);
    } catch (err: any) {
      console.error('Upload error:', err);
      if (err instanceof Error && err.message.includes('PHOTO_POST_LIMIT_REACHED')) setLimitReached(true);
      else setErrorMessage(err.message || 'Creation failed. Please try again.');
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
      setUploadProgress(null);
    }
  };

  const handleReset = () => {
    setSelectedFiles([]);
    setPreviewUrls([]);
    setActivePreviewIdx(0);
    setCaption('');
    setLocation('');
    setIsDone(false);
    setUploadProgress(null);
    setErrorMessage(null);
  };

  const POPULAR_TAGS = ['photogram', 'photography', 'KotaPhoto', 'nature', 'lifestyle'];

  return (
    <div
      className="pg-mobile-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in select-none"
      onClick={() => { if (!submittingRef.current) onClose(); }}
    >
      <div
        role="dialog" aria-modal="true" aria-labelledby="pg-create-title"
        className="pg-mobile-sheet pg-create-sheet relative w-full max-w-lg bg-white border border-neutral-200 rounded-2xl overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200 bg-white">
          <h2 id="pg-create-title" className="text-base font-semibold text-neutral-900">Create photo post</h2>

          <button
            onClick={() => { if (!submittingRef.current) onClose(); }}
            disabled={isSubmitting}
            aria-label="Close create"
            className="p-1 rounded-full text-neutral-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Area */}
        <div className="pg-create-body p-5 min-h-0 flex-1 overflow-y-auto no-scrollbar">
          {errorMessage && (
            <div role="alert" className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{errorMessage}</span>
            </div>
          )}

          {isDone ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="w-16 h-16 rounded-full bg-green-500/20 text-green-400 flex items-center justify-center mb-4">
                <Check className="w-8 h-8 stroke-[2.5]" />
              </div>
              <h3 className="text-lg font-bold text-white">Photo published</h3>
              <p className="text-sm text-neutral-600 mt-1">Your photo post was published.</p>
            </div>
          ) : hasPost ? (
            <p role="status" className="rounded-xl bg-neutral-100 p-4 text-sm font-medium text-neutral-900">{postLimitMessage}</p>
          ) : previewUrls.length === 0 ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center border-2 border-dashed border-neutral-300 hover:border-emerald-700 rounded-xl p-6 py-10 text-center cursor-pointer transition-colors bg-neutral-50"
            >
              <div className="w-16 h-16 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-800 mb-4">
                <ImageIcon className="w-8 h-8" />
              </div>

              <h4 className="text-sm font-semibold text-white mb-1">
                Select photos
              </h4>
              <p className="text-sm text-neutral-600 mb-2 max-w-xs leading-relaxed">
                Choose one photo or several for a carousel. Each account can keep one photo post.
              </p>
              <span className="text-xs text-emerald-800 font-medium mb-4 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Up to 10 photos, 2 MB each · WebP, max 1080 px, ≤110 KiB per prepared photo</span>
              </span>

              <button
                type="button"
                className="px-5 min-h-11 bg-sky-700 hover:bg-sky-800 text-sm font-semibold text-white rounded-lg transition-colors cursor-pointer"
              >
                Choose photos
              </button>

              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          ) : (
            /* Photo Preview Carousel & Caption Form */
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="relative aspect-square max-h-[300px] w-full rounded-xl overflow-hidden bg-black border border-neutral-700 mx-auto">
                <Image
                  src={previewUrls[activePreviewIdx] || ''}
                  alt="Upload preview"
                  fill
                  className="object-contain"
                />

                {previewUrls.length > 1 && (
                  <>
                    {activePreviewIdx > 0 && (
                      <button
                        type="button"
                        aria-label="Previous photo"
                        onClick={() => setActivePreviewIdx((p) => p - 1)}
                        className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/70 text-white hover:bg-black transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                    )}
                    {activePreviewIdx < previewUrls.length - 1 && (
                      <button
                        type="button"
                        aria-label="Next photo"
                        onClick={() => setActivePreviewIdx((p) => p + 1)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/70 text-white hover:bg-black transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    )}
                    <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-black/70 text-[10px] text-white">
                      {activePreviewIdx + 1} / {previewUrls.length}
                    </div>
                  </>
                )}

                <button
                  type="button"
                  aria-label="Remove selected photos"
                  onClick={handleReset}
                  disabled={isSubmitting}
                  className="absolute top-2 right-2 p-1.5 rounded-full bg-black/70 text-white hover:bg-black transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {uploadProgress !== null && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-neutral-400 font-medium">
                    <span>Compressing & uploading to CDN...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-neutral-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0095f6] transition-all duration-200"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <div>
                <textarea
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  aria-label="Photo caption"
                  placeholder="Write a caption with #hashtags and @mentions..."
                  rows={2}
                  className="w-full bg-white border border-neutral-300 rounded-xl p-3 text-base text-neutral-900 placeholder-neutral-500 outline-none focus:border-[#0095f6] transition-colors resize-none"
                />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {POPULAR_TAGS.map((tag) => (
                    <button
                      type="button"
                      key={tag}
                      onClick={() => addHashtag(tag)}
                      className="text-xs px-3 py-2 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-800 cursor-pointer"
                    >
                      #{tag}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 bg-white border border-neutral-300 rounded-xl px-3 py-3">
                <MapPin className="w-4 h-4 text-neutral-400 shrink-0" />
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  aria-label="Location (optional)"
                  placeholder="Add location"
                  className="w-full bg-transparent text-base text-neutral-900 placeholder-neutral-500 outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={isSubmitting}
                  className="px-4 min-h-11 bg-neutral-100 hover:bg-neutral-200 text-sm font-semibold text-neutral-800 rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex items-center gap-1.5 px-5 min-h-11 bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-sm font-semibold text-white rounded-lg transition-colors cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Optimizing...</span>
                    </>
                  ) : (
                    <span>Publish post</span>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default CreateModal;
