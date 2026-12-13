import { useEffect, useRef, useState } from "react";
import { supabase } from "../../lib/supabase";

const welcomeMessage = {
  role: "assistant",
  content: "Hello! Main Admission Saathi AI hoon. Colleges, courses, eligibility, scholarships aur admission process mein aapki help kar sakta hoon. Aap kya jaanna chahenge?"
};

const suggestions = [
  "Suggest colleges for me",
  "Scholarship options",
  "Admission process",
  "Entrance exam guidance"
];

function getChatTitle(content) {
  const clean = content.trim().replace(/\s+/g, " ");
  return clean.length > 38 ? `${clean.slice(0, 38)}…` : clean;
}

export default function AdmissionChatWidget() {
  const [open, setOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [messages, setMessages] = useState([welcomeMessage]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [userId, setUserId] = useState(null);
  const [chats, setChats] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const [loadingChats, setLoadingChats] = useState(false);
  const [menuChatId, setMenuChatId] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  async function loadChats(uid) {
    if (!uid) return;
    setLoadingChats(true);
    const { data, error: queryError } = await supabase
      .from("admission_chat_conversations")
      .select("id, title, messages, is_pinned, is_archived, created_at, updated_at")
      .eq("user_id", uid)
      .order("updated_at", { ascending: false });

    if (queryError) {
      console.error("Chat history load error:", queryError);
      setError("Chat history load nahi ho paayi. Database setup verify karein.");
    } else {
      setChats(data || []);
    }
    setLoadingChats(false);
  }

  useEffect(() => {
    let mounted = true;

    async function initialise() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!mounted) return;
      setUserId(user?.id || null);
      if (user?.id) await loadChats(user.id);
    }

    initialise();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!mounted) return;
        const uid = session?.user?.id || null;
        setUserId(uid);
        setChats([]);
        setActiveChatId(null);
        setMessages([welcomeMessage]);
        if (uid) loadChats(uid);
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (open) {
      listRef.current?.scrollTo({
        top: listRef.current.scrollHeight,
        behavior: "smooth"
      });
      inputRef.current?.focus();
    }
  }, [open, messages, sending]);

  async function persistMessages(chatId, nextMessages, title) {
    if (!userId) return chatId;

    const payload = {
      user_id: userId,
      title: title || "New conversation",
      messages: nextMessages,
      updated_at: new Date().toISOString()
    };

    let result;
    if (chatId) {
      result = await supabase
        .from("admission_chat_conversations")
        .update(payload)
        .eq("id", chatId)
        .eq("user_id", userId)
        .select()
        .single();
    } else {
      result = await supabase
        .from("admission_chat_conversations")
        .insert(payload)
        .select()
        .single();
    }

    if (result.error) throw result.error;

    const saved = result.data;
    setActiveChatId(saved.id);
    setChats((current) => [
      saved,
      ...current.filter((chat) => chat.id !== saved.id)
    ]);
    return saved.id;
  }

  async function sendMessage(value = input) {
    const question = value.trim();
    if (!question || sending) return;

    const previousMessages = messages.filter((item) =>
      item.role === "user" || item.role === "assistant"
    ).slice(-10);

    const lastMessage = previousMessages[previousMessages.length - 1];
    const isRetry = Boolean(
      error && lastMessage?.role === "user" &&
      lastMessage.content === question
    );

    const conversation = isRetry
      ? previousMessages
      : [...previousMessages, { role: "user", content: question }];

    const nextTitle = activeChatId
      ? chats.find((chat) => chat.id === activeChatId)?.title || getChatTitle(question)
      : getChatTitle(question);

    setMessages((current) => {
      const last = current[current.length - 1];
      if (last?.role === "user" && last.content === question) return current;
      return [...current, { role: "user", content: question }];
    });
    setInput("");
    setError("");
    setSending(true);

    let savedChatId = activeChatId;

    try {
      if (userId) {
        savedChatId = await persistMessages(
          savedChatId,
          conversation,
          nextTitle
        );
      }

      const { data, error: invokeError } =
        await supabase.functions.invoke("admission-assistant", {
          body: { question, messages: conversation }
        });

      if (invokeError) throw invokeError;
      if (!data?.answer) {
        throw new Error(data?.error || "No answer received.");
      }

      const completedMessages = [
        ...conversation,
        { role: "assistant", content: data.answer }
      ];
      setMessages(completedMessages);

      if (userId) {
        await persistMessages(savedChatId, completedMessages, nextTitle);
      }
    } catch (requestError) {
      console.error("Admission AI error:", requestError);
      setError(
        "AI assistant abhi response nahi de pa raha. Please thodi der baad try karein."
      );
      if (userId) {
        try {
          await persistMessages(savedChatId, conversation, nextTitle);
        } catch (saveError) {
          console.error("Chat save error:", saveError);
        }
      }
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendMessage();
  }

  function startNewChat() {
    if (sending) return;
    setActiveChatId(null);
    setMessages([welcomeMessage]);
    setInput("");
    setError("");
    setMenuChatId(null);
    setSidebarOpen(false);
  }

  function openChat(chat) {
    if (sending) return;
    setActiveChatId(chat.id);
    setMessages(
      Array.isArray(chat.messages) && chat.messages.length
        ? chat.messages
        : [welcomeMessage]
    );
    setError("");
    setMenuChatId(null);
    setSidebarOpen(false);
  }

  async function updateChat(chatId, changes) {
    const { data, error: updateError } = await supabase
      .from("admission_chat_conversations")
      .update({ ...changes, updated_at: new Date().toISOString() })
      .eq("id", chatId)
      .eq("user_id", userId)
      .select()
      .single();

    if (updateError) {
      console.error("Chat update error:", updateError);
      setError("Chat update nahi ho paaya. Please dobara try karein.");
      return;
    }

    setChats((current) =>
      current.map((chat) => chat.id === chatId ? data : chat)
    );
    setMenuChatId(null);
  }

  async function renameChat(chat) {
    const title = window.prompt("Conversation ka naam:", chat.title);
    if (title === null) return;
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Chat title khaali nahi ho sakta.");
      return;
    }
    await updateChat(chat.id, { title: cleanTitle.slice(0, 80) });
  }

  async function deleteChat(chat) {
    if (!window.confirm(`"${chat.title}" conversation permanently delete karein?`)) {
      setMenuChatId(null);
      return;
    }

    const { error: deleteError } = await supabase
      .from("admission_chat_conversations")
      .delete()
      .eq("id", chat.id)
      .eq("user_id", userId);

    if (deleteError) {
      setError("Conversation delete nahi ho paayi.");
      return;
    }

    setChats((current) => current.filter((item) => item.id !== chat.id));
    if (activeChatId === chat.id) startNewChat();
    setMenuChatId(null);
  }

  const visibleChats = chats.filter((chat) =>
    showArchived ? chat.is_archived : !chat.is_archived
  );
  const pinnedChats = visibleChats.filter((chat) => chat.is_pinned);
  const recentChats = visibleChats.filter((chat) => !chat.is_pinned);

  function renderChatItem(chat) {
    return (
      <div className={`admission-chat-history-item${activeChatId === chat.id ? " active" : ""}`}
        key={chat.id}>
        <button type="button" className="admission-chat-history-select"
          onClick={() => openChat(chat)} title={chat.title}>
          <span className="admission-chat-history-icon">▤</span>
          <span className="admission-chat-history-title">{chat.title}</span>
          {chat.is_pinned && <span className="admission-chat-pin-mark">⌖</span>}
        </button>
        <button type="button" className="admission-chat-more"
          aria-label={`Options for ${chat.title}`}
          aria-expanded={menuChatId === chat.id}
          onClick={() => setMenuChatId(menuChatId === chat.id ? null : chat.id)}>
          ⋯
        </button>
        {menuChatId === chat.id && (
          <div className="admission-chat-menu">
            <button type="button" onClick={() =>
              updateChat(chat.id, { is_pinned: !chat.is_pinned })}>
              {chat.is_pinned ? "Unpin chat" : "Pin chat"}
            </button>
            <button type="button" onClick={() => renameChat(chat)}>Rename</button>
            <button type="button" onClick={() =>
              updateChat(chat.id, { is_archived: !chat.is_archived })}>
              {chat.is_archived ? "Restore chat" : "Archive chat"}
            </button>
            <button type="button" className="danger"
              onClick={() => deleteChat(chat)}>Delete</button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="admission-chat-widget">
      {open && (
        <section className={`admission-chat-window${sidebarOpen ? " sidebar-visible" : ""}`}
          role="dialog" aria-label="Admission Saathi AI chat" aria-modal="false">
          <header className="admission-chat-header">
            <button type="button" className="admission-chat-sidebar-toggle"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label="Toggle conversation history" title="Chat history">☰</button>
            <div className="admission-chat-brand">
              <span className="admission-chat-avatar"><span>AS</span><i>✦</i></span>
              <div className="admission-chat-brand-copy">
                <strong>Admission Saathi <em>AI</em></strong>
                <span><i /> Your personal admission guide</span>
              </div>
            </div>
            <div className="admission-chat-header-actions">
              <button type="button" onClick={startNewChat}
                disabled={sending} aria-label="Start new conversation"
                title="New conversation">＋</button>
              <button type="button" onClick={() => setOpen(false)}
                aria-label="Close chat" title="Close chat">×</button>
            </div>
          </header>

          <div className="admission-chat-workspace">
            <aside className={`admission-chat-sidebar${sidebarOpen ? " is-open" : ""}`}>
              <button type="button" className="admission-chat-new-button"
                onClick={startNewChat} disabled={sending}>
                <span>＋</span> New chat
              </button>

              <div className="admission-chat-history-scroll">
                {loadingChats && <p className="admission-chat-history-empty">Loading conversations…</p>}

                {!loadingChats && pinnedChats.length > 0 && (
                  <section className="admission-chat-history-section">
                    <h4><span>⌖</span> Pinned</h4>
                    {pinnedChats.map(renderChatItem)}
                  </section>
                )}

                {!loadingChats && recentChats.length > 0 && (
                  <section className="admission-chat-history-section">
                    <h4>Recent</h4>
                    {recentChats.map(renderChatItem)}
                  </section>
                )}

                {!loadingChats && visibleChats.length === 0 && (
                  <p className="admission-chat-history-empty">
                    Abhi koi saved conversation nahi hai.
                  </p>
                )}
              </div>

              <button type="button" className="admission-chat-archive-toggle"
                onClick={() => { setShowArchived(!showArchived); setMenuChatId(null); }}>
                <span>▣</span> {showArchived ? "Show recent chats" : "Archived chats"}
              </button>
              {!userId && (
                <p className="admission-chat-signin-note">
                  Chat history save karne ke liye student account mein sign in karein.
                </p>
              )}
            </aside>

            <div className="admission-chat-main">
              <div className="admission-chat-messages" ref={listRef} aria-live="polite">
                <div className="admission-chat-date">ADMISSION SAATHI SUPPORT</div>

                {messages.map((message, index) => (
                  <div key={`${index}-${message.role}`}
                    className={`admission-chat-message ${message.role}${index === 0 ? " is-welcome" : ""}`}>
                    {message.role === "assistant" && (
                      <span className="admission-chat-message-avatar">✦</span>
                    )}
                    <div className="admission-chat-bubble">
                      {index === 0 ? (
                        <>
                          <span className="admission-chat-welcome-tag">
                            <span>✦</span> YOUR ADMISSION COPILOT
                          </span>
                          <strong className="admission-chat-welcome-title">
                            Let's find your <span>right path.</span>
                          </strong>
                          <p>{message.content}</p>
                          <div className="admission-chat-welcome-note">
                            <span>✓</span> Guidance backed by verified admission data
                          </div>
                        </>
                      ) : message.content}
                    </div>
                  </div>
                ))}

                {sending && (
                  <div className="admission-chat-message assistant">
                    <span className="admission-chat-message-avatar">✦</span>
                    <div className="admission-chat-bubble admission-chat-typing">
                      <span /><span /><span />
                      <small>Preparing your answer...</small>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="admission-chat-error" role="alert">
                    {error}
                    <button type="button" onClick={() =>
                      sendMessage(messages[messages.length - 1]?.content || "")}>
                      Retry
                    </button>
                  </div>
                )}

                {messages.length === 1 && !sending && (
                  <div className="admission-chat-suggestions">
                    <span>QUICK QUESTIONS</span>
                    {suggestions.map((suggestion) => (
                      <button key={suggestion} type="button"
                        onClick={() => sendMessage(suggestion)}>
                        {suggestion} <span>↗</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <form className="admission-chat-input-area" onSubmit={handleSubmit}>
                <textarea ref={inputRef} value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      handleSubmit(event);
                    }
                  }}
                  placeholder="Ask anything about admissions..."
                  rows={1} maxLength={1500} disabled={sending}
                  aria-label="Your message" />
                <button type="submit" disabled={sending || !input.trim()}
                  aria-label="Send message">➤</button>
                <small>AI guidance can make mistakes. Verify official admission rules.</small>
              </form>
            </div>
          </div>
        </section>
      )}

      {!open && (
        <>
          <button type="button" className="admission-chat-launcher"
            onClick={() => { setOpen(true); setSidebarOpen(true); }}
            aria-label="Chat with Admission Saathi AI" aria-expanded={false}>
            <span>✦</span><i>AI</i>
          </button>
          <span className="admission-chat-launcher-label">Ask Admission AI</span>
        </>
      )}
    </div>
  );
}
