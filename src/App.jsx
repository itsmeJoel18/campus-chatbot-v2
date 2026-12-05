import { useState, useRef, useEffect } from 'react';
import {
  RotateCcw,
  User,
  Bot,
  AlertCircle,
  Send,
  GraduationCap,
} from 'lucide-react';

const WELCOME =
  "Hi! I've read the PDF documents in your library. Ask me anything about them — characters, plot, chapters, quotes, themes, or specific details.";

const QUICK_PROMPTS = [
  'Summarize the story in 5 points',
  'Who are the main characters?',
  'What happens in Chapter 1?',
  'Why is the book titled that?',
];

const SMALL_WORDS = new Set(['a', 'an', 'and', 'the', 'of', 'in', 'on', 'for', 'to', 'with']);

function prettyName(name) {
  return name
    .replace(/\.pdf$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (index > 0 && SMALL_WORDS.has(lower)) return lower;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

function describeDocument(entry) {
  const title = entry.title || prettyName(entry.name);
  return entry.author ? `${title} by ${entry.author}` : title;
}

export default function CampusChatbot() {
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [health, setHealth] = useState(null);
  const sendingRef = useRef(false);
  const [messages, setMessages] = useState([
    { role: 'model', text: WELCOME, isWelcome: true },
  ]);

  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch('/api/health');
        const data = await response.json().catch(() => ({}));
        if (cancelled) return;
        if (!response.ok) {
          setHealth({ status: 'error', error: data.error || 'The document library is unavailable.' });
          return;
        }
        setHealth(data);
        const entries =
          Array.isArray(data.library) && data.library.length
            ? data.library
            : (data.documents || []).map((name) => ({ name }));
        if (entries.length) {
          const titles = entries.map(describeDocument).join(', ');
          setMessages((prev) =>
            prev.length === 1 && prev[0].isWelcome
              ? [
                  {
                    role: 'model',
                    text: `Hi! I've read ${titles}. Ask me anything about them — characters, plot, chapters, quotes, themes, or specific details.`,
                    isWelcome: true,
                  },
                ]
              : prev
          );
        }
      } catch {
        if (!cancelled) {
          setHealth({ status: 'error', error: 'Could not reach the backend. Is it running?' });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSend = async (customText) => {
    const question = (customText ?? input).trim();
    if (!question || sendingRef.current) return;

    sendingRef.current = true;
    setError(null);
    setIsLoading(true);

    // Do not send the synthetic greeting as chat history.
    const history = messages
      .filter((message) => !message.isWelcome)
      .slice(-10)
      .map(({ role, text }) => ({ role, text: text.slice(0, 2000) }));

    setMessages((prev) => [...prev, { role: 'user', text: question }]);
    setInput('');

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: question, history }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || `Request failed (${response.status})`);
      }
      if (!data.reply || typeof data.reply !== 'string') {
        throw new Error('The AI returned an empty response.');
      }
      if (data.mode && health?.mode && data.mode !== health.mode) {
        setHealth((prev) => (prev ? { ...prev, mode: data.mode } : prev));
      }
      setMessages((prev) => [...prev, { role: 'model', text: data.reply }]);
    } catch (err) {
      setError(err.message || 'Unable to connect to the chatbot.');
      setMessages((prev) => prev.slice(0, -1));
      setInput(question);
    } finally {
      sendingRef.current = false;
      setIsLoading(false);
    }
  };

  const resetChat = () => {
    if (sendingRef.current) return;
    setMessages([{ role: 'model', text: WELCOME, isWelcome: true }]);
    setInput('');
    setError(null);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const documents = health?.documents ?? [];
  const library = health?.library ?? [];
  const documentLabels = library.length
    ? library.map(describeDocument)
    : documents.map(prettyName);
  const isGemini = health?.mode === 'gemini';
  const isOffline = health?.mode === 'offline';
  const isUnavailable = health?.status === 'error';

  return (
    <div className="flex h-full flex-col bg-slate-50">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-3.5">
        <div className="flex items-center gap-2">
          <GraduationCap className="h-6 w-6 text-indigo-600" />
          <h1 className="text-base font-semibold text-indigo-600">CampusGuide AI</h1>
        </div>

        <button
          type="button"
          onClick={resetChat}
          disabled={isLoading}
          className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          New Chat
        </button>
      </header>

      {/* Main Chat Content */}
      <main className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="mx-auto max-w-3xl space-y-5">
          {isUnavailable ? (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">Backend unavailable</p>
                <p className="mt-1 text-xs text-red-700">
                  {health?.error || 'Start the server with "npm run dev".'}
                </p>
              </div>
            </div>
          ) : (
            <div
              className={`rounded-xl border px-4 py-3 text-sm ${
                isOffline
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-indigo-100 bg-indigo-50 text-indigo-900'
              }`}
            >
              <p className="font-semibold">
                {isGemini
                  ? 'Gemini mode — full conversational answers'
                  : isOffline
                    ? 'Offline mode — answers pulled from the PDF text'
                    : 'Connecting to the document library...'}
              </p>
              <p className={`mt-1 text-xs ${isOffline ? 'text-amber-700' : 'text-indigo-700'}`}>
                {isOffline
                  ? 'Add a real GEMINI_API_KEY in .env to have the assistant read the whole PDF and answer naturally.'
                  : 'Answers are generated from the PDF documents configured in the backend. Verify important details against the source.'}
              </p>
              {documentLabels.length > 0 && (
                <p className="mt-2 text-xs font-medium">
                  Loaded: {documentLabels.join(', ')}
                </p>
              )}
            </div>
          )}

          <div className="space-y-4 pt-2">
            {messages.map((msg, index) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={index}
                  className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      isUser ? 'bg-indigo-600 text-white' : 'bg-emerald-600 text-white shadow-xs'
                    }`}
                  >
                    {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                  </div>
                  <div
                    className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-xs ${
                      isUser
                        ? 'rounded-tr-none bg-indigo-600 text-white'
                        : 'rounded-tl-none border border-slate-200 bg-white text-slate-800'
                    }`}
                  >
                    <span className="whitespace-pre-wrap break-words">{msg.text}</span>
                  </div>
                </div>
              );
            })}

            {isLoading && (
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="flex items-center gap-2 rounded-2xl rounded-tl-none border border-slate-200 bg-white px-4 py-3 shadow-xs">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500"></span>
                  <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500 [animation-delay:0.2s]"></span>
                  <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-500 [animation-delay:0.4s]"></span>
                  <span className="ml-2 text-xs font-medium text-slate-400">
                    Reading the document...
                  </span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>
      </main>

      {/* Suggested Queries Chips */}
      <div className="bg-slate-50 px-6 py-2">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-400">Try asking:</span>
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              onClick={() => handleSend(prompt)}
              disabled={isLoading}
              className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs text-slate-600 transition hover:border-indigo-400 hover:text-indigo-600 disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Input Area */}
      <footer className="border-t border-slate-200 bg-white p-4">
        <div className="mx-auto flex max-w-3xl items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            placeholder="Ask anything about the books..."
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 placeholder-slate-400 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 disabled:opacity-50"
          />
          <button
            onClick={() => handleSend()}
            disabled={isLoading || !input.trim()}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-100 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Send message"
          >
            <Send className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-2 text-center text-[11px] text-slate-400">
          {documentLabels.length > 0
            ? `Answers come from: ${documentLabels.join(', ')}`
            : 'Answers come from the PDF documents in your library.'}
        </p>
      </footer>
    </div>
  );
}
