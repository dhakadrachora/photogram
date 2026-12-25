'use client';

import { VerifiedBadge } from '@/components/common/VerifiedBadge';

import React, { useId, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Post } from '@/lib/types';
import { mentionMatches, insertMention } from '@/lib/weeklyActivity';
import { usePosts } from '@/context/PostsContext';
import { useAuth } from '@/context/AuthContext';
import SafetyActions from '@/components/safety/SafetyActions';
import { PostHeader } from './PostHeader';
import { PostMediaCarousel } from './PostMediaCarousel';
import { PostActions } from './PostActions';
import { Check, Smile, Trash2, Flag, EyeOff, Copy, X, Pencil } from 'lucide-react';
import { FormattedText } from '@/components/common/FormattedText';
import { EditPostModal } from '@/components/modals/EditPostModal';

interface PostCardProps {
  post: Post;
  priority?: boolean;
}

export function PostCard({ post, priority = false }: PostCardProps) {
  const { posts, toggleLike, addComment, toggleSave, deletePost } = usePosts();
  const { user, updateProfile } = useAuth();
  const router = useRouter();
  const commentInput = useRef<HTMLInputElement>(null);
  const drawerInput = useRef<HTMLInputElement>(null);
  const drawer = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement|null>(null);
  const [drawerOpen,setDrawerOpen]=useState(false);
  const drawerId=useId();

  const commentsPanelId = useId();
  const commentReturn = '/#'+encodeURIComponent(post.id);
  const [activeMediaIdx, setActiveMediaIdx] = useState(0);
  const [commentText, setCommentText] = useState('');
  const [isCommenting, setIsCommenting] = useState(false);
  const [showHeartPop, setShowHeartPop] = useState(false);
  const [lastTap, setLastTap] = useState(0);
  const [showAllComments, setShowAllComments] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const isAuthor = Boolean(user?.id && post.user_id && user.id === post.user_id);

  const handleMediaDoubleTap = () => {
    const now = Date.now();
    if (now - lastTap < 300) {
      if (!post.has_liked) {
        void handleReaction(() => toggleLike(post.id));
      }
      setShowHeartPop(true);
      setTimeout(() => setShowHeartPop(false), 850);
    }
    setLastTap(now);
  };

  const openComments = () => {
    if (!user) {
      router.push('/login?next='+encodeURIComponent(commentReturn));
      return;
    }
    if(window.matchMedia('(max-width: 639px)').matches&&drawer.current?.showModal){
      trigger.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
      drawer.current.showModal();setDrawerOpen(true);drawerInput.current?.focus({preventScroll:true});
      return;
    }
    setShowAllComments(true);
    // Focus inside the same user's tap (important for mobile keyboards). The input
    // is already mounted even when this photo has no comments.
    const input=commentInput.current;
    input?.focus({preventScroll:true});
    // Expanding the list may change the position. Do not steal focus if another
    // post or an unrelated control was selected while the layout updates.
    requestAnimationFrame(() => {
      if (input?.isConnected && document.activeElement === input) {
        input.scrollIntoView({block:'center',inline:'nearest',behavior:'auto'});
      }
    });
  };

  const closeDrawer=()=>{
    if(drawer.current?.open)drawer.current.close();
    setDrawerOpen(false);trigger.current?.focus({preventScroll:true});trigger.current=null;
  };
  const mentionOptions=mentionMatches(posts,commentText);
  const chooseMention=(username:string,ref:React.RefObject<HTMLInputElement|null>)=>{
    setCommentText(insertMention(commentText,username).slice(0,2200));ref.current?.focus();
  };
  const renderComments=()=>post.comments?.length ? post.comments.map(comment=><p key={comment.id} className="text-sm text-neutral-700 break-words"><Link href={'/profile/'+encodeURIComponent(comment.user.username)} className="mr-1.5 font-semibold text-neutral-900 hover:underline">{comment.user.username}{comment.user.is_verified===true&&<VerifiedBadge small/>}</Link><FormattedText text={comment.text}/></p>) : <p className="text-xs text-neutral-600">{post.comments_count?'Comments are not available.':'No comments yet. Start the conversation.'}</p>;
  const renderForm=(ref:React.RefObject<HTMLInputElement|null>)=><div className="space-y-1">
    <form onSubmit={handleCommentSubmit} className="flex items-center gap-2 pt-2 border-t border-neutral-300">
      <Smile aria-hidden="true" className="w-4 h-4 text-neutral-500"/>
      <input ref={ref} type="text" aria-label="Add a comment" placeholder="Add a comment..." value={commentText} maxLength={2200} onChange={e=>setCommentText(e.target.value)} className="min-w-0 flex-1 bg-transparent text-base sm:text-sm text-neutral-900 placeholder-neutral-500 outline-none py-2"/>
      {commentText.trim()&&<button type="submit" disabled={isCommenting} className="text-sm font-semibold text-sky-700 min-h-11">Post</button>}
    </form>
    {mentionOptions.length>0&&<div className="flex flex-wrap gap-1" aria-label="Suggested mentions from loaded photos">{mentionOptions.map(username=><button type="button" key={username} onClick={()=>chooseMention(username,ref)} className="min-h-11 rounded-lg border border-neutral-200 px-3 text-sm text-sky-700">@{username}</button>)}</div>}
  </div>;

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || isCommenting) return;
    setNotice(null);
    setIsCommenting(true);
    const saved = await addComment(post.id, commentText);
    setIsCommenting(false);
    if (!saved) {
      setNotice('Could not post your comment. Please try again.');
      return;
    }
    setCommentText('');
    setShowAllComments(true);
  };

  const handleReaction = async (reaction: () => Promise<boolean>) => {
    if (!(await reaction())) setNotice('Could not update this post. Please try again.');
    else setNotice(null);
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/#${post.id}`);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch {
      setNotice('Could not copy the post link.');
    }
  };

  const handleShareWhatsApp = () => {
    if (typeof window === 'undefined') return;
    const origin = window.location.origin;
    const postUrl = `${origin}/#${post.id}`;
    const cleanSnippet = post.caption ? `"${post.caption.slice(0, 80)}${post.caption.length > 80 ? '...' : ''}"` : '';
    const shareText = `Check out this photo by @${post.user.username} on PHOTOGRAM! 📸✨\n\n${cleanSnippet}\n\n👉 View on Photogram: ${postUrl}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`, '_blank');
  };

  const handleShareTelegram = () => {
    if (typeof window === 'undefined') return;
    const origin = window.location.origin;
    const postUrl = `${origin}/#${post.id}`;
    const shareText = `Check out this photo by @${post.user.username} on PHOTOGRAM! 📸✨`;
    window.open(`https://t.me/share/url?url=${encodeURIComponent(postUrl)}&text=${encodeURIComponent(shareText)}`, '_blank');
  };

  const handleDeletePost = async () => {
    if (!(await deletePost(post.id))) {
      setNotice('Could not delete this post. Please try again.');
      setIsMenuOpen(false);
      setShowDeleteConfirm(false);
      return;
    }
    if (isAuthor && (user?.posts_count ?? 0) > 0) {
      updateProfile({ posts_count: Math.max(0, (user?.posts_count ?? 1) - 1) });
    }
    setIsMenuOpen(false);
    setShowDeleteConfirm(false);
  };

  return (
    <article id={post.id} className="pg-post w-full bg-white border-y sm:border sm:rounded-xl border-neutral-200 pb-3 relative">
      <PostHeader
        user={post.user}
        location={post.location}
        onOpenMenu={() => setIsMenuOpen(true)}
      />

      <PostMediaCarousel
        media={post.media}
        activeIndex={activeMediaIdx}
        onIndexChange={setActiveMediaIdx}
        showHeartPop={showHeartPop}
        onDoubleTap={handleMediaDoubleTap}
        priority={priority}
      />

      <PostActions
        hasLiked={post.has_liked}
        hasSaved={post.has_saved}
        likesCount={post.likes_count}
        commentsCount={post.comments_count}
        onToggleLike={() => void handleReaction(() => toggleLike(post.id))}
        onToggleSave={() => void handleReaction(() => toggleSave(post.id))}
        onOpenComments={openComments}
        commentsPanelId={drawerOpen?drawerId:commentsPanelId}
        commentsOpen={showAllComments||drawerOpen}
        onShare={handleShare}
        onShareWhatsApp={handleShareWhatsApp}
      />

      {/* Caption & Comments */}
      <div className="px-4 pt-1 space-y-2 text-sm">
        {isCopied && (
          <div className="text-[11px] text-green-400 font-semibold flex items-center gap-1 py-0.5">
            <Check className="w-3.5 h-3.5" />
            <span>Link copied to clipboard!</span>
          </div>
        )}

        <div className="leading-relaxed text-white dark:text-white light:text-black">
          <Link href={`/profile/${post.user.username}`} className="font-semibold mr-1.5 hover:underline">
            {post.user.username} {post.user.is_verified === true && <VerifiedBadge small />}
          </Link>
          <FormattedText
            text={post.caption}
            className="text-neutral-200 dark:text-neutral-200 light:text-neutral-800"
          />
        </div>

        {post.comments_count > 0 && (
          <button
            type="button" aria-expanded={showAllComments} aria-controls={commentsPanelId}
            onClick={() => {if(window.matchMedia('(max-width: 639px)').matches)openComments();else setShowAllComments(prev=>!prev);}}
            className="text-neutral-500 text-[11px] hover:underline block pt-0.5"
          >
            {showAllComments
              ? 'Hide comments'
              : `View all ${post.comments_count} ${post.comments_count === 1 ? 'comment' : 'comments'}`}
          </button>
        )}

        <div id={commentsPanelId} hidden={!showAllComments} className="space-y-1 pt-1 border-t border-neutral-800/50">
            {showAllComments && renderComments()}
          </div>
        {user ? renderForm(commentInput) : <Link href={'/login?next='+encodeURIComponent(commentReturn)} className="block py-2 text-sm font-medium text-sky-700 underline">Sign in to comment</Link>}
      </div>
      {user && <dialog ref={drawer} id={drawerId} aria-label="Post comments" onClose={closeDrawer} onCancel={()=>setDrawerOpen(false)} className="fixed inset-x-0 bottom-0 top-auto m-0 w-full max-w-none max-h-[85dvh] rounded-t-2xl border-none bg-white p-0 text-neutral-900 backdrop:bg-black/50">
        <div className="flex max-h-[85dvh] flex-col">
          <header className="flex min-h-12 items-center justify-between border-b border-neutral-200 px-4"><h2 className="font-semibold">Comments</h2><button type="button" aria-label="Close comments" onClick={closeDrawer} className="grid size-11 place-items-center"><X aria-hidden="true" size={22}/></button></header>
          <div className="min-h-16 overflow-y-auto px-4 py-3 space-y-2">{renderComments()}</div>
          <div className="border-t border-neutral-200 px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">{renderForm(drawerInput)}{notice&&<p role="status" className="text-xs text-red-700">{notice}</p>}<p className="text-xs text-neutral-600">Type @username to mention a member. Suggestions come from loaded photos; no extra notification is sent.</p></div>
        </div>
      </dialog>}

      {/* Instagram Post Action Menu Modal */}
      {isMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in select-none"
          onClick={() => {
            setIsMenuOpen(false);
            setShowDeleteConfirm(false);
          }}
        >
          <div
            role="dialog" aria-modal="true" aria-label="Post options" className="pg-post-options w-full max-w-xs bg-white border border-neutral-200 rounded-2xl overflow-hidden shadow-2xl text-center divide-y divide-neutral-200"
            onClick={(e) => e.stopPropagation()}
          >
            {showDeleteConfirm ? (
              <div className="p-5 space-y-3">
                <h4 className="font-bold text-sm text-white">Delete Post?</h4>
                <p className="text-xs text-neutral-400">
                  Are you sure you want to delete this post? This cannot be undone.
                </p>
                <div className="flex gap-2 pt-2">
                  <button
                    onClick={() => setShowDeleteConfirm(false)}
                    className="flex-1 py-2 text-xs font-semibold text-white bg-neutral-700 hover:bg-neutral-600 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleDeletePost}
                    className="flex-1 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ) : (
              <>
                {isAuthor ? (
                  <>
                    <button
                      onClick={() => {
                        setIsMenuOpen(false);
                        setIsEditModalOpen(true);
                      }}
                      className="w-full py-3.5 text-xs font-bold text-[#0095f6] hover:bg-neutral-800 transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Pencil className="w-4 h-4" />
                      <span>Edit Post</span>
                    </button>
                    <button
                      onClick={() => setShowDeleteConfirm(true)}
                      className="w-full py-3.5 text-xs font-bold text-red-500 hover:bg-neutral-800 transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Delete</span>
                    </button>
                  </>
                ) : (
                  <>
                    {post.user_id && <SafetyActions target={post.user_id} username={post.user.username} post={post.id} onBlocked={()=>window.location.reload()} />}
                  </>
                )}

                <button
                  onClick={() => {
                    handleShareWhatsApp();
                    setIsMenuOpen(false);
                  }}
                  className="w-full py-3.5 text-xs font-semibold text-[#25D366] hover:bg-neutral-800 transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>Share on WhatsApp</span>
                </button>

                <button
                  onClick={() => {
                    handleShareTelegram();
                    setIsMenuOpen(false);
                  }}
                  className="w-full py-3.5 text-xs font-semibold text-[#229ED9] hover:bg-neutral-800 transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>Share on Telegram</span>
                </button>

                <button
                  onClick={() => {
                    handleShare();
                    setIsMenuOpen(false);
                  }}
                  className="w-full py-3.5 text-xs text-neutral-300 hover:bg-neutral-800 transition-colors cursor-pointer"
                >
                  Copy link
                </button>

                <button
                  onClick={() => setIsMenuOpen(false)}
                  className="w-full py-3.5 text-xs text-neutral-400 hover:bg-neutral-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Edit Post Modal (Author Only) */}
      {isAuthor && isEditModalOpen && (
        <EditPostModal
          post={post}
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
        />
      )}

      {notice && (
        <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-neutral-900 border border-neutral-700 text-white text-xs px-3 py-1.5 rounded-full shadow-lg z-20 animate-in fade-in">
          {notice}
        </div>
      )}
    </article>
  );
}

export default PostCard;
