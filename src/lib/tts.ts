import { stripMarkup } from './japanese';

export interface TtsSpeakResult {
  supported: boolean;
  hasJapaneseVoice: boolean;
  started: boolean;
}

let cachedVoices: SpeechSynthesisVoice[] = [];
let voicesLoaded = false;

function refreshVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  const list = window.speechSynthesis.getVoices();
  if (list && list.length > 0) {
    cachedVoices = list;
    voicesLoaded = true;
  }
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  refreshVoices();
  if (typeof window.speechSynthesis.addEventListener === 'function') {
    window.speechSynthesis.addEventListener('voiceschanged', () => {
      refreshVoices();
    });
  }
}

export function getJapaneseVoice(): SpeechSynthesisVoice | null {
  const voices = refreshVoices();
  if (voices.length === 0) return null;
  const exact = voices.find((v) => v.lang.toLowerCase() === 'ja-jp');
  if (exact) return exact;
  return voices.find((v) => v.lang.toLowerCase().startsWith('ja')) ?? null;
}

export function isTtsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking(): void {
  if (!isTtsSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech synthesis cancel quirks
  }
}

export function speakJapanese(
  rawText: string,
  rate: 1 | 0.75 = 1,
  callbacks?: {
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  },
): TtsSpeakResult {
  const cleanText = stripMarkup(rawText).trim();
  if (!isTtsSupported() || !cleanText) {
    callbacks?.onError?.();
    return { supported: false, hasJapaneseVoice: false, started: false };
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'ja-JP';
    utterance.rate = rate;
    utterance.pitch = 1;

    const jaVoice = getJapaneseVoice();
    if (jaVoice) {
      utterance.voice = jaVoice;
    }

    utterance.onstart = () => callbacks?.onStart?.();
    utterance.onend = () => callbacks?.onEnd?.();
    utterance.onerror = () => callbacks?.onError?.();

    window.speechSynthesis.speak(utterance);

    return {
      supported: true,
      hasJapaneseVoice: Boolean(jaVoice) || !voicesLoaded,
      started: true,
    };
  } catch {
    callbacks?.onError?.();
    return { supported: true, hasJapaneseVoice: false, started: false };
  }
}

export function speakSequence(
  rawTexts: string[],
  rate: 1 | 0.75 = 1,
  callbacks?: {
    onLineStart?: (index: number) => void;
    onComplete?: () => void;
    onError?: () => void;
  },
): { supported: boolean; hasJapaneseVoice: boolean; cancel: () => void } {
  let cancelled = false;
  if (!isTtsSupported() || rawTexts.length === 0) {
    callbacks?.onComplete?.();
    return { supported: false, hasJapaneseVoice: false, cancel: () => undefined };
  }

  const jaVoice = getJapaneseVoice();
  const playIndex = (idx: number) => {
    if (cancelled || idx >= rawTexts.length) {
      callbacks?.onComplete?.();
      return;
    }
    const clean = stripMarkup(rawTexts[idx]).trim();
    if (!clean) {
      playIndex(idx + 1);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = 'ja-JP';
    utterance.rate = rate;
    if (jaVoice) utterance.voice = jaVoice;
    utterance.onstart = () => callbacks?.onLineStart?.(idx);
    utterance.onend = () => {
      if (!cancelled) {
        window.setTimeout(() => playIndex(idx + 1), 220);
      }
    };
    utterance.onerror = () => {
      if (!cancelled) {
        callbacks?.onError?.();
        callbacks?.onComplete?.();
      }
    };
    window.speechSynthesis.speak(utterance);
  };

  window.speechSynthesis.cancel();
  playIndex(0);

  return {
    supported: true,
    hasJapaneseVoice: Boolean(jaVoice) || !voicesLoaded,
    cancel: () => {
      cancelled = true;
      stopSpeaking();
    },
  };
}
