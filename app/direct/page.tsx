'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Conversation, Message } from '@/lib/types';
import {
  Send,
  Image as ImageIcon,
  Heart,
  Smile,
  Phone,
  Video,
  Info,
  ChevronDown,
  SquarePen,
  Search,
  ArrowLeft,
  Mic,
  X,
  UserCheck,
  UserPlus,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import Image from 'next/image';
import { uploadToCloudinary } from '@/lib/cloudinary';
import { getUploadPermissions, checkUploadPermission } from '@/lib/uploadPermissions';
import { getOrCreateDeviceKeyPair, encryptTextMessage, decryptTextMessage } from '@/lib/crypto';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

interface DirectContact {
  id: string;
  username: string;
  full_name: string;
  avatar_url: string;
  is_verified?: boolean;
}

export default function DirectPage() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messageText, setMessageText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [messagesHistory, setMessagesHistory] = useState<Record<string, Message[]>>({});
  const [isNewMessageModalOpen, setIsNewMessageModalOpen] = useState(false);
  const [contactSearch, setContactSearch] = useState('');
  const [realContacts, setRealContacts] = useState<DirectContact[]>([]);
  const [userNote, setUserNote] = useState<string>('');
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [noteInput, setNoteInput] = useState('');

  const liveConversationIds = useRef(new Set<string>());
  useEffect(() => {
    liveConversationIds.current = new Set(conversations.map((conversation) => conversation.id));
  }, [conversations]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatMediaInputRef = useRef<HTMLInputElement>(null);

  // Fetch real registered profiles (Zero Fake Accounts)
  useEffect(() => {
    const fetchRealContacts = async () => {
      const list: DirectContact[] = [];

      if (isSupabaseConfigured()) {
        try {
          const { data } = await supabase
            .from('profiles')
            .select('id, username, full_name, avatar_url, is_verified')
            .order('created_at', { ascending: false })
            .limit(50);
          if (data) {
            data.forEach((p: any) => {
              if (p.username) {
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

      setRealContacts(unique);
    };

    fetchRealContacts();
  }, [user?.username, isNewMessageModalOpen]);

  // Direct Message Navigation: Auto-select/create conversation from URL (?user=... or ?username=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const targetUserId = params.get('user');
    let targetUsername = params.get('username');

    if (!targetUsername && !targetUserId) return;

    const setupConversation = async () => {
      let resolvedUser = {
        id: targetUserId || '',
        username: targetUsername || '',
        full_name: targetUsername || 'User',
        avatar_url: '',
        is_verified: false,
        bio: '',
      };

      if (isSupabaseConfigured()) {
        try {
          let query = supabase.from('profiles').select('id, username, full_name, avatar_url, is_verified, bio');
          if (targetUsername) {
            query = query.ilike('username', targetUsername);
          } else if (targetUserId) {
            query = query.eq('id', targetUserId);
          }
          const { data } = await query.maybeSingle();
          if (data) {
            resolvedUser = {
              id: data.id,
              username: data.username,
              full_name: data.full_name || data.username,
              avatar_url: data.avatar_url || '',
              is_verified: !!data.is_verified,
              bio: data.bio || '',
            };
            targetUsername = data.username;
          }
        } catch {}
      }

      const lookupName = targetUsername || resolvedUser.username;
      const existing = conversations.find(
        (c) =>
          (lookupName && c.user.username.toLowerCase() === lookupName.toLowerCase()) ||
          (targetUserId && c.user.id === targetUserId)
      );

      if (existing) {
        setActiveConvId(existing.id);
      } else {
        const convId = `conv_${resolvedUser.id || lookupName}`;
        const initialMsg: Message = {
          id: `msg_init_${Date.now()}`,
          sender_id: user?.id || 'usr_me',
          receiver_id: resolvedUser.id,
          text: '👋',
          created_at: new Date().toISOString(),
          is_read: true,
        };
        const newConv: Conversation = {
          id: convId,
          user: {
            id: resolvedUser.id || `usr_${lookupName}`,
            username: lookupName || 'user',
            full_name: resolvedUser.full_name,
            avatar_url: resolvedUser.avatar_url,
            is_verified: resolvedUser.is_verified,
            bio: resolvedUser.bio,
            posts_count: 0,
            followers_count: 0,
            following_count: 0,
          },
          last_message: initialMsg,
          unread_count: 0,
        };

        setConversations((prev) => {
          if (prev.some((c) => c.id === convId)) return prev;
          const updated = [newConv, ...prev];
          if (user) {
            const userKey = user.id || user.username;
            try {
              localStorage.setItem(`photogram_conversations_${userKey}`, JSON.stringify(updated));
            } catch {}
          }
          return updated;
        });
        setActiveConvId(convId);
      }
    };

    setupConversation();
  }, [conversations, user]);

  // Load real conversations and messages history for the current user
  useEffect(() => {
    if (!user) return;
    try {
      const userKey = user.id || user.username;
      const savedConvs = localStorage.getItem(`photogram_conversations_${userKey}`);
      const savedMsgs = localStorage.getItem(`photogram_messages_${userKey}`);

      if (savedConvs) {
        const parsed = JSON.parse(savedConvs);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setConversations(parsed);
          setActiveConvId(parsed[0].id);
        } else {
          setConversations([]);
          setActiveConvId(null);
        }
      } else {
        setConversations([]);
        setActiveConvId(null);
      }

      if (savedMsgs) {
        setMessagesHistory(JSON.parse(savedMsgs));
      } else {
        setMessagesHistory({});
      }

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
  }, [user]);

  // Live Supabase Realtime Messaging Listener (Zero-Knowledge DMs)
  useEffect(() => {
    if (!user?.id || !isSupabaseConfigured() || user.id === 'usr_me') return;

    const fetchLiveMessages = async () => {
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
            is_read,
            created_at
          `)
          .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
          .order('created_at', { ascending: true });

        if (!error && data && data.length > 0) {
          const myKeys = await getOrCreateDeviceKeyPair(user.id);
          const newHistory: Record<string, Message[]> = {};

          for (const row of data as any[]) {
            const plainText = await decryptTextMessage(
              row.encrypted_text, row.iv, myKeys, row.sender_id === user.id
            );

            const otherUserId = row.sender_id === user.id ? row.receiver_id : row.sender_id;
            const convId = `conv_${otherUserId}`;

            const msg: Message = {
              id: row.id,
              sender_id: row.sender_id,
              receiver_id: row.receiver_id,
              text: plainText,
              media_url: row.media_url,
              created_at: row.created_at,
              is_read: !!row.is_read,
            };

            if (!newHistory[convId]) newHistory[convId] = [];
            newHistory[convId].push(msg);
          }

          if (Object.keys(newHistory).length > 0) {
            setMessagesHistory((prev) => {
              const next = { ...prev };
              for (const [id, messages] of Object.entries(newHistory)) {
                const seen = new Set(messages.map((message) => message.id));
                next[id] = [...messages, ...(prev[id] || []).filter((message) => !seen.has(message.id))];
              }
              return next;
            });

            // Ensure every remote conversation partner appears in conversations list
            const partnerIds = Array.from(
              new Set(
                (data as any[]).map((row) =>
                  row.sender_id === user.id ? row.receiver_id : row.sender_id
                )
              )
            );
            if (partnerIds.length > 0) {
              const { data: partnerProfiles } = await supabase
                .from('profiles')
                .select('id, username, full_name, avatar_url, is_verified, bio')
                .in('id', partnerIds);

              if (partnerProfiles) {
                setConversations((prev) => {
                  const next = [...prev];
                  for (const prof of partnerProfiles as any[]) {
                    const cid = `conv_${prof.id}`;
                    const msgs = newHistory[cid] || [];
                    const lastMsg = msgs[msgs.length - 1];
                    if (!next.some((c) => c.id === cid)) {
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
      } catch (err) {
        console.warn('Could not fetch live Supabase messages:', err);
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

          const incomingMsg: Message = {
            id: newRow.id,
            sender_id: newRow.sender_id,
            receiver_id: newRow.receiver_id,
            text: plainText,
            media_url: newRow.media_url,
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
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  // Persist conversations
  const persistConversations = (newConvs: Conversation[]) => {
    setConversations(newConvs);
    if (!user) return;
    try {
      const userKey = user.id || user.username;
      localStorage.setItem(`photogram_conversations_${userKey}`, JSON.stringify(newConvs));
    } catch (e) {}
  };

  // Persist messages history
  const persistMessages = (newHistory: Record<string, Message[]>) => {
    setMessagesHistory(newHistory);
    if (!user) return;
    try {
      const userKey = user.id || user.username;
      localStorage.setItem(`photogram_messages_${userKey}`, JSON.stringify(newHistory));
    } catch (e) {}
  };

  const activeConv = conversations.find((c) => c.id === activeConvId);
  const activeMessages = useMemo(() => {
    return activeConvId ? messagesHistory[activeConvId] || [] : [];
  }, [activeConvId, messagesHistory]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages]);

  const handleStartConversation = (targetUser: DirectContact) => {
    const existing = conversations.find((c) => c.user.username === targetUser.username);
    if (existing) {
      setActiveConvId(existing.id);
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
    persistConversations(updatedConvs);
    setActiveConvId(newConvId);
    setIsNewMessageModalOpen(false);
  };

  const sendingMessage = useRef(false);
  const [messageError, setMessageError] = useState('');

  const handleSendMessage = async (textToSend?: string, mediaUrl?: string) => {
    const text = (textToSend ?? messageText).trim();
    const receiverId = activeConv?.user.id;
    if ((!text && !mediaUrl) || !activeConvId || sendingMessage.current) return;
    if (!isSupabaseConfigured() || !user?.id || !receiverId) {
      setMessageError('Messaging is unavailable. Sign in again and retry.');
      return;
    }

    sendingMessage.current = true;
    setMessageError('');
    try {
      const myKeys = await getOrCreateDeviceKeyPair(user.id);
      const { data: recipient, error: recipientError } = await supabase
        .from('profiles').select('public_key').eq('id', receiverId).single();
      if (recipientError) throw new Error('Could not find the recipient’s messaging key. Please try again.');
      if (!recipient?.public_key) {
        throw new Error('The recipient needs to open Photogram once before receiving new messages.');
      }
      const { encryptedText, iv } = await encryptTextMessage(text, myKeys, recipient.public_key);
      const { data, error } = await supabase.from('messages').insert({
        sender_id: user.id,
        receiver_id: receiverId,
        encrypted_text: encryptedText,
        iv,
        media_url: mediaUrl,
      }).select('id, created_at').single();
      if (error || !data) throw new Error('Could not send the message.');

      const newMessage: Message = {
        id: data.id,
        sender_id: user.id,
        receiver_id: receiverId,
        text,
        media_url: mediaUrl,
        created_at: data.created_at,
        is_read: false,
      };
      setMessagesHistory((previous) => ({
        ...previous,
        [activeConvId]: [...(previous[activeConvId] || []), newMessage],
      }));
      setConversations((previous) => previous.map((conversation) =>
        conversation.id === activeConvId
          ? { ...conversation, last_message: newMessage, unread_count: 0 }
          : conversation
      ));
      if (textToSend === undefined) {
        setMessageText((current) => current.trim() === text ? '' : current);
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

  const handleSendChatPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeConvId) return;

    const isVid = file.type.startsWith('video');
    const cat = isVid ? 'allow_chat_videos' : 'allow_chat_images';

    const check = checkUploadPermission(cat, file);
    if (!check.allowed) {
      alert(check.reason || 'This upload is not allowed.');
      if (chatMediaInputRef.current) chatMediaInputRef.current.value = '';
      return;
    }

    try {
      const res = await uploadToCloudinary(file, undefined, cat);
      if (res?.secure_url) {
        handleSendMessage(isVid ? '📹 Video' : '📷 Photo', res.secure_url);
      }
    } catch (err: any) {
      console.error('Chat media upload error:', err);
      alert(err?.message || 'Chat media upload failed.');
    } finally {
      if (chatMediaInputRef.current) chatMediaInputRef.current.value = '';
    }
  };

  const filteredConversations = conversations.filter(
    (c) =>
      c.user.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.user.full_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredContacts = realContacts.filter(
    (c) =>
      c.username.toLowerCase().includes(contactSearch.toLowerCase()) ||
      c.full_name.toLowerCase().includes(contactSearch.toLowerCase())
  );

  return (
    <div className="w-full max-w-5xl mx-auto h-[calc(100vh-64px)] md:h-[calc(100vh-32px)] my-0 md:my-4 border-0 md:border md:border-neutral-800 rounded-none md:rounded-xl overflow-hidden flex bg-black select-none">
      {/* Left Sidebar: Conversations List */}
      <div
        className={`w-full md:w-[350px] shrink-0 border-r border-neutral-800 flex flex-col ${
          activeConvId ? 'hidden md:flex' : 'flex'
        }`}
      >
        {/* Header */}
        <div className="p-4 border-b border-neutral-800 flex items-center justify-between">
          <div className="flex items-center gap-1.5 cursor-pointer">
            <span className="font-bold text-sm text-white">
              {user?.username || 'user'}
            </span>
            <ChevronDown className="w-4 h-4 text-neutral-400" />
          </div>
          <button
            onClick={() => setIsNewMessageModalOpen(true)}
            className="p-1.5 hover:bg-neutral-800 rounded-full text-white cursor-pointer"
            title="New message"
          >
            <SquarePen className="w-5 h-5" />
          </button>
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
                  src={user?.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100'}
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
              onClick={() => setActiveConvId(c.id)}
            >
              <div className="w-12 h-12 rounded-full overflow-hidden border border-neutral-700">
                <Image
                  src={c.user.avatar_url || 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100'}
                  alt={c.user.username}
                  width={48}
                  height={48}
                  className="object-cover"
                />
              </div>
              <span className="text-[10px] text-neutral-400 mt-1 truncate max-w-[50px]">
                {c.user.username}
              </span>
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
        <div className="flex-1 overflow-y-auto no-scrollbar divide-y divide-neutral-900 flex flex-col">
          <div className="px-4 py-1 text-xs font-semibold text-neutral-400 flex items-center justify-between">
            <span>Messages</span>
            <span
              onClick={() => setIsNewMessageModalOpen(true)}
              className="text-[#0095f6] text-[11px] cursor-pointer hover:underline"
            >
              New message
            </span>
          </div>

          {filteredConversations.length > 0 ? (
            filteredConversations.map((conv) => {
              const isSelected = conv.id === activeConvId;
              return (
                <div
                  key={conv.id}
                  onClick={() => setActiveConvId(conv.id)}
                  className={`flex items-center gap-3 p-3.5 cursor-pointer transition-colors ${
                    isSelected ? 'bg-neutral-800/60' : 'hover:bg-neutral-900'
                  }`}
                >
                  <div className="relative w-12 h-12 rounded-full overflow-hidden shrink-0 border border-neutral-800">
                    <Image
                      src={conv.user.avatar_url || 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100'}
                      alt={conv.user.username}
                      fill
                      className="object-cover"
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-xs text-white truncate">
                        {conv.user.username}
                      </span>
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
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-neutral-400">
              <p className="text-xs font-semibold text-white">No messages yet</p>
              <p className="text-[11px] text-neutral-500 mt-1 max-w-[200px]">
                Send messages or photos to connect with creators and friends.
              </p>
              <button
                onClick={() => setIsNewMessageModalOpen(true)}
                className="mt-3 px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Send message
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right Chat Column */}
      <div
        className={`flex-1 flex flex-col bg-black ${
          !activeConvId ? 'hidden md:flex' : 'flex'
        }`}
      >
        {activeConv ? (
          <>
            {/* Chat Header */}
            <div className="p-3.5 border-b border-neutral-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setActiveConvId(null)}
                  className="md:hidden p-1 text-neutral-400 hover:text-white"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="w-9 h-9 rounded-full overflow-hidden border border-neutral-700 shrink-0">
                  <Image
                    src={activeConv.user.avatar_url || 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100'}
                    alt={activeConv.user.username}
                    width={36}
                    height={36}
                    className="object-cover"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-xs text-white">
                      {activeConv.user.full_name || activeConv.user.username}
                    </span>
                    {activeConv.user.is_verified && (
                      <span className="text-[#0095f6] text-xs">●</span>
                    )}
                    <span className="inline-flex items-center gap-1 text-[9px] text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-1.5 py-0.5 rounded-full font-semibold">
                      <Lock className="w-2.5 h-2.5" />
                      Encrypted text
                    </span>
                  </div>
                  <span className="text-[10px] text-neutral-400">Active now • No Admin Access</span>
                </div>
              </div>

              <div className="flex items-center gap-3 text-neutral-300">
                <button className="p-1.5 hover:bg-neutral-800 rounded-full cursor-pointer">
                  <Phone className="w-5 h-5" />
                </button>
                <button className="p-1.5 hover:bg-neutral-800 rounded-full cursor-pointer">
                  <Video className="w-5 h-5" />
                </button>
                <button className="p-1.5 hover:bg-neutral-800 rounded-full cursor-pointer">
                  <Info className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-3">
              {/* Profile Card at Top of Thread */}
              <div className="flex flex-col items-center py-6 border-b border-neutral-900 mb-4">
                <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-neutral-800 mb-2">
                  <Image
                    src={activeConv.user.avatar_url || 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120'}
                    alt={activeConv.user.username}
                    width={64}
                    height={64}
                    className="object-cover"
                  />
                </div>
                <span className="font-bold text-sm text-white">{activeConv.user.full_name}</span>
                <span className="text-xs text-neutral-400">@{activeConv.user.username} • Photogram</span>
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
                      {msg.media_url && (
                        <div className="relative w-52 h-52 overflow-hidden bg-neutral-900">
                          <Image
                            src={msg.media_url}
                            alt="Chat photo"
                            fill
                            className="object-cover"
                          />
                        </div>
                      )}
                      {msg.text && <p className="px-3.5 py-2">{msg.text}</p>}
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
                <button className="text-neutral-400 hover:text-white cursor-pointer">
                  <Smile className="w-5 h-5" />
                </button>
                <input
                  type="text"
                  placeholder="Message..."
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  className="flex-1 bg-transparent text-xs text-white outline-none"
                />
                {messageText.trim() ? (
                  <button
                    onClick={() => handleSendMessage()}
                    className="text-xs font-semibold text-[#0095f6] hover:text-sky-400 px-1 cursor-pointer"
                  >
                    Send
                  </button>
                ) : (
                  <div className="flex items-center gap-2 text-neutral-400">
                    <input
                      ref={chatMediaInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleSendChatPhoto}
                      className="hidden"
                    />
                    <button className="hover:text-white cursor-pointer" title="Record Voice">
                      <Mic className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => chatMediaInputRef.current?.click()}
                      className="hover:text-white cursor-pointer"
                      title="Send Photo"
                    >
                      <ImageIcon className="w-5 h-5" />
                    </button>
                    <button onClick={handleSendHeart} className="hover:text-red-500 cursor-pointer" title="Send Heart">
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
              Send private photos and messages to a friend or creator.
            </p>
            <button
              onClick={() => setIsNewMessageModalOpen(true)}
              className="mt-4 px-4 py-2 bg-[#0095f6] hover:bg-[#1877f2] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Send message
            </button>
          </div>
        )}
      </div>

      {/* New Message / Select Contact Modal */}
      {isNewMessageModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in"
          onClick={() => setIsNewMessageModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#262626] border border-neutral-700 rounded-2xl overflow-hidden shadow-2xl text-white"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between p-4 border-b border-neutral-700">
              <h3 className="font-semibold text-sm">New message</h3>
              <button
                onClick={() => setIsNewMessageModalOpen(false)}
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
                Real Creators
              </div>
              {filteredContacts.length === 0 ? (
                <div className="py-8 px-4 text-center">
                  <p className="text-xs text-neutral-300 font-semibold">No registered creators found</p>
                  <p className="text-[11px] text-neutral-500 mt-1">Real creators will appear here as they register on Photogram.</p>
                </div>
              ) : (
                filteredContacts.map((contact) => (
                  <div
                    key={contact.id}
                    onClick={() => handleStartConversation(contact)}
                    className="flex items-center justify-between p-3 rounded-xl hover:bg-neutral-800 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="relative w-11 h-11 rounded-full overflow-hidden bg-neutral-800 shrink-0">
                        {contact.avatar_url ? (
                          <Image
                            src={contact.avatar_url}
                            alt={contact.username}
                            fill
                            className="object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-neutral-800 text-white font-semibold text-xs">
                            {contact.username[0]?.toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-1">
                          <span className="font-semibold text-xs text-white">
                            {contact.username}
                          </span>
                          {contact.is_verified && (
                            <span className="text-[#0095f6] text-[10px]">●</span>
                          )}
                        </div>
                        <p className="text-[11px] text-neutral-400">{contact.full_name}</p>
                      </div>
                    </div>

                    <button className="text-xs font-semibold text-[#0095f6] hover:text-sky-400">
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
                    src={user?.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100'}
                    alt="User"
                    fill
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
                className="flex-1 py-1.5 rounded-xl bg-[#0095f6] hover:bg-[#1877f2] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
              >
                Share
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
