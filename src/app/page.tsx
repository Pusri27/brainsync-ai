'use client';

import React, { useState, useEffect, useRef } from 'react';
import { ActiveTab, DocumentItem, ChatMessage } from '@/types';
import { DEFAULT_FREE_MODEL } from '@/lib/models';
import { Sidebar } from '@/components/Sidebar';
import { Header } from '@/components/Header';
import { OverviewStats } from '@/components/Dashboard/OverviewStats';
import { DocumentManager } from '@/components/Documents/DocumentManager';
import { NoteEditorModal } from '@/components/Documents/NoteEditorModal';
import { ChatInterface } from '@/components/Chat/ChatInterface';
import KnowledgeGraph from '@/components/Dashboard/KnowledgeGraph';
import RagAnalytics from '@/components/Dashboard/RagAnalytics';
import { ToastContainer, ToastMessage } from '@/components/Toast';
import { AuthModal } from '@/components/AuthModal';

export default function Home() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('chat');
  const [user, setUser] = useState<{ id: string; name: string; email: string } | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalInitialMode, setAuthModalInitialMode] = useState<'login' | 'register'>('login');
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [conversations, setConversations] = useState<Array<{ id: string; title: string }>>([]);
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>(DEFAULT_FREE_MODEL);
  const [streamingConvId, setStreamingConvId] = useState<string | null>(null);
  const [suggestedFollowUps, setSuggestedFollowUps] = useState<string[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const currentConvIdRef = useRef<string | null>(currentConversationId);
  const userRef = useRef<{ id: string; name: string; email: string } | null>(null);
  const documentsRef = useRef<DocumentItem[]>([]);
  const isFetchingRef = useRef(false);

  useEffect(() => {
    currentConvIdRef.current = currentConversationId;
  }, [currentConversationId]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    documentsRef.current = documents;
  }, [documents]);

  const isCurrentChatStreaming =
    streamingConvId !== null &&
    (streamingConvId === currentConversationId ||
      (streamingConvId === 'NEW' && !currentConversationId));

  const showToast = (type: 'success' | 'error' | 'info', message: string) => {
    const newToast: ToastMessage = {
      id: `toast-${Date.now()}-${Math.random()}`,
      type,
      message,
    };
    setToasts((prev) => [...prev.slice(-2), newToast]);
  };

  const handleDismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const checkUserSession = async () => {
    try {
      const res = await fetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          setUser(data.user);
          userRef.current = data.user;
          return data.user;
        }
      }
    } catch {
      // Unauthenticated guest session
    }
    setUser(null);
    userRef.current = null;
    return null;
  };

  const fetchLatestDataSafe = async () => {
    if (isFetchingRef.current || !userRef.current) return;
    isFetchingRef.current = true;
    try {
      const [docRes, convRes] = await Promise.all([
        fetch('/api/documents'),
        fetch('/api/chats'),
      ]);

      if (docRes.ok) {
        const docData = await docRes.json();
        if (Array.isArray(docData.documents) && userRef.current) {
          setDocuments(docData.documents);
        }
      }
      if (convRes.ok) {
        const convData = await convRes.json();
        if (Array.isArray(convData.conversations) && userRef.current) {
          setConversations(convData.conversations);
        }
      }
    } catch (err) {
      console.warn('Could not refresh workspace data:', err);
    } finally {
      isFetchingRef.current = false;
    }
  };

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      if (!mounted) return;
      const currentUser = await checkUserSession();
      if (currentUser && mounted) {
        await fetchLatestDataSafe();
      }
    };
    init();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!currentConversationId || !user) return;
    let isSubscribed = true;

    async function loadMessages() {
      try {
        const res = await fetch(`/api/chats/${currentConversationId}`);
        if (res.ok && isSubscribed) {
          const data = await res.json();
          if (Array.isArray(data.messages)) {
            const formattedMsgs: ChatMessage[] = data.messages.map((m: any) => ({
              id: m.id,
              sender: m.sender,
              content: m.content,
              timestamp: m.createdAt
                ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              citations: m.citations,
            }));
            setMessages(formattedMsgs);
          }
        }
      } catch (err) {
        console.warn('Error fetching conversation messages:', err);
      }
    }

    loadMessages();
    return () => {
      isSubscribed = false;
    };
  }, [currentConversationId, user]);

  const handleOpenAuthModal = (mode: 'login' | 'register' = 'login') => {
    setAuthModalInitialMode(mode);
    setIsAuthModalOpen(true);
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    setUser(null);
    userRef.current = null;
    setDocuments([]);
    setConversations([]);
    setMessages([]);
    setCurrentConversationId(null);
    setSuggestedFollowUps([]);
    showToast('info', 'Signed out.');
  };

  const handleAuthSuccess = async (authUser: { id: string; name: string; email: string }) => {
    setUser(authUser);
    userRef.current = authUser;

    const guestDocIds = documentsRef.current
      .map((d) => d.id)
      .filter((id) => !id.startsWith('temp-'));
    if (guestDocIds.length > 0 || messages.length > 0) {
      try {
        const claimRes = await fetch('/api/auth/claim-guest-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ documentIds: guestDocIds, messages }),
        });
        if (claimRes.ok) {
          const claimData = await claimRes.json();
          if (claimData.conversationId) {
            setCurrentConversationId(claimData.conversationId);
          }
        }
      } catch {}
    }

    await fetchLatestDataSafe();
  };

  const handleNewChat = () => {
    setCurrentConversationId(null);
    setMessages([]);
    setSuggestedFollowUps([]);
    setActiveTab('chat');
  };

  const handleSelectConversation = (id: string) => {
    if (!user) {
      handleOpenAuthModal('login');
      return;
    }
    setCurrentConversationId(id);
    setSuggestedFollowUps([]);
    setActiveTab('chat');
  };

  const handleDeleteConversation = async (id: string) => {
    try {
      await fetch(`/api/chats/${id}`, { method: 'DELETE' });
    } catch {}
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (currentConversationId === id) {
      setCurrentConversationId(null);
      setMessages([]);
    }
    showToast('info', 'Thread deleted.');
  };

  const handleUploadDocument = async (file: File): Promise<DocumentItem | null> => {
    if (!userRef.current && documentsRef.current.length >= 2) {
      showToast('info', 'Sign in to store more than 2 documents in your library.');
      handleOpenAuthModal('login');
      return null;
    }

    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const fileSizeStr = `${Math.max(0.01, file.size / (1024 * 1024)).toFixed(2)} MB`;
    const ext = file.name.split('.').pop()?.toUpperCase() || 'TXT';
    const fileType = ext === 'PDF' ? 'PDF' : ext === 'MD' ? 'Markdown' : 'Text';

    const tempDoc: DocumentItem = {
      id: tempId,
      title: file.name,
      filePath: `/library/${file.name}`,
      fileType,
      fileSize: fileSizeStr,
      status: 'PROCESSING',
      chunksCount: 0,
      createdAt: new Date().toISOString(),
    };

    setDocuments((prev) => [tempDoc, ...prev]);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/documents', {
        method: 'POST',
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        if (data.document) {
          const savedDoc: DocumentItem = {
            ...data.document,
            status: 'READY',
            chunksCount: Number(data.document.chunksCount ?? 1),
          };
          setDocuments((prev) => prev.map((d) => (d.id === tempId ? savedDoc : d)));
          showToast('success', `"${file.name}" indexed and ready.`);
          return savedDoc;
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        showToast('error', errData.error || `Failed to upload "${file.name}".`);
        setDocuments((prev) => prev.filter((d) => d.id !== tempId));
      }
    } catch {
      showToast('error', `Failed to upload "${file.name}".`);
      setDocuments((prev) => prev.filter((d) => d.id !== tempId));
    }
    return null;
  };

  const handleSaveNote = async (title: string, content: string) => {
    const cleanFilename = title.toLowerCase().endsWith('.md') ? title : `${title}.md`;
    const noteFile = new File([content], cleanFilename, { type: 'text/markdown' });
    const saved = await handleUploadDocument(noteFile);
    if (saved) {
      setActiveTab('documents');
    }
  };

  const handleDocumentAdded = (doc: DocumentItem) => {
    setDocuments((prev) => [doc, ...prev.filter((d) => d.id !== doc.id)]);
  };

  const handleDeleteDocument = async (id: string) => {
    try {
      await fetch(`/api/documents/${id}`, { method: 'DELETE' });
    } catch {}
    setDocuments((prev) => prev.filter((doc) => doc.id !== id));
    showToast('info', 'Removed from library.');
  };

  const handleSendMessage = async (
    text: string,
    selectedDocumentId?: string | string[],
    urls?: string[],
    webSearch?: boolean
  ) => {
    const activeConvId = currentConversationId;
    const targetConvKey = activeConvId || 'NEW';

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    if (currentConvIdRef.current === activeConvId) {
      setMessages((prev) => [...prev, userMsg]);
    }
    setStreamingConvId(targetConvKey);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          model: selectedModel,
          conversationId: activeConvId,
          selectedDocumentId,
          urls: urls ?? [],
          webSearch: webSearch ?? false,
          documentIds: documentsRef.current.map((d) => d.id).filter((id) => !id.startsWith('temp-')),
          guestHistory: messages.map((m) => ({
            role: m.sender === 'user' ? 'user' : 'assistant',
            content: m.content,
          })),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const aiMsg: ChatMessage = {
          id: `msg-${Date.now() + 1}`,
          sender: 'assistant',
          content: data.content,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          citations: data.citations,
        };

        const newConvId = data.conversationId || activeConvId;
        if (
          currentConvIdRef.current === activeConvId ||
          (!activeConvId && (currentConvIdRef.current === null || currentConvIdRef.current === newConvId))
        ) {
          setMessages((prev) => [...prev, aiMsg]);
          if (Array.isArray(data.suggestedFollowUps)) {
            setSuggestedFollowUps(data.suggestedFollowUps);
          }
          if (newConvId && currentConvIdRef.current === null) {
            setCurrentConversationId(newConvId);
          }
        }

        if (userRef.current && data.suggestedTitle && newConvId) {
          setConversations((prev) => {
            const exists = prev.some((c) => c.id === newConvId);
            if (exists) {
              return prev.map((c) => (c.id === newConvId ? { ...c, title: data.suggestedTitle } : c));
            }
            return [{ id: newConvId, title: data.suggestedTitle }, ...prev];
          });
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        showToast('error', errData.error || 'Could not generate response.');
      }
    } catch {
      showToast('error', 'Connection error while contacting AI.');
    } finally {
      setStreamingConvId(null);
    }
  };

  const handleRegenerate = async (
    assistantMsgId: string,
    selectedDocumentId?: string | string[]
  ) => {
    if (streamingConvId !== null) return;
    const assistantIdx = messages.findIndex((m) => m.id === assistantMsgId);
    if (assistantIdx === -1) return;

    let userPromptText = '';
    for (let i = assistantIdx - 1; i >= 0; i--) {
      if (messages[i].sender === 'user') {
        userPromptText = messages[i].content;
        break;
      }
    }
    if (!userPromptText) return;

    const targetConvId = currentConversationId;
    setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId));
    setStreamingConvId(targetConvId || 'NEW');

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userPromptText,
          model: selectedModel,
          conversationId: targetConvId,
          selectedDocumentId: selectedDocumentId ?? ['ALL'],
          documentIds: documentsRef.current.map((d) => d.id).filter((id) => !id.startsWith('temp-')),
          isRetry: true,
          assistantMessageId: assistantMsgId,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const newAiMsg: ChatMessage = {
          id: `msg-${Date.now()}`,
          sender: 'assistant',
          content: data.content,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          citations: data.citations,
        };
        setMessages((prev) => [...prev, newAiMsg]);
        if (Array.isArray(data.suggestedFollowUps)) {
          setSuggestedFollowUps(data.suggestedFollowUps);
        }
      } else {
        showToast('error', 'Could not regenerate response.');
      }
    } catch {
      showToast('error', 'Connection error while retrying.');
    } finally {
      setStreamingConvId(null);
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#FAF9F6] text-[#181A18]">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        documentCount={documents.length}
        onNewChat={handleNewChat}
        conversations={conversations}
        currentConversationId={currentConversationId}
        onSelectConversation={handleSelectConversation}
        onDeleteConversation={handleDeleteConversation}
        user={user}
        onOpenAuthModal={handleOpenAuthModal}
        onLogout={handleLogout}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <Header
          activeTab={activeTab}
          onOpenUpload={() => setActiveTab('documents')}
          onOpenNewNote={() => setIsNoteModalOpen(true)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          selectedModel={selectedModel}
          setSelectedModel={setSelectedModel}
          user={user}
          onOpenAuthModal={handleOpenAuthModal}
        />

        <main
          className={`flex-1 min-h-0 ${
            activeTab === 'chat'
              ? 'overflow-hidden p-0 flex flex-col'
              : 'p-4 sm:p-6 overflow-y-auto'
          }`}
        >
          {activeTab === 'chat' && (
            <ChatInterface
              messages={messages}
              onSendMessage={handleSendMessage}
              onRegenerate={handleRegenerate}
              isStreaming={isCurrentChatStreaming}
              onShowToast={showToast}
              documents={documents}
              suggestedFollowUps={suggestedFollowUps}
              onUploadDocument={handleUploadDocument}
              onOpenNewNote={() => setIsNoteModalOpen(true)}
              selectedModel={selectedModel}
            />
          )}

          {activeTab === 'documents' && (
            <DocumentManager
              documents={documents}
              onUploadDocument={handleUploadDocument}
              onDocumentAdded={handleDocumentAdded}
              onDeleteDocument={handleDeleteDocument}
              onOpenNewNote={() => setIsNoteModalOpen(true)}
              onShowToast={showToast}
            />
          )}

          {activeTab === 'dashboard' && (
            <OverviewStats
              documents={documents}
              setActiveTab={setActiveTab}
              onOpenNewNote={() => setIsNoteModalOpen(true)}
              user={user}
            />
          )}

          {activeTab === 'graph' && <KnowledgeGraph documents={documents} user={user} />}

          {activeTab === 'analytics' && <RagAnalytics documents={documents} user={user} />}
        </main>
      </div>

      <AuthModal
        isOpen={isAuthModalOpen}
        initialMode={authModalInitialMode}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
        onShowToast={showToast}
      />

      <NoteEditorModal
        isOpen={isNoteModalOpen}
        onClose={() => setIsNoteModalOpen(false)}
        onSaveNote={handleSaveNote}
      />

      <ToastContainer toasts={toasts} onDismiss={handleDismissToast} />
    </div>
  );
}
