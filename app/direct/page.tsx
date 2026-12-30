'use client';

import { VerifiedBadge } from '@/components/common/VerifiedBadge';
import { isDiscoverableProfile } from '@/lib/discovery';
import { suggestedProfiles } from '@/lib/suggestedProfiles';
import { usePeopleSearch } from '@/hooks/usePeopleSearch';

import React, { Suspense, useState, useRef, useEffect, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { Conversation, Message } from '@/lib/types';
import {
  Send,
  Image as ImageIcon,
  Heart,
  Info,
  SquarePen,
  Search,
  ArrowLeft,
  X,
  UserCheck,
  UserPlus,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import Image from 'next/image';
import { DirectAttachment } from '@/components/common/DirectAttachment';
import { getOrCreateDeviceKeyPair, decryptTextMessage } from '@/lib/crypto';
import { sendDirectMessage } from '@/lib/direct-messages';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { exactUsernameFilter } from '@/lib/username';

interface DirectContact {
  id: string;
  username: string;
  full_name: string;
  avatar_url: string;
  is_verified?: boolean;
}

function DirectInbox() {
  const { user } = useAuth();
  const viewerId = user?.id;
  const params = useSearchParams();
  const targetUserId = params.get('user');
  const targetUsername = params.get('username');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [inboxStatus,setInboxStatus] = useState<'loading'|'ready'|'error'>('loading');
  const [inboxAttempt, retryInbox] = useState(0);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const targetRequest = useRef(0);
  const selectConversation = (id: string | null) => {
    ++targetRequest.current;
    setActiveConvId(id);
  };
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const messageText = activeConvId ? drafts[activeConvId] ?? '' : '';
  const [searchQuery, setSearchQuery] = useState('');
  const [messagesHistory, setMessagesHistory] = useState<Record<string, Message[]>>({});
  const [isNewMessageModalOpen, setIsNewMessageModalOpen] = useState(false);
  const [contactSearch, setContactSearch] = useState('');
  const [realContacts, setRealContacts] = useState<DirectContact[]>([]);
  const { people: searchedContacts, pending: contactsLoading, failed: contactsFailed } = usePeopleSearch(isNewMessageModalOpen ? contactSearch : '');
  const [userNote, setUserNote] = useState<string>('');
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [noteInput, setNoteInput] = useState('');

  const liveConversationIds = useRef(new Set<string>());
  useEffect(() => {
    liveConversationIds.current = new Set(conversations.map((conversation) => conversation.id));
  }, [conversations]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatMediaInputRef = useRef<HTMLInputElement>(null);

  // Suggest completed member profiles; explicit deep links remain independent.
  useEffect(() => {
    if (!isNewMessageModalOpen || !user?.id) return;
    const controller = new AbortController();
    const fetchRealContacts = async () => {
      const list: DirectContact[] = [];

      if (isSupabaseConfigured()) {
        try {
          const { data } = await suggestedProfiles(user.id).limit(50).abortSignal(controller.signal);
          if (data) {
            data.forEach(p => {
              if (isDiscoverableProfile(p)) {
                list.push({
                  id: p.id,
                  username: p.username,
                  full_name: p.full_name || p.username,
                  avatar_url: p.avatar_url || '',
                  is_verified: !!p.is_verified,
                });
              }
            });
          }
        } catch {}
      }

      const currentLower = user?.username?.toLowerCase();
      const unique = list
        .filter((c) => c.username && c.username.toLowerCase() !== currentLower)
        .filter((v, idx, arr) => arr.findIndex((t) => t.username.toLowerCase() === v.username.toLowerCase()) === idx);

      if (!controller.signal.aborted) setRealContacts(unique);
    };

    void fetchRealContacts();
    return () => controller.abort();
  }, [user?.id, user?.username, isNewMessageModalOpen]);

  // Re-resolve deep links even when navigation changes only the query string.
  // Hide the old conversation while loading so a stale recipient cannot receive
  // a message intended for the newly requested person.
  useEffect(() => {
    const requestId = ++targetRequest.current;
    setActiveConvId(null);
    if (!viewerId || !isSupabaseConfigured() || (!targetUsername && !targetUserId)) return;
    const controller = new AbortController();
    const setupConversation = async () => {
      try {
        let query = supabase.from('profiles').select('id, username, full_name, avatar_url, is_verified, bio');
        if (targetUsername) query = query.filter('username', ...exactUsernameFilter(targetUsername));
        else if (targetUserId) query = query.eq('id', targetUserId);
        const { data, error } = await query.abortSignal(controller.signal).maybeSingle();
        if (controller.signal.aborted || requestId !== targetRequest.current || error || !data || data.id === viewerId || (targetUserId && targetUserId !== data.id)) return;
        const id = 'conv_' + data.id;
        const resolvedUser = {
          id: data.id, username: data.username, full_name: data.full_name || data.username,
          avatar_url: data.avatar_url || '', is_verified: !!data.is_verified, bio: data.bio || '',
          posts_count: 0, followers_count: 0, following_count: 0,
        };
        setConversations(prev => prev.some(c => c.id === id) ? prev : [{ id, user: resolvedUser, unread_count: 0 }, ...prev]);
        setActiveConvId(id);
      } catch { /* Invalid or unavailable recipient must not reuse the previous chat. */ }
    };
    void setupConversation();
    return () => controller.abort();
  }, [viewerId, targetUserId, targetUsername]);

  // Load real conversations and messages history for the current user
  useEffect(() => {
    if (!viewerId) return;
    try {
      const userKey = viewerId;
      setConversations([]);
      setActiveConvId(null);
      setMessagesHistory({});
      const savedNote = localStorage.getItem(`photogram_note_${userKey}`);
      if (savedNote) {
        setUserNote(savedNote);
      } else {
        setUserNote('');
      }
    } catch (e) {
      setConversations([]);
      setActiveConvId(null);
      setMessagesHistory({});
    }
  }, [viewerId]);

  // Live Supabase Realtime Messaging Listener (Zero-Knowledge DMs)
  useEffect(() => {
    if (!user?.id || !isSupabaseConfigured() || user.id === 'usr_me') return;

    let disposed = false;
    const controller = new AbortController();
    setInboxStatus("loading");
    const fetchLiveMessages = async () => {
      const request = new AbortController();
      const abort = () => request.abort();
      controller.signal.addEventListener('abort', abort, {once:true});
      const timeout = window.setTimeout(abort, 18000);
      try {
        const { data, error } = await supabase
          .from('messages')
          .select(`
            id,
            sender_id,
            receiver_id,
            encrypted_text,
            iv,
            media_url,
            media_path,
            is_read,
            created_at
          `)
          .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
          .order('created_at', { ascending: false })
          .abortSignal(request.signal);
        if (error) throw error;
        if (disposed) return;

        if (data && data.length > 0) {
          data.reverse();
          // Fetch conversation partners in parallel with local message decryption.
          const partnerIds = [...new Set(data.map(row => row.sender_id === user.id ? row.receiver_id : row.sender_id))];
          const partnerRequest = supabase.from('profiles')
            .select('id, username, full_name, avatar_url, is_verified, bio')
            .in('id', partnerIds).abortSignal(request.signal).then(result=>result, error=>({data:null,error}));
          const myKeys = await getOrCreateDeviceKeyPair(user.id);
          const newHistory: Record<string, Message[]> = {};

          const decrypted: string[] = [];
          for (let start = 0; start < data.length; start += 16) {
            if (disposed) return;
            decrypted.push(...await Promise.all(data.slice(start, start + 16).map(row => decryptTextMessage(row.encrypted_text, row.iv, myKeys, row.sender_id === user.id))));
          }
          for (const [index, row] of (data as any[]).entries()) {
            const plainText = decrypted[index];

            const otherUserId = row.sender_id === user.id ? row.receiver_id : row.sender_id;
            const convId = `conv_${otherUserId}`;

            const msg: Message = {
              id: row.id,
              sender_id: row.sender_id,
              receiver_id: row.receiver_id,
              text: plainText,
              media_path: row.media_path,
              has_legacy_attachment: Boolean(row.media_url),
              created_at: row.created_at,
              is_read: !!row.is_read,
            };

            if (!newHistory[convId]) newHistory[convId] = [];
            newHistory[convId].push(msg);
          }

          if (!disposed && Object.keys(newHistory).length > 0) {
            setMessagesHistory((prev) => {
              const next = { ...prev };
              for (const [id, messages] of Object.entries(newHistory)) {
                const seen = new Set(messages.map((message) => message.id));
                next[id] = [...messages, ...(prev[id] || []).filter((message) => !seen.has(message.id))];
              }
              return next;
            });

            // Ensure every remote conversation partner appears in conversations list
            if (partnerIds.length > 0) {
              const { data: partnerProfiles, error: partnerError } = await partnerRequest;
              if (partnerError) throw partnerError;

              if (partnerProfiles && !disposed) {
                setConversations((prev) => {
                  const next = [...prev];
                  for (const prof of partnerProfiles as any[]) {
                    const cid = `conv_${prof.id}`;
                    const msgs = newHistory[cid] || [];
                    const lastMsg = msgs[msgs.length - 1];
                    const index = next.findIndex(c=>c.id===cid);
                    if (index >= 0 && lastMsg && (!next[index].last_message || next[index].last_message!.created_at < lastMsg.created_at)) {
                      next[index] = {...next[index],last_message:lastMsg,unread_count:msgs.filter(m=>m.receiver_id===user.id&&!m.is_read).length};
                    } else if (index < 0) {
                      next.unshift({
                        id: cid,
                        user: {
                          id: prof.id,
                          username: prof.username,
                          full_name: prof.full_name || prof.username,
                          avatar_url: prof.avatar_url || '',
                          is_verified: !!prof.is_verified,
                          bio: prof.bio || '',
                          posts_count: 0,
                          followers_count: 0,
                          following_count: 0,
                        },
                        last_message: lastMsg,
                        unread_count: msgs.filter((message) => message.receiver_id === user.id && !message.is_read).length,
                      });
                    }
                  }
                  return next;
                });
              }
            }
          }
        }
        if (!disposed) setInboxStatus('ready');
      } catch (err) {
        if (disposed || controller.signal.aborted) return;
        setInboxStatus('error');
        console.warn('Could not fetch live Supabase messages:', err);
      } finally {
        window.clearTimeout(timeout);
        controller.signal.removeEventListener('abort', abort);
      }
    };

    fetchLiveMessages();

    const channel = supabase
      .channel(`direct_dms_${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${user.id}`,
        },
        async (payload) => {
          const newRow = payload.new as any;
          if (!newRow) return;

          const myKeys = await getOrCreateDeviceKeyPair(user.id);
          const plainText = await decryptTextMessage(newRow.encrypted_text, newRow.iv, myKeys, false);

          if (disposed) return;
          const incomingMsg: Message = {
            id: newRow.id,
            sender_id: newRow.sender_id,
            receiver_id: newRow.receiver_id,
            text: plainText,
            media_path: newRow.media_path,
            has_legacy_attachment: Boolean(newRow.media_url),
            created_at: newRow.created_at,
            is_read: false,
          };

          const convId = `conv_${newRow.sender_id}`;
          setMessagesHistory((prev) => {
            const messages = prev[convId] || [];
            return messages.some((message) => message.id === incomingMsg.id)
              ? prev
              : { ...prev, [convId]: [...messages, incomingMsg] };
          });
          setConversations((previous) => previous.map((conversation) =>
            conversation.id === convId
              ? { ...conversation, last_message: incomingMsg, unread_count: conversation.unread_count + 1 }
              : conversation
          ));
          if (!liveConversationIds.current.has(convId)) void fetchLiveMessages();
        }
      )
      .subscribe();

    return () => {
      disposed = true;
      controller.abort();
      void supabase.removeChannel(channel);
    };
  }, [user?.id, inboxAttempt]);

  const activeConv = conversations.find((c) => c.id === activeConvId);
  const activeMessages = useMemo(() => {
    return activeConvId ? messagesHistory[activeConvId] || [] : [];
  }, [activeConvId, messagesHistory]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages]);

  useEffect(() => {
    if (!activeConvId || !user?.id) return;
    const unread = activeMessages.filter(m => m.receiver_id === user.id && !m.is_read).map(m=>m.id);
    if (!unread.length) return;
    const markRead = async () => {
      if (document.hidden) return;
      for (let start=0; start<unread.length; start+=80) {
        const ids=unread.slice(start,start+80);
        const {error}=await supabase.from('messages').update({is_read:true}).eq('receiver_id',user.id).in('id',ids);
        if (error) return;
      }
      const seen = new Set(unread);
      setMessagesHistory(prev=>({...prev,[activeConvId]:(prev[activeConvId]||[]).map(m=>seen.has(m.id)?{...m,is_read:true}:m)}));
      setConversations(prev=>prev.map(c=>c.id===activeConvId?{...c,unread_count:Math.max(0,c.unread_count-unread.length)}:c));
    };
    const timer=window.setTimeout(markRead,250);
    document.addEventListener('visibilitychange',markRead);
    return ()=>{window.clearTimeout(timer);document.removeEventListener('visibilitychange',markRead);};
  },[activeConvId,activeMessages,user?.id]);

  const handleStartConversation = (targetUser: DirectContact) => {
    const existing = conversations.find((c) => c.user.username === targetUser.username);
    if (existing) {
      selectConversation(existing.id);
      setIsNewMessageModalOpen(false);
      return;
    }

    const newConvId = `conv_${targetUser.id}`;
    const newConversation: Conversation = {
      id: newConvId,
      user: {
        id: targetUser.id,
        username: targetUser.username,
        full_name: targetUser.full_name,
        avatar_url: targetUser.avatar_url,
        is_verified: targetUser.is_verified,
        bio: '',
        posts_count: 0,
        followers_count: 0,
        following_count: 0,
      },
      unread_count: 0,
    };

    const updatedConvs = [newConversation, ...conversations];
    setConversations(updatedConvs);
    selectConversation(newConvId);
    setIsNewMessageModalOpen(false);
  };

  const sendingMessage = useRef(false);
  const [messageErrors, setMessageErrors] = useState<Record<string, string>>({});
  const messageError = activeConvId ? messageErrors[activeConvId] ?? '' : '';

  const handleSendMessage = async (textToSend?: string, photo?: File) => {
    const text = (textToSend ?? messageText).trim();
    const receiverId = activeConv?.user.id;
    if ((!text && !photo) || !activeConvId) return;
    const conversationId = activeConvId;
    const setMessageError = (value: string) => setMessageErrors(previous => ({...previous, [conversationId]: value}));
    if (sendingMessage.current) {
      if (photo) setMessageError('Wait for the previous message before sending a photo.');
      return;
    }
    if (!isSupabaseConfigured() || !user?.id || !receiverId) {
      setMessageError('Messaging is unavailable. Sign in again and retry.');
      return;
    }

    sendingMessage.current = true;
    setMessageError('');
    try {
      if (photo) throw new Error("Only profile DP uploads are supported.");
      const mediaPath = undefined;
      const data = await sendDirectMessage(user.id, receiverId, text, mediaPath);

      const newMessage: Message = {
        id: data.id,
        sender_id: user.id,
        receiver_id: receiverId,
        text,
        media_path: mediaPath,
        created_at: data.created_at,
        is_read: false,
      };
      setMessagesHistory((previous) => ({
        ...previous,
        [conversationId]: [...(previous[conversationId] || []), newMessage],
      }));
      setConversations((previous) => previous.map((conversation) =>
        conversation.id === conversationId
          ? { ...conversation, last_message: newMessage, unread_count: 0 }
          : conversation
      ));
      if (textToSend === undefined) {
        setDrafts(previous => previous[conversationId]?.trim() === text ? {...previous, [conversationId]: ''} : previous);
      }
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : 'Message could not be sent. Please try again.');
    } finally {
      sendingMessage.current = false;
    }
  };

  const handleSendHeart = () => {
    handleSendMessage('❤️');
  };

  const handleSendChatPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void handleSendMessage('📷 Photo', file);
  };

  const filteredConversations = conversations.filter(
    (c) =>
      c.user.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.user.full_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const searchingContacts = !!contactSearch.trim();
  const filteredContacts = (searchingContacts ? searchedContacts : realContacts).filter(contact => contact.id !== user?.id);

  const inboxEmpty = conversations.length === 0;

  return (
    <div className="pg-page-frame pg-chat-frame md:py-4">
    <div data-thread-open={Boolean(activeConvId)} className="pg-chat pg-direct w-full border-0 md:border md:border-neutral-800 rounded-none md:rounded-xl overflow-hidden flex bg-black select-none">
      {/* Left Sidebar: Conversations List */}
      <div
        className={`pg-thread-list w-full shrink-0 flex flex-col ${inboxEmpty ? '' : 'md:w-[350px] border-r border-neutral-800'} ${
          activeConvId ? 'hidden md:flex' : 'flex'
        }`}
      >
        {/* Header */}
        <div className="p-4 border-b border-neutral-800 flex items-center justify-between">
          <div className="min-w-0 flex flex-col gap-0.5">
            <h1 className="text-xl font-bold text-neutral-900">Inbox</h1>
            <span className="font-medium text-sm text-neutral-600">
              {user?.username || 'user'} {user?.is_verified === true && <VerifiedBadge small />}
            </span>
          </div>
          {!inboxEmpty && <button
            type="button" onClick={() => setIsNewMessageModalOpen(true)}
            className="p-1.5 hover:bg-neutral-800 rounded-full text-white cursor-pointer"
            aria-label="New message" title="New message"
          >
            <SquarePen className="w-5 h-5" />
          </button>}
        </div>

        {/* Note bubble with 24h Interactive Note */}
        <div className="p-3 border-b border-neutral-800 flex items-center gap-4 overflow-x-auto no-scrollbar">
          <div
            onClick={() => {
              setNoteInput(userNote);
              setIsNoteModalOpen(true);
            }}
            className="flex flex-col items-center shrink-0 cursor-pointer group"
          >
            <div className="relative">
              {/* Floating Note Thought Bubble */}
              {userNote ? (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-neutral-800 border border-neutral-700 text-[10px] px-2 py-0.5 rounded-xl text-white shadow-lg whitespace-nowrap max-w-[85px] truncate z-10 animate-in fade-in">
                  {userNote}
                </div>
              ) : (
                <div className="absolute -top-1 -right-1 bg-neutral-800 border border-neutral-700 text-[10px] px-1.5 py-0.5 rounded-full text-neutral-300">
                  💭
                </div>
              )}

              <div className="w-12 h-12 rounded-full overflow-hidden border border-neutral-700 bg-neutral-900 group-hover:scale-105 transition-transform">
                <Image
                  src={user?.avatar_url || '/avatar-default.svg'}
                  alt="Your note"
                  width={48}
                  height={48}
                  className="object-cover"
                />
              </div>
            </div>
            <span className="text-[10px] text-neutral-400 mt-1">
              {userNote ? 'Your note' : 'Share a thought'}
            </span>
          </div>

          {conversations.map((c) => (
            <div
              key={c.id}
              className="flex flex-col items-center shrink-0 cursor-pointer"
              onClick={() => selectConversation(c.id)}
            >
              <div className="w-12 h-12 rounded-full overflow-hidden border border-neutral-700">
                <Image
                  src={c.user.avatar_url || '/avatar-default.svg'}
                  alt={c.user.username}
                  width={48}
                  height={48}
                  className="object-cover"
                />
              </div>
              <span className="text-[10px] text-neutral-400 mt-1 flex max-w-[72px] items-center gap-1"><span className="min-w-0 truncate">{c.user.username}</span>{c.user.is_verified === true && <VerifiedBadge small />}</span>
            </div>
          ))}
        </div>

        {/* Search Bar */}
        <div className="p-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
            <input
              type="text"
              placeholder="Search messages..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-neutral-900 border border-neutral-800 text-xs text-white pl-9 pr-3 py-2 rounded-xl outline-none focus:border-neutral-700"
            />
          </div>
        </div>

        {/* Threads List or Clean Empty State */}
        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar divide-y divide-neutral-900 flex flex-col">
          <div className="px-4 py-1 text-xs font-semibold text-neutral-400 flex items-center justify-between">
            <span>Messages</span>
          </div>

          {filteredConversations.length > 0 ? (
            filteredConversations.map((conv) => {
              const isSelected = conv.id === activeConvId;
              return (
                <div
                  key={conv.id}
                  onClick={() => selectConversation(conv.id)}
                  className={`flex items-center gap-3 p-3.5 cursor-pointer transition-colors ${
                    isSelected ? 'bg-neutral-800/60' : 'hover:bg-neutral-900'
                  }`}
                >
                  <div className="relative w-12 h-12 rounded-full overflow-hidden shrink-0 border border-neutral-800">
                    <Image
                      src={conv.user.avatar_url || '/avatar-default.svg'}
                      alt={conv.user.username}
                      fill
                      sizes="48px"
                      className="object-cover"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="flex min-w-0 items-center gap-1 font-semibold text-xs text-white"><span className="truncate">{conv.user.username}</span>{conv.user.is_verified === true && <VerifiedBadge small />}</span>
                      <span suppressHydrationWarning className="text-[10px] text-neutral-500">
                        {conv.last_message
                          ? new Date(conv.last_message.created_at).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : ''}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-400 truncate mt-0.5">
                      {conv.last_message?.text || 'Direct message thread'}
                    </p>
                  </div>

                  {conv.unread_count > 0 && (
                    <div className="w-2 h-2 rounded-full bg-[#0095f6] shrink-0" />
                  )}
                </div>
              );
            })
          ) : inboxEmpty && inboxStatus !== 'ready' ? (
            <div role="status" className="flex flex-1 flex-col items-center justify-center p-6 text-center text-neutral-600">
              <p>{inboxStatus === 'loading' ? 'Loading conversations…' : 'Could not load conversations.'}</p>
              {inboxStatus === 'error' && <button type="button" className="pg-secondary-action mt-3" onClick={()=>retryInbox(n=>n+1)}>Retry</button>}
            </div>
          ) : inboxEmpty ? (
            <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
              <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-800"><Send className="size-6" aria-hidden="true" /></span>
              <p className="text-lg font-semibold text-neutral-900">No messages yet</p>
              <p className="mt-1 max-w-xs text-sm text-neutral-600">Start a private conversation and share messages with a friend.</p>
              <button
                type="button" onClick={() => setIsNewMessageModalOpen(true)}
                className="pg-form-submit mt-4 min-h-11 rounded-xl bg-emerald-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
              >
                New message
              </button>
            </div>
          ) : (
            <p className="p-6 text-center text-sm text-neutral-600">No matching conversations.</p>
          )}
        </div>
      </div>

      {/* Right Chat Column */}
      {!inboxEmpty && <div
        className={`pg-thread-detail flex-1 min-w-0 min-h-0 flex flex-col bg-black ${
          !activeConvId ? 'hidden md:flex' : 'flex'
        }`}
      >
        {activeConv ? (
          <>
            {/* Chat Header */}
            <div className="p-3.5 border-b border-neutral-800 flex items-center justify-between">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <button
                  onClick={() => selectConversation(null)}
                  aria-label="Back to conversations" className="pg-thread-back shrink-0 md:hidden p-2 text-neutral-400 hover:text-white"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="w-9 h-9 rounded-full overflow-hidden border border-neutral-700 shrink-0">
                  <Image
                    src={activeConv.user.avatar_url || '/avatar-default.svg'}
                    alt={activeConv.user.username}
                    width={36}
                    height={36}
                    className="object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <span className="min-w-0 max-w-full truncate font-semibold text-xs text-white">
                      {activeConv.user.full_name || activeConv.user.username}
                    </span>
                    {activeConv.user.is_verified && (
                      <VerifiedBadge small />
                    )}
                    <span className="inline-flex items-center gap-1 text-[9px] text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-1.5 py-0.5 rounded-full font-semibold">
                      <Lock className="w-2.5 h-2.5" />
                      Encrypted text
                    </span>
                  </div>
                  <span className="block truncate text-[10px] text-neutral-400">@{activeConv.user.username}</span>
                </div>
              </div>

              <Link href={`/profile/${encodeURIComponent(activeConv.user.username)}`} aria-label="View profile" className="grid size-11 shrink-0 place-items-center rounded-full text-neutral-300 hover:bg-neutral-800">
                <Info className="w-5 h-5" />
              </Link>
            </div>

            {/* Messages Scroll Area */}
            <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4 space-y-3">
              {/* Profile Card at Top of Thread */}
              <div className="flex flex-col items-center py-6 border-b border-neutral-900 mb-4">
                <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-neutral-800 mb-2">
                  <Image
                    src={activeConv.user.avatar_url || '/avatar-default.svg'}
                    alt={activeConv.user.username}
                    width={64}
                    height={64}
                    className="object-cover"
                  />
                </div>
                <span className="max-w-full text-center [overflow-wrap:anywhere] font-bold text-sm text-white">{activeConv.user.full_name || activeConv.user.username} {activeConv.user.is_verified === true && <VerifiedBadge small />}</span>
                <span className="max-w-full text-center [overflow-wrap:anywhere] text-xs text-neutral-400">@{activeConv.user.username} • Photogram</span>
              </div>

              {activeMessages.map((msg) => {
                const isMe = msg.sender_id === (user?.id || 'usr_me');
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[75%] rounded-2xl overflow-hidden text-xs leading-relaxed ${
                        isMe
                          ? 'bg-[#0095f6] text-white rounded-br-xs'
                          : 'bg-neutral-800 text-neutral-100 rounded-bl-xs'
                      }`}
                    >
                      {user?.id && msg.media_path && (msg.sender_id === user.id || msg.receiver_id === user.id) ? (
                        <DirectAttachment key={`${user.id}:${msg.media_path}`} path={msg.media_path} />
                      ) : msg.has_legacy_attachment && (
                        <p className="px-3.5 py-2">Older attachment unavailable. Photo uploads are no longer available.</p>
                      )}
                      {msg.text && <p className="px-3.5 py-2 whitespace-pre-wrap [overflow-wrap:anywhere]">{msg.text}</p>}
                    </div>
                    <span suppressHydrationWarning className="text-[9px] text-neutral-500 mt-1 px-1">
                      {new Date(msg.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {messageError && <p role="alert" className="px-4 py-2 text-sm text-rose-300">{messageError}</p>}
            {/* Message Input Bar */}
            <div className="p-3 border-t border-neutral-800">
              <div className="flex items-center gap-2 bg-neutral-900 border border-neutral-800 rounded-full px-3.5 py-2 focus-within:border-neutral-600 transition-colors">
                <input
                  type="text"
                  placeholder="Message..."
                  value={messageText}
                  onChange={(e) => { const value = e.target.value; if (activeConvId) setDrafts(previous => ({...previous, [activeConvId]: value})); }}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && !e.repeat) void handleSendMessage(); }}
                  className="min-w-0 flex-1 bg-transparent text-base text-white outline-none"
                />
                {messageText.trim() ? (
                  <button
                    onClick={() => handleSendMessage()}
                    className="min-h-11 min-w-11 text-sm font-semibold text-[#0095f6] hover:text-sky-400 px-1 cursor-pointer"
                  >
                    Send
                  </button>
                ) : (
                  <div className="flex items-center gap-2 text-neutral-400">
                    <button onClick={handleSendHeart} className="grid size-11 shrink-0 place-items-center hover:text-red-500 cursor-pointer" aria-label="Send heart" title="Send Heart">
                      <Heart className="w-5 h-5 fill-none text-white hover:fill-red-500 hover:text-red-500" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          /* Official 1:1 Instagram Direct Empty Screen */
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <div className="w-24 h-24 rounded-full border-2 border-white flex items-center justify-center mb-4">
              <Send className="w-12 h-12 text-white -rotate-12 translate-x-1" />
            </div>
            <h2 className="text-xl font-semibold text-white">Your messages</h2>
            <p className="text-xs text-neutral-400 max-w-xs mt-1.5 leading-relaxed">
              Send private messages to a friend or creator.
            </p>

          </div>
        )}
      </div>}

      {/* New Message / Select Contact Modal */}
      {isNewMessageModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in"
          onClick={() => setIsNewMessageModalOpen(false)}
        >
          <div
            role="dialog" aria-modal="true" aria-label="New message" className="pg-compose-dialog w-full max-w-md bg-[#262626] border border-neutral-700 rounded-2xl overflow-hidden shadow-2xl text-white"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between p-4 border-b border-neutral-700">
              <h3 className="font-semibold text-sm">New message</h3>
              <button
                aria-label="Close new message" onClick={() => setIsNewMessageModalOpen(false)}
                className="p-1 rounded-full text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* To: Search input */}
            <div className="p-3 border-b border-neutral-700 flex items-center gap-2">
              <span className="text-xs font-semibold text-white">To:</span>
              <input
                type="text"
                placeholder="Search..."
                value={contactSearch}
                onChange={(e) => setContactSearch(e.target.value)}
                className="flex-1 bg-transparent text-xs text-white outline-none placeholder:text-neutral-500"
                autoFocus
              />
            </div>

            {/* Suggested Contacts List */}
            <div className="max-h-80 overflow-y-auto divide-y divide-neutral-800 p-2">
              <div className="px-3 py-2 text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                {searchingContacts ? 'Search results' : 'Suggested people'}
              </div>
              {searchingContacts && (contactsLoading || contactsFailed) ? (
                <p className="p-4 text-xs text-neutral-600" role="status">{contactsLoading ? 'Searching people…' : 'Search could not load. Try again.'}</p>
              ) : filteredContacts.length === 0 ? (
                <div className="py-8 px-4 text-center">
                  <p className="text-xs text-neutral-700 font-semibold">{searchingContacts ? 'No matching people' : 'No suggestions yet'}</p>
                  <p className="text-[11px] text-neutral-500 mt-1">Try searching for a name or username.</p>
                </div>
              ) : (
                filteredContacts.map((contact) => (
                  <div
                    key={contact.id}
                    onClick={() => handleStartConversation(contact)}
                    className="flex items-center justify-between p-3 rounded-xl hover:bg-neutral-800 cursor-pointer transition-colors"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="relative w-11 h-11 rounded-full overflow-hidden bg-neutral-800 shrink-0">
                        {contact.avatar_url ? (
                          <Image
                            src={contact.avatar_url}
                            alt={contact.username}
                            fill
                            sizes="44px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-neutral-800 text-white font-semibold text-xs">
                            {contact.username[0]?.toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <span className="truncate font-semibold text-xs text-white">
                            {contact.username}
                          </span>
                          {contact.is_verified && (
                            <VerifiedBadge small />
                          )}
                        </div>
                        <p className="truncate text-[11px] text-neutral-400">{contact.full_name}</p>
                      </div>
                    </div>

                    <button type="button" className="min-h-11 min-w-11 shrink-0 text-xs font-semibold text-[#0095f6] hover:text-sky-400">
                      Chat
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 24-Hour Note Editor Modal */}
      {isNoteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in"
          onClick={() => setIsNoteModalOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-[#262626] border border-neutral-700 rounded-2xl p-5 shadow-2xl text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-700">
              <h3 className="font-semibold text-sm">New Note</h3>
              <button
                onClick={() => setIsNoteModalOpen(false)}
                className="p-1 rounded-full text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="relative w-12 h-12 rounded-full overflow-hidden bg-neutral-800 border border-neutral-700 shrink-0">
                  <Image
                    src={user?.avatar_url || '/avatar-default.svg'}
                    alt="User"
                    fill
                    sizes="48px"
                    className="object-cover"
                  />
                </div>
                <div className="flex-1">
                  <input
                    type="text"
                    maxLength={60}
                    placeholder="Share a thought (up to 60 chars)..."
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    autoFocus
                    className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#0095f6]"
                  />
                  <div className="flex justify-between text-[10px] text-neutral-500 mt-1 px-1">
                    <span>Visible for 24 hours to followers</span>
                    <span>{noteInput.length}/60</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t border-neutral-700">
              {userNote && (
                <button
                  type="button"
                  onClick={() => {
                    setUserNote('');
                    setIsNoteModalOpen(false);
                    if (user) {
                      localStorage.removeItem(`photogram_note_${user.id || user.username}`);
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl border border-rose-500/30 text-rose-400 text-xs font-semibold hover:bg-rose-500/10 cursor-pointer"
                >
                  Delete note
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setUserNote(noteInput.trim());
                  setIsNoteModalOpen(false);
                  if (user) {
                    localStorage.setItem(`photogram_note_${user.id || user.username}`, noteInput.trim());
                  }
                }}
                disabled={!noteInput.trim()}
                className="pg-form-submit flex-1 py-1.5 rounded-xl bg-[#0095f6] hover:bg-[#1877f2] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
              >
                Share
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </div>
  );
}

// Remount the private inbox when signing in as a different account. No drafts,
// errors or conversation data can remain in the next account's UI.
function DirectRoute() {
  const { user } = useAuth();
  return <DirectInbox key={user?.id || 'anonymous'} />;
}

export default function DirectPage() {
  return <Suspense fallback={<div className="pg-page-frame p-6" role="status">Opening messages…</div>}><DirectRoute /></Suspense>;
}
