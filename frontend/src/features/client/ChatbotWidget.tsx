import axios from "axios";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { getApiErrorMessage } from "../../api/axios";
import { fetchChatQuota, sendChatMessage } from "../../api/chat.api";
import { useAuth } from "../../context/AuthContext";
import type { ChatDogCard, ChatMessage, ChatQuota } from "../../types";
import "./chatbot.css";

interface DisplayMessage extends ChatMessage {
  id: string;
  dogs?: ChatDogCard[];
}

function formatResetTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const now = new Date();
  const timeStr = date.toLocaleTimeString("ro-RO", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const isTomorrow =
    date.getFullYear() === tomorrow.getFullYear() &&
    date.getMonth() === tomorrow.getMonth() &&
    date.getDate() === tomorrow.getDate();

  if (isToday) return `azi la ${timeStr}`;
  if (isTomorrow) return `mâine la ${timeStr}`;
  const dateStr = date.toLocaleDateString("ro-RO", {
    day: "2-digit",
    month: "short",
  });
  return `${dateStr}, ${timeStr}`;
}

export function ChatbotWidget() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quota, setQuota] = useState<ChatQuota | null>(null);

  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  // Refresh quota whenever popup opens or auth user changes (20/day logged in vs 10/day anonymous)
  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();

    fetchChatQuota(controller.signal)
      .then((nextQuota) => {
        setQuota(nextQuota);
      })
      .catch(() => {
        // Ignore silent quota fetch errors; send will surface any connectivity issue
      });

    return () => controller.abort();
  }, [isOpen, user?.id]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  // Auto-scroll to newest message
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, sending, isOpen]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const isOutOfQuota = quota !== null && quota.remaining <= 0;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending || isOutOfQuota) return;

    const userMsg: DisplayMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
    };

    const nextHistory: ChatMessage[] = [
      ...messages.map(({ role, text }) => ({ role, text })),
      { role: "user", text: trimmed },
    ];

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setError(null);
    setSending(true);

    try {
      const res = await sendChatMessage(nextHistory);
      setQuota(res.quota);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: res.reply,
          dogs: res.dogs,
        },
      ]);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const errData = err.response?.data as
          | { detail?: string; quota?: ChatQuota }
          | undefined;
        if (errData?.quota) {
          setQuota(errData.quota);
        }
      }
      // Remove the unsent user message from history and restore input so user can retry
      setMessages((prev) => prev.filter((m) => m.id !== userMsg.id));
      setInput(trimmed);
      setError(
        getApiErrorMessage(
          err,
          "Asistentul nu a putut răspunde acum. Încearcă din nou."
        )
      );
    } finally {
      setSending(false);
    }
  }

  function handleDogClick(dogId: number) {
    setIsOpen(false);
    navigate(`/caini?dog=${dogId}`);
  }

  return (
    <div className="chatbot-root">
      {isOpen && (
        <section
          className="chatbot-popup"
          role="dialog"
          aria-label="Asistent AI pentru adopții"
        >
          <header className="chatbot-header">
            <div className="chatbot-header__brand">
              <img
                src="/images/aizorel.png"
                alt="AI-zorel"
                className="chatbot-header__avatar"
              />
              <div>
                <h2 className="chatbot-title">AI-zorel</h2>
                <span className="chatbot-subtitle">
                  Prietenul tău AI · CGCFS Cluj-Napoca
                </span>
              </div>
            </div>
            <button
              type="button"
              className="chatbot-close"
              onClick={() => setIsOpen(false)}
              aria-label="Închide chat-ul"
            >
              ✕
            </button>
          </header>

          <div className="chatbot-messages" ref={listRef}>
            {messages.length === 0 && (
              <div className="chatbot-welcome">
                <p>
                  Ham-ham! Eu sunt <strong>AI-zorel</strong> 🐾 Întreabă-mă și
                  te ajut să descoperi care dintre prietenii mei căței din
                  adăpost ți se potrivește cel mai bine! Spune-mi cum locuiești
                  (apartament sau curte), cât timp ai pentru plimbări sau dacă
                  ai copii ori alte animale.
                </p>
              </div>
            )}

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`chatbot-msg chatbot-msg--${msg.role}`}
              >
                <p className="chatbot-msg__text">{msg.text}</p>
                {msg.dogs && msg.dogs.length > 0 && (
                  <div className="chatbot-msg__dogs">
                    {msg.dogs.map((dog) => {
                      const dogLabel = dog.box_number
                        ? /^boxa\b/i.test(dog.box_number)
                          ? dog.box_number
                          : `Boxa ${dog.box_number}`
                        : dog.name || `Câine #${dog.id}`;
                      return (
                        <button
                          key={dog.id}
                          type="button"
                          className="chatbot-dog-chip"
                          onClick={() => handleDogClick(dog.id)}
                        >
                          {dogLabel} · {dog.breed} →
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="chatbot-msg chatbot-msg--assistant">
                <p className="chatbot-msg__text chatbot-msg__typing">
                  Se gândește...
                </p>
              </div>
            )}
          </div>

          <form className="chatbot-composer" onSubmit={handleSubmit}>
            <p className="chatbot-hint">
              Întreabă-l pe AI-zorel ce prieten blănos ți s-ar potrivi.
            </p>

            {quota && (
              <p
                className={`chatbot-quota ${
                  isOutOfQuota ? "chatbot-quota--empty" : ""
                }`}
              >
                {quota.status === "site_limit" ? (
                  <>
                    Limita zilnică a site-ului a fost atinsă · Resetare:{" "}
                    <strong>{formatResetTime(quota.resets_at)}</strong>
                  </>
                ) : (
                  <>
                    <strong>
                      {quota.remaining} / {quota.limit}
                    </strong>{" "}
                    {quota.remaining === 1
                      ? "întrebare rămasă"
                      : "întrebări rămase"}{" "}
                    · Resetare:{" "}
                    <strong>{formatResetTime(quota.resets_at)}</strong>
                  </>
                )}
              </p>
            )}

            {error && (
              <p className="chatbot-error" role="alert">
                {error}
              </p>
            )}

            <div className="chatbot-input-row">
              <textarea
                ref={inputRef}
                className="chatbot-input"
                rows={2}
                maxLength={500}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder="Ex: Locuiesc la apartament și lucrez de acasă..."
                disabled={sending || isOutOfQuota}
                aria-label="Scrie un mesaj pentru asistentul AI"
              />
              <button
                type="submit"
                className="chatbot-send"
                disabled={sending || isOutOfQuota || !input.trim()}
              >
                Trimite
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="chatbot-launcher">
        {!isOpen && (
          <img
            src="/images/aizorel.png"
            alt=""
            aria-hidden="true"
            className="chatbot-mascot"
            onClick={() => setIsOpen(true)}
          />
        )}
        <button
          type="button"
          className="chatbot-fab"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-label={isOpen ? "Închide AI-zorel" : "Deschide AI-zorel"}
        >
          {isOpen ? (
            <span aria-hidden="true">✕</span>
          ) : (
            <>
              <svg
                viewBox="0 0 24 24"
                width="19"
                height="19"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              <span>Întreabă AI-zorel</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
