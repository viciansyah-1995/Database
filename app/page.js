'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import SupabaseAuthService from '../lib/services/supabase-auth.service.js';
import ProfileService from '../lib/services/profile.service.js';
import ProfileEditService from '../lib/services/profile-edit.service.supabase.js';
import SupabaseContactService from '../lib/services/contact.service.supabase.js';
import SupabaseChatService from '../lib/services/chat.service.supabase.js';
import InboxService from '../lib/services/inbox.service.supabase.js';
import { formatTime } from '../lib/utils/index.js';
import getSupabaseClient, { getSupabaseEnvStatus } from '../lib/supabase/client.js';
import ChatComposer from './chat-composer.js';
import AppIcon from './app-icon.js';
import SwipeSurface from './swipe-surface.js';
import ChatSearch from './chat-search.js';
import MessageCopyButton from './message-copy-button.js';
import { loadHistoryToMessage } from '../lib/message-history.js';
import ThemeSettings from './theme-settings.js';
import WallpaperSettings from './wallpaper-settings.js';
import useChatWallpaper from './use-chat-wallpaper.js';
import ChatWallpaper from './chat-wallpaper.js';
import { wallpaperLabel } from '../lib/chat-wallpaper.js';
import { APP_THEMES } from '../lib/app-themes.js';
import PausedChatComposer from './paused-chat-composer.js';
import { CHAT_COMPOSER_DISABLED } from '../lib/chat-availability.js';
import Playlists from './playlists.js';
import Finances from './finances.js';
import { ExpressionMessage, RoomReaction } from './chat-expressions.js';
import { expressionPreview } from '../lib/chat-expressions.js';
import PushSettings from './push-settings.js';
import InboxRefresh from './inbox-refresh.js';
import { readLocalPreference, writeLocalPreference } from '../lib/storage/preferences.js';
import { disablePush } from '../lib/services/push.client.js';
import ChatPhotoViewer from './chat-photo-viewer.js';
import ChatMedia from './chat-media.js';
import MessageText from './message-text.js';
import ChatMoments from './chat-moments.js';
import { MessageStarButton, useMessageStars } from './message-stars.js';
import { FileMessage } from './file-message.js';
import { VoiceMessage } from './voice-note.js';

const NAV_ITEMS = [
  { key: 'together', label: 'Bersama' },
  { key: 'chats', label: 'Chat' },
  { key: 'contacts', label: 'Contact' },
  { key: 'profile', label: 'Pengaturan' },
];
const CHAT_THEME_KEY = 'database-chat-theme';
const PREVIOUS_CHAT_THEME_KEY = 'meowchat-chat-theme';
const INSTALL_PROMPT_KEY = 'database-install-prompt-dismissed';
const PREVIOUS_INSTALL_PROMPT_KEY = 'database_demo_install_prompt_dismissed';
const IS_DEBUG_MODE = process.env.NODE_ENV !== 'production';
const CHAT_REFRESH_INTERVAL_MS = 5000;

export default function DatabaseApp() {
  const [screen, setScreen] = useState('login');
  const [activeTab, setActiveTab] = useState('together');
  const [togetherView, setTogetherView] = useState('playlists');
  const [currentUser, setCurrentUser] = useState(null);
  const [currentProfile, setCurrentProfile] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [debugInfo, setDebugInfo] = useState('');

  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [registerForm, setRegisterForm] = useState({ email: '', password: '', username: '', displayName: '' });
  const [profileForm, setProfileForm] = useState({ username: '', displayName: '', bio: '' });

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [inboxItems, setInboxItems] = useState([]);
  const [showArchived, setShowArchived] = useState(false);
  const [archiveBusy, setArchiveBusy] = useState(null);
  const [archiveNotice, setArchiveNotice] = useState(null);
  const archiveRequestRef = useRef(null);
  const [roomSearchOpen, setRoomSearchOpen] = useState(false);
  const [jumping, setJumping] = useState(false);
  const [highlightedMessage, setHighlightedMessage] = useState(null);
  const [pendingJump, setPendingJump] = useState(null);
  const jumpRequestRef = useRef(null);
  const messageNodes = useRef(new Map());
  const [activeChat, setActiveChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [olderCursor, setOlderCursor] = useState(null);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [messageReadMap, setMessageReadMap] = useState({});
  const [replyingTo, setReplyingTo] = useState(null);
  const [roomReaction, setRoomReaction] = useState(null);
  const reactionPlayedRef = useRef(new Set());
  const [messageInput, setMessageInput] = useState('');
  const [appTheme, setAppTheme] = useState('system');
  const [settingsView, setSettingsView] = useState('main');
  const themeMenuRef = useRef(null);
  const wallpaperMenuRef = useRef(null);
  const [wallpaperUrl, setWallpaperUrl] = useState(null);
  const composerFocusRef = useRef(null);
  const [momentsChatId, setMomentsChatId] = useState(null);
  const [mediaChatId, setMediaChatId] = useState(null);
  const [starsOpen, setStarsOpen] = useState(false);
  const [viewedPhoto, setViewedPhoto] = useState(null);
  const [envDiagnostic, setEnvDiagnostic] = useState(null);
  const [isBootLoading, setIsBootLoading] = useState(true);
  const [sessionError, setSessionError] = useState('');
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);
  const [isInboxLoading, setIsInboxLoading] = useState(false);
  const [inboxError, setInboxError] = useState(false);
  const [isChatOpening, setIsChatOpening] = useState(false);
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const [installPromptEvent, setInstallPromptEvent] = useState(null);
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);
  const chatScreenRef = useRef(null);
  const chatMessagesRef = useRef(null);
  const followNewMessagesRef = useRef(false);
  const keepBottomRef = useRef(true);
  const messageViewportHeightRef = useRef(0);
  const olderRequestRef = useRef(null);
  const inboxRequestRef = useRef(null);
  const sessionUserRef = useRef(null);
  const profileRequestRef = useRef(null);

  useEffect(() => {
    const savedTheme = readLocalPreference(CHAT_THEME_KEY, PREVIOUS_CHAT_THEME_KEY);
    if (APP_THEMES.some(({ id }) => id === savedTheme)) setAppTheme(savedTheme);
  }, []);

  useLayoutEffect(() => {
    document.documentElement.dataset.appTheme = appTheme;
  }, [appTheme]);

  const selectAppTheme = (theme) => {
    setAppTheme(theme);
    writeLocalPreference(CHAT_THEME_KEY, theme, PREVIOUS_CHAT_THEME_KEY);
  };

  const clearFeedback = () => {
    setErrorMessage('');
    setSuccessMessage('');
  };

  const activeChatTitle = useMemo(() => {
    if (!activeChat) return 'Chat';
    return activeChat.otherProfile?.display_name || activeChat.otherProfile?.username || 'Chat';
  }, [activeChat]);

  const loadContacts = useCallback(async () => {
    const sessionUser = sessionUserRef.current;
    const result = await SupabaseContactService.getContacts();
    if (sessionUserRef.current !== sessionUser) return;
    if (result.success) {
      setContacts(result.data || []);
    } else {
      setDebugInfo((prev) => `${prev}\ncontacts error => ${result.error?.message || JSON.stringify(result.error)}`);
    }
  }, []);

  const loadInbox = useCallback(({ showLoading = true } = {}) => {
    if (inboxRequestRef.current) return inboxRequestRef.current;
    if (showLoading) setIsInboxLoading(true);

    async function fetchInbox() {
      try {
        const result = await InboxService.getMyInbox();
        if (inboxRequestRef.current === request) {
          setInboxError(!result.success);
          if (result.success) setInboxItems(result.data || []);
        }
        return result;
      } catch {
        if (inboxRequestRef.current === request) setInboxError(true);
        return { success: false };
      } finally {
        if (inboxRequestRef.current === request) {
          inboxRequestRef.current = null;
          setIsInboxLoading(false);
        }
      }
    }
    const request = Promise.resolve().then(fetchInbox);
    inboxRequestRef.current = request;
    return request;
  }, []);

  const refreshInbox = useCallback(() => loadInbox({ showLoading: false }), [loadInbox]);

  const chatId = screen === 'chat' ? activeChat?.chat?.id : null;
  const peerId = activeChat?.otherProfile?.id;
  const userId = currentUser?.id;
  const stars = useMessageStars(userId);
  const wallpaper = useChatWallpaper(userId);

  useEffect(() => {
    setRoomSearchOpen(false); setJumping(false); setPendingJump(null); setHighlightedMessage(null);
    return () => { jumpRequestRef.current?.abort(); jumpRequestRef.current = null; };
  }, [chatId]);

  useEffect(() => {
    if (!highlightedMessage) return;
    const timer = setTimeout(() => setHighlightedMessage(null), 2400);
    return () => clearTimeout(timer);
  }, [highlightedMessage]);

  useLayoutEffect(() => {
    if (!pendingJump) return;
    const node = messageNodes.current.get(pendingJump);
    if (node) {
      keepBottomRef.current = false;
      followNewMessagesRef.current = false;
      node.scrollIntoView({ block: 'center', behavior: 'instant' });
      node.focus({ preventScroll: true });
      setHighlightedMessage(pendingJump);
      setPendingJump(null);
    }
  }, [pendingJump, messages]);

  async function jumpToMessage(messageId) {
    jumpRequestRef.current?.abort();
    const controller = new AbortController();
    jumpRequestRef.current = controller;
    keepBottomRef.current = false;
    followNewMessagesRef.current = false;
    olderRequestRef.current = null;
    setIsLoadingOlder(false);
    setJumping(true); setErrorMessage('');
    try {
      if (!messages.some(row => row.id === messageId)) {
        const target = await SupabaseChatService.getMessage(chatId, messageId, controller.signal);
        if (controller.signal.aborted) return;
        if (!target.success) throw target.error;
        if (!target.data) throw new Error('Pesan asal sudah tidak tersedia.');
        const result = await loadHistoryToMessage({ messageId, messages, cursor: olderCursor, signal: controller.signal,
          getPage: before => SupabaseChatService.getMessages(chatId, before, false, null, controller.signal) });
        if (controller.signal.aborted) return;
        if (!result.found) throw new Error('Pesan asal belum bisa ditemukan. Coba buka kembali percakapan.');
        setMessages(previous => {
          const seen = new Set(previous.map(row => row.id));
          return [...result.added.filter(row => !seen.has(row.id)), ...previous].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
        });
        setOlderCursor(result.cursor);
      }
      if (!controller.signal.aborted) setPendingJump(messageId);
    } catch (error) {
      if (!controller.signal.aborted) setErrorMessage(error?.message || 'Pesan asal gagal dimuat. Coba lagi.');
    } finally {
      if (jumpRequestRef.current === controller) { jumpRequestRef.current = null; setJumping(false); }
    }
  }

  function replyToMessage(message) {
    if (CHAT_COMPOSER_DISABLED) return;
    setReplyingTo(message);
    composerFocusRef.current?.focus();
  }

  async function archiveChat(item, archived) {
    if (archiveRequestRef.current) return;
    const request = {};
    archiveRequestRef.current = request;
    const session = sessionUserRef.current;
    setArchiveBusy(item.chat.id); setArchiveNotice(null);
    try {
      const result = await InboxService.setArchived(item.chat.id, archived);
      if (sessionUserRef.current !== session) return;
      if (!result.success) throw result.error;
      // Discard an inbox read started before the archive write completed.
      inboxRequestRef.current = null;
      setInboxItems(previous => previous.map(row => row.chat.id === item.chat.id ? { ...row, archived } : row));
      setArchiveNotice({ item, archived });
      await loadInbox({ showLoading: false });
    } catch {
      if (sessionUserRef.current === session) setErrorMessage('Arsip gagal diperbarui. Coba lagi.');
    } finally {
      if (archiveRequestRef.current === request) { archiveRequestRef.current = null; setArchiveBusy(null); }
    }
  }

  const clearRoomReaction = useCallback(() => setRoomReaction(null), []);
  const playRoomReaction = useCallback((message) => {
    if (message.chat_id !== chatId || message.message_type !== 'reaction'
      || reactionPlayedRef.current.has(message.id) || document.visibilityState !== 'visible') return;
    if (Math.abs(Date.now() - new Date(message.created_at).getTime()) > 15000) return;
    reactionPlayedRef.current.add(message.id);
    setRoomReaction(message);
  }, [chatId]);

  useEffect(() => {
    setRoomReaction(null);
    reactionPlayedRef.current = new Set();
  }, [chatId]);

  const chatOpen = Boolean(chatId);
  const needsDefaultWallpaper = Boolean(userId && ((chatOpen && wallpaper.value.kind === 'default') || (screen === 'app' && activeTab === 'profile' && settingsView === 'wallpaper')));
  useEffect(() => {
    if (!needsDefaultWallpaper) return;

    const controller = new AbortController();
    let url;
    async function loadWallpaper() {
      try {
        const { data, error } = await getSupabaseClient().storage
          .from('chat-wallpaper').download('chat-wallpaper.webp', {}, { signal: controller.signal });
        if (controller.signal.aborted || error || !data?.size) return;
        url = URL.createObjectURL(data);
        setWallpaperUrl(url);
      } catch {
        // The theme background remains visible if the wallpaper is unavailable.
      }
    }
    loadWallpaper();
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
      setWallpaperUrl(null);
    };
  }, [needsDefaultWallpaper, userId]);

  const syncReadStatus = useCallback(async (page, readerId, isCurrent, markedIds) => {
    const receipts = await InboxService.getReadStatusMap(
      page.filter((message) => message.sender_id === userId).map((message) => message.id),
      readerId
    );
    if (isCurrent() && receipts.success) {
      setMessageReadMap((previous) => ({ ...receipts.data, ...previous }));
    }
    if (!isCurrent() || document.visibilityState !== 'visible') return;
    const unreadIds = page
      .filter((message) => message.sender_id !== userId && !markedIds?.has(message.id))
      .map((message) => message.id);
    if (!unreadIds.length) return;
    const result = await InboxService.markMessagesAsRead(unreadIds);
    if (!isCurrent() || !result.success) return;
    if (markedIds) unreadIds.forEach((id) => markedIds.add(id));
    if (result.data.length > 0) await loadInbox();
  }, [userId, loadInbox]);

  useEffect(() => {
    if (screen !== 'chat') return;
    const viewport = window.visualViewport;
    const chatScreen = chatScreenRef.current;
    if (!viewport || !chatScreen) return;

    let frame = 0;
    const fitChatToViewport = () => {
      const top = Math.max(0, viewport.offsetTop);
      chatScreen.style.top = `${top}px`;
      chatScreen.style.height = `${viewport.height}px`;
      const keyboardInset = window.innerHeight - top - viewport.height;
      chatScreen.toggleAttribute('data-keyboard-open', keyboardInset > 100 && viewport.scale === 1);
    };
    const scheduleFit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fitChatToViewport);
    };

    fitChatToViewport();
    viewport.addEventListener('resize', scheduleFit);
    viewport.addEventListener('scroll', scheduleFit);
    window.addEventListener('resize', scheduleFit);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener('resize', scheduleFit);
      viewport.removeEventListener('scroll', scheduleFit);
      window.removeEventListener('resize', scheduleFit);
      chatScreen.style.removeProperty('top');
      chatScreen.style.removeProperty('height');
      chatScreen.removeAttribute('data-keyboard-open');
    };
  }, [screen]);

  useLayoutEffect(() => {
    const container = chatMessagesRef.current;
    if (!chatId || isChatOpening || !container) return;
    keepBottomRef.current = true;
    messageViewportHeightRef.current = container.clientHeight;
    const observer = new ResizeObserver(() => {
      messageViewportHeightRef.current = container.clientHeight;
      if (keepBottomRef.current) container.scrollTop = container.scrollHeight;
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [chatId, isChatOpening]);

  useLayoutEffect(() => {
    if (!followNewMessagesRef.current) return;
    followNewMessagesRef.current = false;
    const container = chatMessagesRef.current;
    if (container) container.scrollTop = container.scrollHeight;
  }, [messages]);

  useEffect(() => {
    if (!chatId || !peerId || !userId) return;
    let closed = false;
    let refreshing = false;
    const markedIds = new Set();
    const receivedIds = new Set(messages.map((message) => message.id));
    const isCurrent = () => !closed;

    const mergeMessages = (incoming) => {
      const additions = incoming.filter((message) => !receivedIds.has(message.id));
      if (!additions.length) return;
      additions.forEach((message) => { receivedIds.add(message.id); playRoomReaction(message); });
      const container = chatMessagesRef.current;
      if (container && container.scrollHeight - container.clientHeight - container.scrollTop <= 48) {
        followNewMessagesRef.current = true;
      }
      setMessages((previous) => {
        const existingIds = new Set(previous.map((message) => message.id));
        const newMessages = additions.filter((message) => !existingIds.has(message.id));
        if (!newMessages.length) return [...previous];
        return [...previous, ...newMessages].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
      });
    };

    const refreshChat = async () => {
      if (closed || refreshing || document.visibilityState !== 'visible') return;
      refreshing = true;
      try {
        const result = await SupabaseChatService.getMessages(chatId);
        if (closed || !result.success) return;
        mergeMessages(result.data);
        await syncReadStatus(result.data, peerId, isCurrent, markedIds);
      } finally {
        refreshing = false;
      }
    };

    const reportError = (error) => {
      if (!closed && IS_DEBUG_MODE) console.error('Chat sync failed', error);
    };

    const channel = SupabaseChatService.subscribeChat(chatId, peerId, {
      onMessage(message) {
        if (closed) return;
        mergeMessages([message]);
        if (message.sender_id === peerId) syncReadStatus([message], peerId, isCurrent, markedIds).catch(reportError);
        else loadInbox().catch(reportError);
      },
      onRead(receipt) {
        if (!closed) setMessageReadMap((previous) => ({ ...previous, [receipt.message_id]: [receipt] }));
      },
      onReady() {
        if (!closed) refreshChat().catch(reportError);
      },
    });

    const refreshVisibleChat = () => refreshChat().catch(reportError);
    document.addEventListener('visibilitychange', refreshVisibleChat);
    window.addEventListener('online', refreshVisibleChat);
    const refreshTimer = window.setInterval(refreshVisibleChat, CHAT_REFRESH_INTERVAL_MS);
    refreshVisibleChat();

    return () => {
      closed = true;
      followNewMessagesRef.current = false;
      olderRequestRef.current = null;
      window.clearInterval(refreshTimer);
      window.removeEventListener('online', refreshVisibleChat);
      document.removeEventListener('visibilitychange', refreshVisibleChat);
      SupabaseChatService.unsubscribe(channel);
    };
  }, [chatId, peerId, userId, loadInbox, syncReadStatus, playRoomReaction]);

  const resetSignedInState = useCallback(() => {
    sessionUserRef.current = null;
    profileRequestRef.current?.abort();
    profileRequestRef.current = null;
    inboxRequestRef.current = null;
    setIsInboxLoading(false);
    setInboxError(false);
    setCurrentUser(null);
    setCurrentProfile(null);
    setContacts([]);
    setSearchResults([]);
    setInboxItems([]);
    setArchiveNotice(null); setShowArchived(false); setArchiveBusy(null);
    jumpRequestRef.current?.abort();
    setActiveChat(null);
    setStarsOpen(false);
    setMediaChatId(null);
    setMomentsChatId(null);
    setViewedPhoto(null);
    setSettingsView('main');
    setMessages([]);
    setReplyingTo(null);
    setMessageInput('');
    setScreen('login');
  }, []);

  useEffect(() => {
    let timer;
    let sawSessionEvent = false;
    let active = true;
    const watchdog = window.setTimeout(() => {
      setIsBootLoading(false);
      setSessionError('Sesi belum bisa dipulihkan. Periksa koneksi, lalu coba lagi.');
    }, 10000);

    async function applySession(session) {
      if (!session?.user) {
        resetSignedInState();
        setSessionError('');
        setIsBootLoading(false);
        return;
      }

      const user = session.user;
      if (sessionUserRef.current === user.id || profileRequestRef.current?.userId === user.id) return;
      if (sessionUserRef.current && sessionUserRef.current !== user.id) resetSignedInState();
      profileRequestRef.current?.abort();

      const controller = new AbortController();
      const request = { userId: user.id, abort: () => controller.abort() };
      profileRequestRef.current = request;
      setIsBootLoading(true);
      setSessionError('');
      let deadline;
      try {
        const timeout = new Promise((_, reject) => {
          deadline = window.setTimeout(() => {
            controller.abort();
            reject(new Error('Profile request timed out.'));
          }, 8000);
        });
        const result = await Promise.race([ProfileService.getMyProfile(user.id, controller.signal), timeout]);
        if (!active || profileRequestRef.current !== request) return;
        if (!result.success) throw result.error;
        sessionUserRef.current = user.id;
        setCurrentUser(user);
        setCurrentProfile(result.data);
        setProfileForm({
          username: result.data.username || '',
          displayName: result.data.display_name || '',
          bio: result.data.bio || '',
        });
        setScreen('app');
        setActiveTab('together');
        setTogetherView('playlists');
        loadContacts().catch(() => {});
        loadInbox();
      } catch {
        if (active && profileRequestRef.current === request) {
          setSessionError('Profil belum bisa dimuat. Periksa koneksi, lalu coba lagi.');
        }
      } finally {
        window.clearTimeout(deadline);
        if (active && profileRequestRef.current === request) {
          profileRequestRef.current = null;
          setIsBootLoading(false);
        }
      }
    }

    let subscription;
    try {
      ({ data: { subscription } } = SupabaseAuthService.onAuthStateChange((event, session) => {
        if (event === 'INITIAL_SESSION' && sawSessionEvent) return;
        sawSessionEvent = true;
        window.clearTimeout(watchdog);
        window.clearTimeout(timer);
        // Supabase can hold the auth lock until this callback returns.
        timer = window.setTimeout(() => applySession(session), 0);
      }));
    } catch {
      window.clearTimeout(watchdog);
      setSessionError('Sesi belum bisa diperiksa. Coba lagi.');
      setIsBootLoading(false);
    }

    return () => {
      active = false;
      window.clearTimeout(watchdog);
      window.clearTimeout(timer);
      profileRequestRef.current?.abort();
      profileRequestRef.current = null;
      subscription?.unsubscribe();
    };
  }, [sessionAttempt, resetSignedInState, loadContacts, loadInbox]);

  const retrySession = () => {
    setSessionError('');
    setIsBootLoading(true);
    setSessionAttempt((attempt) => attempt + 1);
  };

  useEffect(() => {
    if (IS_DEBUG_MODE) {
      try {
        const envStatus = getSupabaseEnvStatus();
        setEnvDiagnostic(envStatus);
        setDebugInfo((prev) => {
          const lines = [
            `env.hasUrl=${envStatus.hasUrl}`,
            `env.hasAnonKey=${envStatus.hasAnonKey}`,
            `env.urlHost=${envStatus.urlHost || 'null'}`,
            `env.anonKeyPrefix=${envStatus.anonKeyPrefix || 'null'}`,
          ];
          return prev ? `${lines.join('\n')}\n${prev}` : lines.join('\n');
        });
      } catch (error) {
        setDebugInfo((prev) => prev ? `envDiagnostic.error=${error.message}\n${prev}` : `envDiagnostic.error=${error.message}`);
      }
    }

    const installDismissed = readLocalPreference(INSTALL_PROMPT_KEY, PREVIOUS_INSTALL_PROMPT_KEY);

    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPromptEvent(event);
      if (!installDismissed) {
        setShowInstallPrompt(true);
      }
    };

    const handleAppInstalled = () => {
      setInstallPromptEvent(null);
      setShowInstallPrompt(false);
      writeLocalPreference(INSTALL_PROMPT_KEY, 'installed', PREVIOUS_INSTALL_PROMPT_KEY);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    if (!installDismissed && window.matchMedia('(display-mode: browser)').matches) {
      setShowInstallPrompt(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleRegister = async (e) => {
    e.preventDefault();
    clearFeedback();
    setIsAuthLoading(true);
    try {
      const result = await SupabaseAuthService.signUp({
        email: registerForm.email.trim(),
        password: registerForm.password,
        username: registerForm.username.trim(),
        displayName: registerForm.displayName.trim(),
      });

      if (IS_DEBUG_MODE) {
        setDebugInfo(`register => ${JSON.stringify(result.success ? { success: true, user: result.data?.user?.email } : { success: false, error: result.error?.message })}`);
      }
      if (!result.success) {
        setErrorMessage(result.error?.message || 'Register gagal');
        return;
      }

      setSuccessMessage('Register berhasil. Jika email confirmation aktif, cek inbox email dulu.');
      setRegisterForm({ email: '', password: '', username: '', displayName: '' });
    } catch (error) {
      setErrorMessage(`Register exception: ${error.message}`);
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    clearFeedback();
    setIsAuthLoading(true);
    try {
      const result = await SupabaseAuthService.signIn({
        email: loginForm.email.trim(),
        password: loginForm.password,
      });

      if (IS_DEBUG_MODE) {
        setDebugInfo(`login => ${JSON.stringify(result.success ? { success: true, user: result.data?.user?.email } : { success: false, error: result.error?.message })}`);
      }
      if (!result.success) {
        setErrorMessage(result.error?.message || 'Login gagal');
        return;
      }

      setLoginForm({ email: '', password: '' });
    } catch (error) {
      setErrorMessage(`Login exception: ${error.message}`);
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    clearFeedback();
    await disablePush().catch(() => {});
    const result = await SupabaseAuthService.signOut();
    if (!result.success) {
      setErrorMessage(result.error?.message || 'Logout gagal');
      return;
    }

    resetSignedInState();
    setSuccessMessage('Logout berhasil');
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    clearFeedback();

    const result = await ProfileEditService.updateMyProfile(profileForm);
    if (!result.success) {
      setErrorMessage(result.error?.message || 'Gagal update profile');
      return;
    }

    setCurrentProfile(result.data);
    setSuccessMessage('Profile berhasil diupdate');
    await loadInbox();
  };

  const handleSearchUser = async (event) => {
    event.preventDefault();
    const input = searchQuery.trim();
    if (!input || isSearchingUsers) return;
    const query = input.replace(/^@/, '');
    clearFeedback();
    setSearchResults([]);
    if (!/^[A-Za-z0-9_]{1,20}$/.test(query)) {
      setErrorMessage('Gunakan huruf, angka, atau garis bawah untuk mencari username.');
      return;
    }
    setIsSearchingUsers(true);

    try {
      const result = await ProfileService.searchProfiles(query);
      if (!result.success) throw result.error;
      const filtered = (result.data || []).filter((profile) => profile.id !== currentProfile?.id);
      setSearchResults(filtered);
      setDebugInfo(`search results => ${filtered.length}`);
    } catch {
      setErrorMessage('Gagal mencari user. Coba lagi.');
    } finally {
      setIsSearchingUsers(false);
    }
  };

  const handleAddContact = async (profile) => {
    clearFeedback();
    const result = await SupabaseContactService.addContact(profile.id);
    if (!result.success) {
      setErrorMessage(result.error?.message || 'Gagal tambah kontak');
      return;
    }
    setSuccessMessage(`Kontak @${profile.username} berhasil ditambahkan`);
    await loadContacts();
  };

  const handleInstallApp = async () => {
    if (installPromptEvent) {
      installPromptEvent.prompt();
      const choice = await installPromptEvent.userChoice;
      if (choice.outcome === 'accepted') {
        setSuccessMessage('Install app dimulai');
        setShowInstallPrompt(false);
      }
      setInstallPromptEvent(null);
      return;
    }

    setSuccessMessage('Kalau tombol install browser belum muncul, buka menu browser lalu pilih Add to Home Screen atau Install App.');
  };

  const dismissInstallPrompt = () => {
    setShowInstallPrompt(false);
    writeLocalPreference(INSTALL_PROMPT_KEY, 'true', PREVIOUS_INSTALL_PROMPT_KEY);
  };

  const openDirectChat = async (profile, existingChat = null) => {
    clearFeedback();
    setIsChatOpening(true);
    setDebugInfo('openDirectChat() start');

    if (!existingChat && !profile?.id) {
      setErrorMessage('Profile tujuan tidak valid atau belum bisa dibaca dari data saat ini');
      setDebugInfo((prev) => `${prev}\ninvalid profile payload => ${JSON.stringify(profile)}`);
      setIsChatOpening(false);
      return;
    }

    const chatResult = existingChat
      ? { success: true, data: existingChat }
      : await SupabaseChatService.getOrCreateDirectChat(profile.id);
    if (!chatResult.success) {
      setErrorMessage(chatResult.error?.message || 'Gagal membuka direct chat');
      if (chatResult.debug && IS_DEBUG_MODE) setDebugInfo(chatResult.debug.join('\n'));
      setIsChatOpening(false);
      return;
    }
    if (chatResult.debug) setDebugInfo(chatResult.debug.join('\n'));

    const chat = chatResult.data;
    const messagesResult = await SupabaseChatService.getMessages(chat.id);
    if (!messagesResult.success) {
      setErrorMessage(messagesResult.error?.message || 'Gagal load messages');
      if (IS_DEBUG_MODE) {
        setDebugInfo((prev) => `${prev}\nmessagesResult.error => ${JSON.stringify(messagesResult.error)}`);
      }
      setIsChatOpening(false);
      return;
    }

    setActiveChat({ chat, otherProfile: profile });
    setMessages(messagesResult.data || []);
    setOlderCursor(messagesResult.olderCursor);
    setIsLoadingOlder(false);
    setMessageReadMap({});
    setReplyingTo(null);
    setScreen('chat');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        scrollChatToBottom();
      });
    });
    if (IS_DEBUG_MODE) {
      setDebugInfo((prev) => `${prev}\nchat ready => ${chat.id}\nmessageCount => ${(messagesResult.data || []).length}`);
    }
    setIsChatOpening(false);
  };

  const loadOlderMessages = async () => {
    if (!chatId || !olderCursor || olderRequestRef.current || jumping) return;
    const request = {};
    olderRequestRef.current = request;
    const isCurrent = () => olderRequestRef.current === request;
    setIsLoadingOlder(true);
    try {
      const result = await SupabaseChatService.getMessages(chatId, olderCursor);
      if (!isCurrent()) return;
      if (!result.success) throw result.error;
      setMessages((previous) => {
        const existingIds = new Set(previous.map((message) => message.id));
        return [...result.data.filter((message) => !existingIds.has(message.id)), ...previous];
      });
      setOlderCursor(result.olderCursor);
      await syncReadStatus(result.data, peerId, isCurrent);
    } catch {
      if (isCurrent()) setErrorMessage('Riwayat pesan gagal dimuat. Coba lagi.');
    } finally {
      if (isCurrent()) {
        olderRequestRef.current = null;
        setIsLoadingOlder(false);
      }
    }
  };

  const handleSendMessage = async () => {
    if (CHAT_COMPOSER_DISABLED) return;
    clearFeedback();
    if (!activeChat?.chat?.id || !messageInput.trim() || isSendingMessage) return;

    setIsSendingMessage(true);
    try {
      const result = await SupabaseChatService.sendTextMessage(activeChat.chat.id, messageInput.trim(), replyingTo?.id || null);
      if (!result.success) {
        setErrorMessage(result.error?.message || 'Gagal kirim pesan');
        return;
      }

      if (IS_DEBUG_MODE) {
        setDebugInfo(`message sent => ${JSON.stringify(result.data)}`);
      }
      setMessageInput('');
      setReplyingTo(null);
      await loadInbox();
    } finally {
      setIsSendingMessage(false);
    }
  };

  const getReplyPreviewText = (message) => {
    if (!message) return '';
    if (expressionPreview(message)) return expressionPreview(message);
    if (message.message_type === 'voice') return 'Voice note';
    if (message.message_type === 'file') return message.file_name;
    return (message.content || '').trim().slice(0, 90) || 'Pesan';
  };

  const getReplyAuthorLabel = (message) => {
    if (!message) return '';
    return message.sender_id === currentUser?.id ? 'Kamu' : (activeChat?.otherProfile?.display_name || activeChat?.otherProfile?.username || 'User');
  };

  const scrollChatToBottom = () => {
    const container = chatMessagesRef.current;
    if (!container) return;
    container.scrollTop = container.scrollHeight;
  };

  const Feedback = () => (
    <>
      {errorMessage && <div className="error-message">{errorMessage}</div>}
      {successMessage && <div className="success-message">{successMessage}</div>}
      {IS_DEBUG_MODE && envDiagnostic && (
        <div className="success-message" style={{ textAlign: 'left' }}>
          <div><strong>Env Diagnostic</strong></div>
          <div>URL present: {String(envDiagnostic.hasUrl)}</div>
          <div>Anon key present: {String(envDiagnostic.hasAnonKey)}</div>
          <div>URL host: {envDiagnostic.urlHost || 'null'}</div>
          <div>Key prefix: {envDiagnostic.anonKeyPrefix || 'null'}</div>
        </div>
      )}
      {IS_DEBUG_MODE && debugInfo && <pre className="debug-panel">{debugInfo}</pre>}
    </>
  );

  const renderInstallPrompt = () => {
    if (!(screen === 'login' || screen === 'register') || !showInstallPrompt) return null;

    return (
      <div className="install-prompt-card">
        <div className="install-prompt-copy">
          <div className="install-prompt-badge">PWA</div>
          <h3>Install Database App</h3>
          <p>Buka lebih cepat seperti aplikasi mobile langsung dari home screen.</p>
        </div>
        <div className="install-prompt-actions">
          <button type="button" className="btn btn-secondary install-prompt-secondary" onClick={dismissInstallPrompt}>Nanti</button>
          <button type="button" className="btn btn-primary install-prompt-primary" onClick={handleInstallApp}>{installPromptEvent ? 'Install Sekarang' : 'Lihat Cara Install'}</button>
        </div>
      </div>
    );
  };

  const renderLogin = () => (
    <div className={`screen ${screen === 'login' ? 'active' : ''}`} id="login-screen">
      <div className="auth-container">
        <div className="auth-logo"><h2>Database</h2></div>
        {isBootLoading && <p role="status" className="boot-message">Memeriksa sesi…</p>}
        {!isBootLoading && renderInstallPrompt()}
        <Feedback />
        {sessionError && (
          <div className="boot-message">
            <p role="alert">{sessionError}</p>
            <button type="button" className="btn btn-secondary" onClick={retrySession}>Coba lagi</button>
          </div>
        )}
        <form className="auth-form" onSubmit={handleLogin}>
          <div className="input-group">
            <label htmlFor="login-email">Email</label>
            <input id="login-email" type="email" value={loginForm.email} onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })} placeholder="Masukkan email" />
          </div>
          <div className="input-group">
            <label htmlFor="login-password">Password</label>
            <input id="login-password" type="password" value={loginForm.password} onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })} placeholder="Masukkan password" />
          </div>
          <button type="submit" className="btn btn-primary" disabled={isAuthLoading || isBootLoading}>{isAuthLoading ? 'Loading...' : 'Masuk'}</button>
        </form>
        <div className="auth-footer">Belum punya akun? <a href="#" onClick={(e) => { e.preventDefault(); setScreen('register'); clearFeedback(); }}>Daftar</a></div>
      </div>
    </div>
  );

  const renderRegister = () => (
    <div className={`screen ${screen === 'register' ? 'active' : ''}`} id="register-screen">
      <div className="auth-container">
        <div className="auth-logo"><h2>Database</h2></div>
        {renderInstallPrompt()}
        <Feedback />
        <form className="auth-form" onSubmit={handleRegister}>
          <div className="input-group"><label>Email</label><input type="email" value={registerForm.email} onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })} placeholder="email@contoh.com" /></div>
          <div className="input-group"><label>Username</label><input type="text" value={registerForm.username} onChange={(e) => setRegisterForm({ ...registerForm, username: e.target.value })} placeholder="Pilih username" /></div>
          <div className="input-group"><label>Nama Tampilan</label><input type="text" value={registerForm.displayName} onChange={(e) => setRegisterForm({ ...registerForm, displayName: e.target.value })} placeholder="Nama yang ditampilkan" /></div>
          <div className="input-group"><label>Password</label><input type="password" value={registerForm.password} onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })} placeholder="Minimal 6 karakter" /></div>
          <button type="submit" className="btn btn-primary" disabled={isAuthLoading}>{isAuthLoading ? 'Loading...' : 'Daftar'}</button>
        </form>
        <div className="auth-footer">Sudah punya akun? <a href="#" onClick={(e) => { e.preventDefault(); setScreen('login'); clearFeedback(); }}>Masuk</a></div>
      </div>
    </div>
  );

  const renderChatsTab = () => (
    <div className="contacts-header">
      <div className="inbox-heading">
        <h3>{showArchived ? 'Arsip chat' : 'Chat'}</h3>
        <button type="button" className="icon-button archive-view" aria-label={showArchived ? 'Kembali ke chat' : 'Buka arsip chat'} aria-pressed={showArchived} onClick={() => { setShowArchived(value => !value); setArchiveNotice(null); }}><AppIcon name="archive" /><span>{inboxItems.filter(row => row.archived).length || ''}</span></button>
        <button type="button" className="chat-star-button" aria-label="Buka Pesan Berbintang"
          onClick={(event) => {
            event.currentTarget.focus({ preventScroll: true });
            setStarsOpen(true);
          }}><AppIcon name="star" /></button>
      </div>
      {archiveNotice && <div className="archive-notice" role="status">
        <span>{archiveNotice.archived ? 'Chat diarsipkan.' : 'Chat dikembalikan.'}</span>
        <button type="button" disabled={Boolean(archiveBusy)} onClick={() => archiveChat(archiveNotice.item, !archiveNotice.archived)}>Urungkan</button>
      </div>}
      {isInboxLoading && inboxItems.length > 0 && <p className="inbox-refresh-note" role="status">Memperbarui pesan…</p>}
      {inboxError && inboxItems.length > 0 && <p className="inbox-refresh-note" role="alert">Pesan terbaru belum termuat. <button type="button" className="finance-text-button" onClick={() => loadInbox()}>Coba lagi</button></p>}
      {isInboxLoading && inboxItems.length === 0 ? (
        <div className="skeleton-list" role="status" aria-label="Memuat daftar chat">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton-item" />)}
        </div>
      ) : inboxError && inboxItems.length === 0 ? (
        <p className="empty-state" role="alert">Daftar chat gagal dimuat. Ketuk Perbarui untuk mencoba lagi.</p>
      ) : inboxItems.filter(row => Boolean(row.archived) === showArchived).length === 0 ? (
        <p className="empty-state">{showArchived ? 'Belum ada chat di arsip.' : 'Belum ada percakapan. Chat yang disimpan ada di Arsip.'}</p>
      ) : (
        <ul className="contacts-list inbox-list">
          {inboxItems.filter(row => Boolean(row.archived) === showArchived).map((item) => {
            const targetProfile = item.otherProfile || item.fallbackProfile;
            const title = targetProfile?.display_name || targetProfile?.username || 'Chat';
            return (
              <SwipeSurface as="li" key={item.chat.id} className="inbox-swipe-row" direction={-1} allowButton
                onSwipe={!archiveBusy ? () => archiveChat(item, !showArchived) : undefined}>
                <button type="button" className="contact-item inbox-open" onClick={() => openDirectChat(targetProfile, item.chat)}>
                  <span className="contact-avatar" aria-hidden="true">{title.slice(0, 1).toUpperCase()}</span>
                  <span className="contact-info">
                    <span className="contact-name">{title}</span>
                    <span className="contact-preview">{(item.lastMessage && expressionPreview(item.lastMessage)) || item.lastMessage?.file_name || (item.lastMessage?.message_type === 'voice' ? 'Voice note' : item.lastMessage?.content || 'Belum ada pesan')}</span>
                  </span>
                  <span className="contact-time">
                    {item.lastMessage?.created_at ? formatTime(new Date(item.lastMessage.created_at).getTime()) : ''}
                    {item.unreadCount > 0 && <span className="unread-badge">{item.unreadCount}</span>}
                  </span>
                </button>
                <button type="button" data-no-swipe className="icon-button inbox-archive-action" aria-label={`${showArchived ? 'Keluarkan dari arsip' : 'Arsipkan chat'} ${title}`}
                  disabled={Boolean(archiveBusy)} onClick={() => archiveChat(item, !showArchived)}><AppIcon name="archive" size={18} /></button>
              </SwipeSurface>
            );
          })}
        </ul>
      )}
    </div>
  );

  const renderContactsTab = () => (
    <>
      <div className="contacts-header">
        <form className="contact-search" role="search" onSubmit={handleSearchUser} aria-busy={isSearchingUsers}>
          <div className="search-box">
            <input type="search" aria-label="Cari username" placeholder="Cari username..." value={searchQuery}
              autoCapitalize="none" autoComplete="off" spellCheck={false} enterKeyHint="search"
              disabled={isSearchingUsers} onChange={(event) => {
                setSearchQuery(event.target.value);
                setSearchResults([]);
                clearFeedback();
              }} />
          </div>
          <button type="submit" className="btn btn-primary contact-search-button"
            disabled={!searchQuery.trim() || isSearchingUsers}>
            {isSearchingUsers ? 'Mencari…' : 'Cari User'}
          </button>
        </form>
      </div>
      <div className="contacts-header" style={{ paddingTop: 0 }}>
        <h3 style={{ marginBottom: 12 }}>Hasil Pencarian</h3>
        {isSearchingUsers ? <div className="skeleton-list">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton-item" />)}</div> : searchResults.length === 0 ? <div className="empty-state" style={{ padding: '16px 0' }}><p>Belum ada hasil pencarian</p></div> : (
          <div className="contacts-list">
            {searchResults.map((profile) => (
              <div key={profile.id} className="contact-item" style={{ cursor: 'default' }}>
                <div className="contact-avatar">{(profile.display_name || profile.username || '?').slice(0, 1).toUpperCase()}</div>
                <div className="contact-info">
                  <div className="contact-name">{profile.display_name}</div>
                  <div className="contact-preview">@{profile.username}</div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-secondary" style={{ padding: '8px 12px' }} onClick={() => handleAddContact(profile)}>Add</button>
                  <button className="btn btn-primary" style={{ padding: '8px 12px' }} onClick={() => openDirectChat(profile)}>Chat</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="contacts-header" style={{ paddingTop: 0 }}>
        <h3 style={{ marginBottom: 12 }}>Kontak Saya</h3>
        {contacts.length === 0 ? <div className="empty-state" style={{ padding: '16px 0' }}><p>Belum ada kontak</p></div> : (
          <div className="contacts-list">
            {contacts.map((contact) => {
              const profile = contact.contact_profile;
              return (
                <div key={contact.id} className="contact-item">
                  <div className="contact-avatar">{(profile?.display_name || profile?.username || '?').slice(0, 1).toUpperCase()}</div>
                  <div className="contact-info">
                    <div className="contact-name">{contact.nickname || profile?.display_name}</div>
                    <div className="contact-preview">@{profile?.username}</div>
                  </div>
                  <button className="btn btn-primary" style={{ padding: '8px 12px' }} onClick={() => openDirectChat(profile)}>Chat</button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );

  const renderProfileTab = () => settingsView === 'wallpaper' ? (
    <WallpaperSettings key={userId} wallpaper={wallpaper} defaultUrl={wallpaperUrl} onBack={() => { setSettingsView('main'); requestAnimationFrame(() => wallpaperMenuRef.current?.focus()); }} />
  ) : settingsView === 'themes' ? (
    <ThemeSettings value={appTheme} onChange={selectAppTheme} onBack={() => { setSettingsView('main'); requestAnimationFrame(() => themeMenuRef.current?.focus()); }} />
  ) : (
    <div className="contacts-header">
      <h3 style={{ marginBottom: 16 }}>Pengaturan</h3>
      <button ref={themeMenuRef} type="button" className="settings-menu-row" onClick={() => setSettingsView('themes')}>
        <span className="settings-menu-icon"><AppIcon name="palette" /></span>
        <span><strong>Tema aplikasi</strong><small>{APP_THEMES.find(theme => theme.id === appTheme)?.label}</small></span>
        <span className="settings-menu-chevron" aria-hidden="true">›</span>
      </button>
      <button ref={wallpaperMenuRef} type="button" className="settings-menu-row" onClick={() => setSettingsView('wallpaper')}>
        <span className="settings-menu-icon"><AppIcon name="media" /></span>
        <span><strong>Wallpaper chat</strong><small>{wallpaperLabel(wallpaper.value)} · {wallpaper.value.opacity}%</small></span>
        <span className="settings-menu-chevron" aria-hidden="true">›</span>
      </button>
      {userId && <PushSettings key={userId} userId={userId} />}
      <h3 style={{ marginBottom: 16 }}>Profil</h3>
      <form className="auth-form" onSubmit={handleProfileSave}>
        <div className="input-group"><label htmlFor="profile-username">Username</label><input id="profile-username" type="text" value={profileForm.username} onChange={(e) => setProfileForm({ ...profileForm, username: e.target.value })} /></div>
        <div className="input-group"><label htmlFor="profile-display-name">Nama tampilan</label><input id="profile-display-name" type="text" value={profileForm.displayName} onChange={(e) => setProfileForm({ ...profileForm, displayName: e.target.value })} /></div>
        <div className="input-group"><label htmlFor="profile-bio">Bio</label><input id="profile-bio" type="text" value={profileForm.bio} onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })} placeholder="Bio singkat" /></div>
        <button type="submit" className="btn btn-primary">Simpan profil</button>
        <button type="button" className="btn btn-secondary" onClick={handleLogout}>Logout</button>
      </form>
    </div>
  );

  const renderAppHome = () => (
    <div className={`screen ${screen === 'app' ? 'active' : ''}`} id="app-screen">
      <div className="mobile-app-shell">
        <div className="header mobile-header"><h1>Database</h1></div>
        <Feedback />
        <InboxRefresh active={screen === 'app' && activeTab === 'chats'} blocked={isInboxLoading} onRefresh={refreshInbox}>
          {activeTab === 'together' && userId && <section className="together-space" aria-label="Ruang Bersama">
            <div className="together-switch" role="group" aria-label="Pilihan menu Bersama">
              <button type="button" aria-pressed={togetherView === 'playlists'} onClick={() => setTogetherView('playlists')}><AppIcon name="playlists" size={18} />Playlist</button>
              <button type="button" aria-pressed={togetherView === 'finances'} onClick={() => setTogetherView('finances')}><AppIcon name="finances" size={18} />Keuangan</button>
            </div>
          {togetherView === 'playlists' && userId && <Playlists key={userId} userId={userId} rooms={inboxItems} roomsLoading={isInboxLoading} roomsError={inboxError} onRefreshRooms={refreshInbox} onChat={room => openDirectChat(room.otherProfile || room.fallbackProfile, room.chat)} />}
          {togetherView === 'finances' && userId && <Finances key={userId} userId={userId} rooms={inboxItems} roomsLoading={isInboxLoading} roomsError={inboxError} onRefreshRooms={refreshInbox} onChat={room => openDirectChat(room.otherProfile || room.fallbackProfile, room.chat)} />}
          </section>}
          {activeTab === 'chats' && renderChatsTab()}
          {activeTab === 'contacts' && renderContactsTab()}
          {activeTab === 'profile' && renderProfileTab()}
        </InboxRefresh>
        <div className="bottom-nav mobile-bottom-nav">
          {NAV_ITEMS.map((item) => (
            <button key={item.key} className={`bottom-nav-item ${activeTab === item.key ? 'active' : ''}`} aria-current={activeTab === item.key ? 'page' : undefined} onClick={() => { setActiveTab(item.key); if (item.key !== 'profile') setSettingsView('main'); if (item.key === 'chats') loadInbox(); }}>
              <span className="bottom-nav-icon"><AppIcon name={item.key} /></span>
              <span className="bottom-nav-label">{item.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const handleBackToChats = async () => {
    setScreen('app');
    setActiveTab('chats');
    setActiveChat(null);
    setMediaChatId(null);
    setMomentsChatId(null);
    setMessageReadMap({});
    setReplyingTo(null);
    clearFeedback();
    await loadInbox();
  };

  const renderChat = () => (
    <div ref={chatScreenRef} className={`screen ${screen === 'chat' ? 'active' : ''}`} id="chat-screen">
      <div className="chat-container">
        {chatId && roomReaction?.chat_id === chatId && <RoomReaction key={roomReaction.id} reaction={roomReaction} onEnd={clearRoomReaction} />}
        <header className="chat-header">
          <button type="button" className="chat-back" aria-label="Daftar pesan" onClick={handleBackToChats}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m12 19-7-7 7-7M5 12h14" />
            </svg>

          </button>
          <div className="chat-contact-info">
            <h3>{activeChatTitle}</h3>
            {activeChat?.otherProfile?.username && <p>@{activeChat.otherProfile.username}</p>}
          </div>
          {chatId && (
            <div className="chat-header-actions">
              <button type="button" className="chat-star-button" aria-label="Buka Pesan Berbintang room ini"
                onClick={(event) => {
                  event.currentTarget.focus({ preventScroll: true });
                  setStarsOpen(true);
                }}><AppIcon name="star" /></button>
              <button type="button" className="icon-button chat-media-open" aria-label="Media chat" title="Media" onClick={(event) => {
                event.currentTarget.focus({ preventScroll: true });
                setMediaChatId(chatId);
              }}><AppIcon name="media" /></button>
              <button type="button" className="icon-button chat-moments-open" aria-label="Momen chat" title="Momen" onClick={() => setMomentsChatId(chatId)}><AppIcon name="location" /></button>
              <button type="button" className="icon-button" aria-label="Cari dalam chat" title="Cari pesan" onClick={event => { event.currentTarget.focus({ preventScroll: true }); setRoomSearchOpen(true); }}><AppIcon name="search" /></button>
            </div>
          )}
        </header>
        {errorMessage && <div className="error-message" role="alert">{errorMessage}</div>}
        {stars.error && (
          <div className="error-message">
            <p role="alert">{stars.error}</p>
            {!stars.ready && <button type="button" className="btn btn-secondary" onClick={stars.retry}>Coba lagi</button>}
          </div>
        )}
        {jumping && <div className="history-jump-status" role="status">Membuka pesan asal… <button type="button" onClick={() => { jumpRequestRef.current?.abort(); jumpRequestRef.current = null; setJumping(false); }}>Batalkan</button></div>}
        <div className="chat-history">
          {chatOpen && wallpaper.ready && <ChatWallpaper config={wallpaper.value} customUrl={wallpaper.customUrl} defaultUrl={wallpaperUrl} />}
        {isChatOpening ? (
          <div className="chat-loading-shell">
            <div className="chat-loading-header">
              <div className="skeleton-line skeleton-line-title" />
              <div className="skeleton-line skeleton-line-subtitle" />
            </div>
            <div className="chat-messages chat-messages-loading">
              <div className="skeleton-chat">{Array.from({ length: 6 }).map((_, i) => <div key={i} className={`skeleton-bubble ${i % 2 === 0 ? 'left' : 'right'}`} />)}</div>
            </div>
          </div>
        ) : (
        <div className="chat-messages" ref={chatMessagesRef} onScroll={(event) => {
          const { scrollHeight, clientHeight, scrollTop } = event.currentTarget;
          if (clientHeight !== messageViewportHeightRef.current) return;
          keepBottomRef.current = scrollHeight - clientHeight - scrollTop <= 48;
        }}>
          {olderCursor && (
            <button type="button" className="btn btn-secondary chat-load-older" onClick={loadOlderMessages} disabled={isLoadingOlder || jumping}>
              {isLoadingOlder ? 'Memuat riwayat…' : 'Muat pesan sebelumnya'}
            </button>
          )}
          {messages.length === 0 ? <div className="empty-state" style={{ padding: '24px' }}><p>{CHAT_COMPOSER_DISABLED ? 'Belum ada pesan di percakapan ini.' : 'Kirim pesan untuk memulai percakapan'}</p></div> : (
            messages.map((msg) => {
              const isOwn = msg.sender_id === currentUser?.id;
              const reads = messageReadMap[msg.id] || [];
              const readByOther = reads.some((r) => r.profile_id === peerId);
              return (
                <SwipeSurface key={msg.id} className={`message ${isOwn ? 'message-own' : 'message-other'} ${highlightedMessage === msg.id ? 'message-highlight' : ''}`}
                  elementRef={node => { if (node) messageNodes.current.set(msg.id, node); else messageNodes.current.delete(msg.id); }} tabIndex={-1} data-message-id={msg.id}
                  onSwipe={!CHAT_COMPOSER_DISABLED ? () => replyToMessage(msg) : undefined}>
                  {msg.reply_to_message_id ? (() => {
                    const repliedMessage = messages.find((item) => item.id === msg.reply_to_message_id);
                    return (
                      <button type="button" className="reply-quote" aria-label="Lihat pesan asal" onClick={() => jumpToMessage(msg.reply_to_message_id)}>
                        <div className="reply-quote-author">{repliedMessage ? getReplyAuthorLabel(repliedMessage) : 'Balasan'}</div>
                        <div className="reply-quote-text">{repliedMessage ? getReplyPreviewText(repliedMessage) : 'Lihat pesan asal'}</div>
                      </button>
                    );
                  })() : null}
                  {msg.message_type === 'image' && msg.image_url ? (
                    <button type="button" className="message-image-button" aria-label="Buka foto layar penuh" onClick={(event) => {
                      event.stopPropagation();
                      event.currentTarget.focus({ preventScroll: true });
                      setViewedPhoto({ chatId, src: msg.image_url });
                    }}>
                      <img src={msg.image_url} alt="Foto chat" className="message-image" />
                    </button>
                  ) : null}
                  {chatId && msg.message_type === 'voice' && msg.voice_path && (
                    <VoiceMessage path={msg.voice_path} duration={msg.voice_duration_seconds} />
                  )}
                  {chatId && msg.message_type === 'file' && msg.file_path && (
                    <FileMessage path={msg.file_path} name={msg.file_name} />
                  )}
                  <ExpressionMessage message={msg} />
                  {msg.content && <p className="message-content"><MessageText text={msg.content} /></p>}
                  <div className="message-meta">
                    {msg.content && <MessageCopyButton text={msg.content} />}
                    {!CHAT_COMPOSER_DISABLED && <button type="button" className="message-action" aria-label="Balas pesan" title="Balas pesan" onClick={() => replyToMessage(msg)}><AppIcon name="reply" size={16} /></button>}
                    <span onClick={(event) => event.stopPropagation()}>
                      <MessageStarButton messageId={msg.id} stars={stars} />
                    </span>
                    <time dateTime={msg.created_at}>{formatTime(new Date(msg.created_at).getTime())}</time>
                    {isOwn && (
                      <span className={`message-receipt ${readByOther ? 'message-receipt-read' : 'message-receipt-sent'}`}>
                        <svg width="14" height="12" viewBox="0 0 16 12" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="m1 6 3 3 6-6" />
                          {readByOther && <path d="m7.5 8 1 1 6-6" />}
                        </svg>
                        {readByOther ? 'Dibaca' : 'Terkirim'}
                      </span>
                    )}
                  </div>
                </SwipeSurface>
              );
            })
          )}
        </div>
        )}
        </div>
        {!isChatOpening && chatId && (
          CHAT_COMPOSER_DISABLED ? <PausedChatComposer value={messageInput} /> :
          <ChatComposer
            key={chatId}
            focusReplyRef={composerFocusRef}
            chatId={chatId}
            replyTo={replyingTo?.id}
            value={messageInput}
            onChange={setMessageInput}
            onExpressionSent={(message) => {
              playRoomReaction(message);
              followNewMessagesRef.current = true;
              setMessages((previous) => previous.some((item) => item.id === message.id)
                ? previous : [...previous, message].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id)));
              setReplyingTo(null);
              loadInbox().catch(() => {});
            }}
            onSendText={handleSendMessage}
            sendingText={isSendingMessage}
            onError={setErrorMessage}
            onSent={() => {
              setReplyingTo(null);
              loadInbox().catch(() => {});
            }}
          >
            {replyingTo && (
              <div className="replying-bar">
                <div className="replying-copy">
                  <div className="replying-label">Membalas {getReplyAuthorLabel(replyingTo)}</div>
                  <div className="replying-snippet">{getReplyPreviewText(replyingTo)}</div>
                </div>
                <button className="replying-close" type="button" aria-label="Batalkan balasan" onClick={() => setReplyingTo(null)}>×</button>
              </div>
            )}
          </ChatComposer>
        )}
      </div>
    </div>
  );

  return (
    <div className="container">
      {renderLogin()}
      {renderRegister()}
      {renderAppHome()}
      {renderChat()}
      {chatId && roomSearchOpen && <ChatSearch key={chatId} chatId={chatId} onClose={() => setRoomSearchOpen(false)} onSelect={jumpToMessage} />}
      {chatId && momentsChatId === chatId && <ChatMoments key={chatId} chatId={chatId} userId={userId} title={activeChatTitle} onClose={() => setMomentsChatId(null)} onViewPhoto={src => setViewedPhoto({ chatId, src })} />}
      {chatId && mediaChatId === chatId && (
        <ChatMedia key={chatId} chatId={chatId} title={activeChatTitle}
          onClose={() => setMediaChatId(null)} onViewPhoto={(src) => setViewedPhoto({ chatId, src })} />
      )}
      {userId && starsOpen && (
        <ChatMedia key={chatId || 'all-stars'} chatId={chatId} title={chatId ? activeChatTitle : 'Semua percakapan'}
          stars={stars} userId={userId} onClose={() => setStarsOpen(false)}
          onViewPhoto={(src) => setViewedPhoto({ chatId, src })} />
      )}
      {viewedPhoto && viewedPhoto.chatId === chatId && (
        <ChatPhotoViewer src={viewedPhoto.src} onClose={() => setViewedPhoto(null)} />
      )}
    </div>
  );
}
