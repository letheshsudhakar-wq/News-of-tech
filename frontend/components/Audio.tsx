"use client";
import {
  createContext,
  useContext,
  useEffectEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import type { AudioTrack } from "@/lib/editorial";
const Playback = createContext<(track: AudioTrack) => void>(() => {});
export function ArticleAudioPlayer({ track }: { track: AudioTrack }) {
  const start = useContext(Playback);
  return (
    <button
      className="border border-divider px-3 py-2 text-xs font-semibold cursor-pointer"
      onClick={() => start(track)}
    >
      Listen
    </button>
  );
}
export function AudioPlaybackProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [track, show] = useState<AudioTrack>(),
    [error, fail] = useState(""),
    [paused, pause] = useState(false),
    [index, position] = useState(0),
    [rate, speed] = useState(1),
    [voice, choose] = useState(""),
    [voices, list] = useState<SpeechSynthesisVoice[]>([]);
  const active = useRef<SpeechSynthesisUtterance | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  function cancel() {
    if (active.current) {
      active.current = null;
      window.speechSynthesis.cancel();
    }
    audio.current?.pause();
  }
  function stop() {
    cancel();
    show(undefined);
    fail("");
  }
  const interrupt = useEffectEvent(stop);
  useEffect(() => {
    const synth = window.speechSynthesis;
    const refresh = () => list(synth?.getVoices() ?? []);
    const video = (e: Event) => {
      if ((e as CustomEvent).detail.id !== "narrator") interrupt();
    };
    synth?.addEventListener("voiceschanged", refresh);
    window.addEventListener("not:video-play", video);
    return () => {
      synth?.removeEventListener("voiceschanged", refresh);
      window.removeEventListener("not:video-play", video);
      if (active.current) {
        active.current = null;
        synth?.cancel();
      }
    };
  }, []);
  function exclusive() {
    window.dispatchEvent(
      new CustomEvent("not:video-play", { detail: { id: "narrator" } }),
    );
  }
  function sentences(t: AudioTrack) {
    return t.text.trim().split(/(?<=[.!?])\s+/);
  }
  function speak(t: AudioTrack, i: number, r: number, v: string) {
    const parts = sentences(t);
    const u = new SpeechSynthesisUtterance(parts[i]);
    u.lang = "en";
    u.rate = r;
    u.voice =
      window.speechSynthesis.getVoices().find((a) => a.voiceURI === v) ?? null;
    active.current = u;
    position(i);
    u.onend = () => {
      if (active.current !== u) return;
      if (i + 1 < parts.length) speak(t, i + 1, r, v);
      else stop();
    };
    u.onerror = () => {
      if (active.current === u) {
        stop();
        fail("Speech unavailable. Check installed voices.");
      }
    };
    window.speechSynthesis.resume();
    window.speechSynthesis.speak(u);
  }
  function start(t: AudioTrack) {
    stop();
    if (
      !t.url &&
      (!window.speechSynthesis || !window.SpeechSynthesisUtterance)
    ) {
      fail("This browser does not support speech playback.");
      return;
    }
    exclusive();
    show(t);
    pause(false);
    if (t.url && audio.current) {
      const a = audio.current;
      a.src = t.url;
      a.playbackRate = rate;
      a.play().catch((e) => {
        if (e.name !== "AbortError") fail("Recording unavailable.");
      });
    } else {
      list(window.speechSynthesis.getVoices());
      speak(t, 0, rate, voice);
    }
  }
  function configure(r: number, v: string) {
    if (paused && !track?.url) return;
    speed(r);
    choose(v);
    if (track?.url && audio.current) audio.current.playbackRate = r;
    else if (track) {
      cancel();
      pause(false);
      exclusive();
      speak(track, index, r, v);
    }
  }
  return (
    <Playback.Provider value={start}>
      {children}
      <aside
        aria-label="Listening controls"
        hidden={!track && !error}
        className="desk fixed inset-x-0 bottom-0 z-50 border-t border-ink bg-paper px-4 py-2 shadow-md max-h-[45vh] overflow-auto"
      >
        <div className="mx-auto max-w-5xl flex items-center flex-wrap gap-2">
          <strong className="w-full truncate">{track?.title}</strong>
          <audio
            aria-label={track?.title}
            ref={audio}
            hidden={!track?.url}
            controls
            onPlay={exclusive}
            onEnded={stop}
            className="max-w-full"
          />
          {error && <span role="alert">{error}</span>}
          {track && (
            <>
              {!track.url && (
                <>
                  <span>
                    Sentence {index + 1}/{sentences(track).length}
                  </span>
                  <button
                    onClick={() => {
                      if (paused) {
                        exclusive();
                        window.speechSynthesis.resume();
                      } else window.speechSynthesis.pause();
                      pause(!paused);
                    }}
                  >
                    {paused ? "Resume" : "Pause"}
                  </button>
                  {voices.length > 0 && (
                    <select
                      disabled={paused}
                      aria-label="Voice · restarts sentence"
                      className="max-w-44"
                      value={voice}
                      onChange={(e) => configure(rate, e.target.value)}
                    >
                      <option value="">Default voice</option>
                      {voices.map((v, i) => (
                        <option key={i} value={v.voiceURI}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                  )}
                </>
              )}
              <select
                disabled={paused}
                aria-label="Playback speed"
                value={rate}
                onChange={(e) => configure(+e.target.value, voice)}
              >
                {[0.75, 1, 1.25, 1.5, 2].map((r) => (
                  <option key={r} value={r}>
                    {r}×
                  </option>
                ))}
              </select>
            </>
          )}
          <button onClick={stop}>{track ? "Stop" : "Dismiss"}</button>
        </div>
      </aside>
    </Playback.Provider>
  );
}
