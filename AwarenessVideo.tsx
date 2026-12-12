import { useEffect, useRef, useState } from "react";
import { AWARENESS_VIDEOS } from "../data/awarenessVideos";

interface AwarenessVideoProps {
  t: (key: string, fallback?: string) => string;
}

export function AwarenessVideo({ t }: AwarenessVideoProps) {
  const [selectedId, setSelectedId] = useState(AWARENESS_VIDEOS[0].id);
  const [requestedPlayer, setRequestedPlayer] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(80);
  const [progress, setProgress] = useState(0);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [showTranscript, setShowTranscript] = useState(false);
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const active =
    AWARENESS_VIDEOS.find((v) => v.id === selectedId) || AWARENESS_VIDEOS[0];

  useEffect(() => {
    setIsPlaying(false);
    setProgress(0);
  }, [selectedId]);

  useEffect(() => {
    if (!isPlaying || active.videoAssetUrl) return;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          setIsPlaying(false);
          return 100;
        }
        return prev + 5;
      });
    }, 600);
    return () => window.clearInterval(timer);
  }, [isPlaying, active.videoAssetUrl]);

  const activeSubtitleIdx = Math.min(
    active.subtitles.length - 1,
    Math.floor((progress / 100) * active.subtitles.length)
  );
  const activeSubtitle = active.subtitles[activeSubtitleIdx];

  const handlePlayPause = () => {
    setRequestedPlayer(true);
    if (active.videoAssetUrl && videoRef.current) {
      if (videoRef.current.paused) {
        void videoRef.current.play();
        setIsPlaying(true);
      } else {
        videoRef.current.pause();
        setIsPlaying(false);
      }
      return;
    }
    setIsPlaying((prev) => !prev);
  };

  const handleFullscreen = () => {
    if (!playerContainerRef.current) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else if (playerContainerRef.current.requestFullscreen) {
      void playerContainerRef.current.requestFullscreen();
    }
  };

  return (
    <section className="bg-surface border border-border rounded-[16px] p-6 flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-[20px] font-semibold text-on-surface">
            Awareness Videos &amp; Guided Lessons
          </h3>
          <p className="text-[14px] text-secondary-text">
            Short awareness topics with subtitles and full readable text transcripts. Videos never autoplay.
          </p>
        </div>
        <span className="self-start px-3 py-1 rounded-[8px] bg-surface-subtle border border-border text-[12px] font-medium text-secondary-text">
          {t("learn.videoUnavailableBadge")}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {AWARENESS_VIDEOS.map((video) => {
          const isSelected = video.id === active.id;
          return (
            <button
              key={video.id}
              type="button"
              onClick={() => {
                setSelectedId(video.id);
                setRequestedPlayer(true);
              }}
              className={`text-left p-4 rounded-[12px] border flex flex-col justify-between gap-2 cursor-pointer transition-colors ${
                isSelected
                  ? "bg-accent-light border-accent"
                  : "bg-background border-border hover:border-accent"
              }`}
            >
              <div className="flex flex-col gap-1">
                <div className="h-20 rounded-[8px] bg-surface border border-border flex items-center justify-center">
                  <span
                    className="material-symbols-outlined text-accent text-[28px]"
                    aria-hidden="true"
                  >
                    play_circle
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-accent mt-1">
                  {video.topic}
                </span>
                <h4 className="text-[14px] font-semibold text-on-surface">{video.title}</h4>
                <p className="text-[12px] text-secondary-text line-clamp-2">
                  {video.description}
                </p>
              </div>
              <div className="text-[11px] text-secondary-text pt-1 border-t border-border">
                <span>{video.duration}</span> · <span>{video.language}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Video / Text Lesson Player (loaded on request, never autoplayed) */}
      <div
        ref={playerContainerRef}
        className="bg-background border border-border rounded-[12px] p-5 flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h4 className="text-[17px] font-semibold text-on-surface">{active.title}</h4>
            <p className="text-[12px] text-secondary-text">
              Duration: {active.duration} · Subtitles: {active.subtitlesAvailable ? "Available" : "Unavailable"} · Source: {active.sourceAttribution}
            </p>
          </div>
          {!requestedPlayer && (
            <button
              type="button"
              onClick={() => setRequestedPlayer(true)}
              className="px-4 py-2 rounded-[8px] bg-primary text-on-primary text-[13px] font-medium hover:opacity-90 cursor-pointer"
            >
              Load Lesson Player
            </button>
          )}
        </div>

        {requestedPlayer && (
          <>
            {active.videoAssetUrl ? (
              <video
                ref={videoRef}
                src={active.videoAssetUrl}
                preload="none"
                className="w-full rounded-[10px] bg-black max-h-72"
              />
            ) : (
              <div className="p-5 rounded-[10px] bg-surface border border-border flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-on-warning bg-warning-light px-2.5 py-1 rounded-[6px] border border-border">
                    Video File Unavailable — Alternative Text Lesson Active
                  </span>
                  <span className="font-mono text-[12px] text-secondary-text tabular-nums">
                    {progress}%
                  </span>
                </div>
                <ul className="list-disc pl-5 space-y-1.5 text-[14px] text-on-surface">
                  {active.textLessonPoints.map((pt) => (
                    <li key={pt}>{pt}</li>
                  ))}
                </ul>
                {showSubtitles && activeSubtitle && (
                  <div className="p-3 rounded-[8px] bg-primary text-on-primary text-[13px]">
                    <span className="font-mono text-[11px] opacity-80 mr-2">
                      [{activeSubtitle.time}]
                    </span>
                    <span>{activeSubtitle.text}</span>
                  </div>
                )}
              </div>
            )}

            {/* Player Controls */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handlePlayPause}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] bg-primary text-on-primary text-[13px] font-medium cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {isPlaying ? "pause" : "play_arrow"}
                </span>
                <span>{isPlaying ? "Pause" : "Play"}</span>
              </button>

              <label className="flex items-center gap-2 text-[12px] text-on-surface">
                <span>Progress</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={progress}
                  onChange={(e) => setProgress(Number(e.target.value))}
                  aria-label="Playback progress"
                  className="w-28 accent-accent"
                />
              </label>

              <label className="flex items-center gap-2 text-[12px] text-on-surface">
                <span>Volume</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={volume}
                  onChange={(e) => {
                    const nextVol = Number(e.target.value);
                    setVolume(nextVol);
                    if (videoRef.current) {
                      videoRef.current.volume = nextVol / 100;
                    }
                  }}
                  aria-label="Volume"
                  className="w-20 accent-accent"
                />
              </label>

              <button
                type="button"
                onClick={() => setShowSubtitles((s) => !s)}
                className="px-3 py-1.5 rounded-[8px] border border-border bg-surface text-[12px] font-medium text-on-surface cursor-pointer"
              >
                Subtitles: {showSubtitles ? "On" : "Off"}
              </button>

              <button
                type="button"
                onClick={() => setShowTranscript((tr) => !tr)}
                className="px-3 py-1.5 rounded-[8px] border border-border bg-surface text-[12px] font-medium text-on-surface cursor-pointer"
              >
                {showTranscript ? "Hide Transcript" : "Show Transcript"}
              </button>

              <button
                type="button"
                onClick={handleFullscreen}
                className="px-3 py-1.5 rounded-[8px] border border-border bg-surface text-[12px] font-medium text-on-surface cursor-pointer"
              >
                Fullscreen
              </button>
            </div>

            {showTranscript && (
              <div className="p-4 rounded-[10px] bg-surface border border-border flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-on-surface">
                  Full Text Transcript
                </span>
                {active.transcript.map((line) => (
                  <p key={line} className="text-[13px] text-secondary-text">
                    {line}
                  </p>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
