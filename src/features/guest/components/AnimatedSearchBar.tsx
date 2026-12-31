import { AnimatePresence, motion } from 'framer-motion';
import { Mic, MicOff, Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const DEFAULT_SUGGESTIONS = [
  'Extra towels',
  'Drinking water',
  'AC problem',
  'Room cleaning',
  'Toothbrush',
  'Extra pillow',
];

interface AnimatedSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  suggestions?: string[];
  className?: string;
  tone?: 'dark-hero' | 'light-hero' | 'surface';
}

interface SpeechRec {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export function AnimatedSearchBar({
  value,
  onChange,
  suggestions = DEFAULT_SUGGESTIONS,
  className = '',
  tone = 'surface',
}: AnimatedSearchBarProps) {
  const [focused, setFocused] = useState(false);
  const [index, setIndex] = useState(0);
  const [listening, setListening] = useState(false);
  const recRef = useRef<SpeechRec | null>(null);

  const supportsVoice =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    );

  const shouldAnimate = !focused && value.length === 0 && suggestions.length > 1;

  useEffect(() => {
    if (!shouldAnimate) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % suggestions.length);
    }, 2500);
    return () => window.clearInterval(timer);
  }, [shouldAnimate, suggestions.length]);

  useEffect(() => {
    return () => {
      recRef.current?.stop();
    };
  }, []);

  const handleVoiceToggle = () => {
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }

    const Ctor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRec }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRec })
        .webkitSpeechRecognition;
    if (!Ctor) return;

    try {
      const rec = new Ctor();
      rec.lang = 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) onChange(transcript.trim());
        setListening(false);
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const activeTerm = suggestions[index % suggestions.length] ?? 'Services';

  const containerStyle =
    tone === 'dark-hero'
      ? 'border-white/25 bg-white/95 text-[#211A18] shadow-lg shadow-black/20 dark:border-[#34353D] dark:bg-[#1A1B20]/95 dark:text-[#F7F4EE]'
      : tone === 'light-hero'
        ? 'border-[#B18A48]/50 bg-white/95 text-[#211A18] shadow-md shadow-[#641B30]/10 dark:border-[#34353D] dark:bg-[#1A1B20]/95 dark:text-[#F7F4EE]'
        : 'border-[#E8DED2] bg-white text-[#211A18] shadow-xs dark:border-[#34353D] dark:bg-[#1A1B20] dark:text-[#F7F4EE]';

  return (
    <div
      className={`relative flex min-h-[48px] items-center rounded-2xl border transition-all duration-180 ${containerStyle} ${
        focused ? 'scale-[1.01] border-[#B18A48] ring-2 ring-[#B18A48]/45 dark:border-[#E2BD78]' : ''
      } ${className}`}
    >
      <Search className="pointer-events-none ml-3.5 h-4 w-4 shrink-0 text-[#641B30] dark:text-[#E2BD78]" />

      <div className="relative flex-1">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          aria-label="Search hotel services, dining, or hotel info"
          className="w-full bg-transparent py-3 pl-2.5 pr-2 text-base font-medium text-inherit outline-none placeholder:text-transparent sm:text-sm"
          placeholder={`Search "${activeTerm}"`}
        />

        {value.length === 0 && (
          <div className="pointer-events-none absolute inset-y-0 left-2.5 right-2 flex items-center overflow-hidden text-sm text-[#665E59] dark:text-[#B9BBC5]">
            <span className="mr-1 shrink-0">Search</span>
            {shouldAnimate ? (
              <AnimatePresence mode="wait">
                <motion.span
                  key={activeTerm}
                  initial={{ y: 10, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -10, opacity: 0 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="truncate font-semibold text-[#211A18] dark:text-[#F7F4EE]"
                >
                  &ldquo;{activeTerm}&rdquo;
                </motion.span>
              </AnimatePresence>
            ) : (
              <span className="truncate font-semibold text-[#211A18] dark:text-[#F7F4EE]">
                &ldquo;{activeTerm}&rdquo;
              </span>
            )}
          </div>
        )}
      </div>

      <div className="mr-2 flex shrink-0 items-center gap-1">
        <AnimatePresence>
          {value.length > 0 && (
            <motion.button
              type="button"
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.7, opacity: 0 }}
              transition={{ duration: 0.14 }}
              onClick={() => onChange('')}
              aria-label="Clear search"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F4EEE5] text-[#665E59] hover:text-[#211A18] dark:bg-[#23242A] dark:text-[#B9BBC5]"
            >
              <X className="h-4 w-4" />
            </motion.button>
          )}
        </AnimatePresence>

        {supportsVoice && (
          <button
            type="button"
            onClick={handleVoiceToggle}
            aria-label={listening ? 'Stop voice search' : 'Start voice search'}
            title={listening ? 'Listening...' : 'Voice search'}
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${
              listening
                ? 'bg-[#B42335] text-white animate-pulse'
                : 'text-[#665E59] hover:bg-[#F4EEE5] dark:text-[#B9BBC5] dark:hover:bg-[#23242A]'
            }`}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
        )}
      </div>
    </div>
  );
}
