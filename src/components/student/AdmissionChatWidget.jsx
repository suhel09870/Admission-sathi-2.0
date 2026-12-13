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

export default function AdmissionChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([welcomeMessage]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      listRef.current?.scrollTo({
        top: listRef.current.scrollHeight,
        behavior: "smooth"
      });
      inputRef.current?.focus();
    }
  }, [open, messages, sending]);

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

    setMessages((current) => {
      const last = current[current.length - 1];
      if (last?.role === "user" && last.content === question) {
        return current;
      }
      return [...current, { role: "user", content: question }];
    });
    setInput("");
    setError("");
    setSending(true);

    try {
      const { data, error: invokeError } =
        await supabase.functions.invoke("admission-assistant", {
          body: {
            question,
            messages: conversation
          }
        });

      if (invokeError) throw invokeError;
      if (!data?.answer) {
        throw new Error(data?.error || "No answer received.");
      }

      setMessages((current) => [
        ...current,
        { role: "assistant", content: data.answer }
      ]);
    } catch (requestError) {
      console.error("Admission AI error:", requestError);
      setError(
        "AI assistant abhi response nahi de pa raha. Please thodi der baad try karein."
      );
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendMessage();
  }

  function clearChat() {
    if (sending) return;
    setMessages([welcomeMessage]);
    setError("");
  }

  return (
    <div className="admission-chat-widget">
      {open && (
        <section
          className="admission-chat-window"
          role="dialog"
          aria-label="Admission Saathi AI chat"
          aria-modal="false"
        >
          <header className="admission-chat-header">
            <div className="admission-chat-brand">
              <span className="admission-chat-avatar">
                <span>AS</span><i>✦</i>
              </span>
              <div className="admission-chat-brand-copy">
                <strong>Admission Saathi <em>AI</em></strong>
                <span><i /> Your personal admission guide</span>
              </div>
            </div>
            <div className="admission-chat-header-actions">
              <button type="button" onClick={clearChat}
                disabled={sending} aria-label="Start new conversation"
                title="New conversation">＋</button>
              <button type="button" onClick={() => setOpen(false)}
                aria-label="Close chat" title="Close chat">×</button>
            </div>
          </header>

          <div className="admission-chat-messages" ref={listRef}
            aria-live="polite">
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
                  sendMessage(messages[messages.length - 1]?.content || "")
                }>Retry</button>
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

          <form className="admission-chat-input-area"
            onSubmit={handleSubmit}>
            <textarea
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  handleSubmit(event);
                }
              }}
              placeholder="Ask anything about admissions..."
              rows={1}
              maxLength={1500}
              disabled={sending}
              aria-label="Your message"
            />
            <button type="submit" disabled={sending || !input.trim()}
              aria-label="Send message">➤</button>
            <small>AI guidance can make mistakes. Verify official admission rules.</small>
          </form>
        </section>
      )}

      {!open && (
        <>
          <button
            type="button"
            className="admission-chat-launcher"
            onClick={() => setOpen(true)}
            aria-label="Chat with Admission Saathi AI"
            aria-expanded={false}
          >
            <span>✦</span><i>AI</i>
          </button>
          <span className="admission-chat-launcher-label">
            Ask Admission AI
          </span>
        </>
      )}
    </div>
  );
}
