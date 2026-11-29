// Grounded accessible AI assistant chat view with provenance, suggestions, safety cards, and retry.
import { useEffect, useRef, useState, type FormEvent, type ReactElement } from 'react';
import type { AqiCategory, VulnerabilityGroup } from '../../domain/types.js';
import type { HourlyAirQualityPoint } from '../../services/openMeteo.types.js';
import type { PollutantValues } from '../dashboard/PollutantCard.js';
import { getErrorMessage } from '../../utils/error.js';
import { logError } from '../../utils/logger.js';
import { Button } from '../../components/ui/Button.js';
import { ChatMessageBubble } from './ChatMessageBubble.js';
import { fetchChatReply } from './chatContext.js';
import { clearChatHistory, detectDevanagariLang, loadChatHistory, PROMPT_SUGGESTIONS, saveChatHistory, type ChatMessage } from './chatUtils.js';

/** Props for ChatView component. */
export interface ChatViewProps {
  readonly aqi: number;
  readonly category: AqiCategory;
  readonly cityName: string;
  readonly pollutants?: PollutantValues;
  readonly hourlyPoints?: readonly HourlyAirQualityPoint[];
  readonly vulnerability?: VulnerabilityGroup;
}

function ChatHeader(props: { title: string; disclaimer: string; onClear: () => void }): ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 id="chat-heading" className="text-lg font-bold">{props.title}</h2>
        <p className="text-xs text-neutral-600 dark:text-neutral-300">{props.disclaimer}</p>
      </div>
      <button
        type="button"
        onClick={props.onClear}
        className="rounded-full border border-slate-400 dark:border-neutral-600 bg-slate-100 hover:bg-slate-200/80 text-slate-800 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:text-neutral-200 px-3.5 py-1.5 min-h-[44px] sm:min-h-[32px] text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-slate-900/15"
      >
        Clear Chat
      </button>
    </div>
  );
}

/**
 * Accessible grounded assistant chat interface with debounce guard, safety triage styling, and retry.
 *
 * @param props - Active air quality context for grounded responses.
 * @returns Accessible chat section element.
 */
export function ChatView({ aqi, category, cityName, pollutants, hourlyPoints, vulnerability }: ChatViewProps): ReactElement {
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadChatHistory());
  const [input, setInput] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [failedPrompt, setFailedPrompt] = useState<string | null>(null);
  const inFlightRef = useRef<boolean>(false);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => () => { abortRef.current?.abort(); }, []);
  useEffect(() => {
    if (messages.length === 0) clearChatHistory();
    else saveChatHistory(messages);
    endRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (rawText: string): Promise<void> => {
    const trimmed = rawText.trim();
    if (!trimmed || inFlightRef.current) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    inFlightRef.current = true;
    setIsLoading(true);
    setErrorMsg(null);
    setFailedPrompt(null);
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: trimmed }]);
    setInput('');
    try {
      const botMsg = await fetchChatReply({ aqi, category, cityName, userText: trimmed, signal: controller.signal, pollutants, hourlyPoints, vulnerability, history: messages });
      if (!controller.signal.aborted) setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      if (controller.signal.aborted) return;
      logError('Assistant chat request failed', { action: 'sendChatMessage', error: getErrorMessage(err) });
      setErrorMsg('Unable to send message. Please check your connection and retry.');
      setFailedPrompt(trimmed);
    } finally {
      if (abortRef.current === controller) { inFlightRef.current = false; setIsLoading(false); }
    }
  };

  const handleClear = (): void => {
    abortRef.current?.abort();
    abortRef.current = null;
    inFlightRef.current = false;
    setIsLoading(false);
    setMessages([]);
    setErrorMsg(null);
    clearChatHistory();
  };

  return (
    <section aria-labelledby="chat-heading" className="space-y-4">
      <div className="space-y-2.5">
        <ChatHeader title="Grounded Air Quality Assistant" disclaimer="Informational exposure guidance only. Not medical advice." onClear={handleClear} />
        <div className="flex flex-wrap gap-2" aria-label="Prompt suggestions">
          {PROMPT_SUGGESTIONS.map((chip) => <Button key={chip} size="sm" variant="secondary" lang={detectDevanagariLang(chip)} disabled={isLoading} onClick={() => void sendMessage(chip)}>{chip}</Button>)}
        </div>
      </div>

      <div role="log" aria-live="polite" aria-relevant="additions" aria-busy={isLoading} className="py-3 flex flex-col space-y-3">
        {messages.length === 0 ? <p className="text-xs text-neutral-500 dark:text-neutral-400">Ask a question about today&apos;s air quality in {cityName} or choose a suggestion above.</p> : messages.map((m) => <ChatMessageBubble key={m.id} msg={m} isLoading={isLoading} onRetry={(p) => void sendMessage(p)} onSuggestion={(s) => void sendMessage(s)} />)}
        {isLoading && <p className="text-xs font-medium text-sky-700 dark:text-sky-300">Thinking...</p>}
        <div ref={endRef} />
      </div>

      <div className="sticky bottom-4 bg-white/95 dark:bg-neutral-900/95 backdrop-blur-sm pt-3 pb-2 border-t border-slate-100 dark:border-neutral-800 space-y-2">
        {errorMsg && (
          <div role="alert" className="p-3 rounded-lg border border-rose-400 bg-rose-50 dark:bg-rose-950/50 text-xs text-rose-900 dark:text-rose-100 flex items-center justify-between gap-2">
            <span>{errorMsg}</span>
            {failedPrompt && <Button size="sm" variant="outline" onClick={() => void sendMessage(failedPrompt)}>Retry</Button>}
          </div>
        )}
        <form onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); void sendMessage(input); }} className="flex flex-col sm:flex-row gap-2">
          <label htmlFor="chat-input" className="sr-only">Ask the Saans air quality assistant</label>
          <input id="chat-input" type="text" maxLength={1000} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about ventilation, masks, or outdoor safety..." className="flex-1 min-h-[44px] rounded-full border border-slate-400 dark:border-neutral-600 bg-slate-50 dark:bg-neutral-800 px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-600 dark:placeholder:text-neutral-300 focus:bg-white dark:focus:bg-neutral-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15" />
          <Button type="submit" variant="primary" disabled={isLoading || !input.trim()}>{isLoading ? 'Sending...' : 'Send'}</Button>
        </form>
      </div>
    </section>
  );
}
