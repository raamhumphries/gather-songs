'use client'

import { useState, useRef, useEffect } from 'react'
import { Play, Pause, Volume2, VolumeX, SkipBack, SkipForward } from 'lucide-react'
import { formatDuration, getYouTubeEmbedUrl, getSpotifyEmbedUrl, getSunoEmbedUrl } from '@/lib/utils'
import { cn } from '@/lib/utils'

interface SongPlayerProps {
  audioUrl?: string | null
  youtubeUrl?: string | null
  spotifyUrl?: string | null
  sunoUrl?: string | null
  title: string
}

export function SongPlayer({ audioUrl, youtubeUrl, spotifyUrl, sunoUrl, title }: SongPlayerProps) {
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [muted, setMuted] = useState(false)
  const [volume, setVolume] = useState(0.8)
  const audioRef = useRef<HTMLAudioElement>(null)

  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    const onTime = () => setCurrentTime(el.currentTime)
    const onLoaded = () => setDuration(el.duration)
    const onEnded = () => setPlaying(false)
    el.addEventListener('timeupdate', onTime)
    el.addEventListener('loadedmetadata', onLoaded)
    el.addEventListener('ended', onEnded)
    return () => {
      el.removeEventListener('timeupdate', onTime)
      el.removeEventListener('loadedmetadata', onLoaded)
      el.removeEventListener('ended', onEnded)
    }
  }, [audioUrl])

  const toggle = () => {
    const el = audioRef.current
    if (!el) return
    if (playing) el.pause()
    else el.play()
    setPlaying(!playing)
  }

  const seek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = audioRef.current
    if (!el) return
    el.currentTime = Number(e.target.value)
    setCurrentTime(Number(e.target.value))
  }

  const changeVolume = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value)
    setVolume(v)
    if (audioRef.current) audioRef.current.volume = v
  }

  const youtubeEmbed = youtubeUrl ? getYouTubeEmbedUrl(youtubeUrl) : null
  const spotifyEmbed = spotifyUrl ? getSpotifyEmbedUrl(spotifyUrl) : null
  const sunoEmbed = sunoUrl ? getSunoEmbedUrl(sunoUrl) : null

  return (
    <div className="space-y-4">
      {/* YouTube embed */}
      {youtubeEmbed && (
        <div className="rounded-xl overflow-hidden aspect-video">
          <iframe
            src={youtubeEmbed}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full"
          />
        </div>
      )}

      {/* Spotify embed */}
      {spotifyEmbed && (
        <iframe
          src={spotifyEmbed}
          title={title}
          allow="encrypted-media"
          className="w-full rounded-xl"
          height="152"
        />
      )}

      {/* Suno embed (0.11.45). Renders Suno's own audio-player chrome
          inside an iframe — same additive pattern as Spotify (does not
          suppress the native audio player when an MP3 was also
          uploaded; the creator chose to attach both). */}
      {sunoEmbed && (
        <iframe
          src={sunoEmbed}
          title={title}
          allow="encrypted-media; autoplay"
          loading="lazy"
          className="w-full rounded-xl"
          height="160"
        />
      )}

      {/* Native audio player */}
      {audioUrl && !youtubeEmbed && (
        <div className="glass rounded-2xl p-4 space-y-3">
          <audio ref={audioRef} src={audioUrl} preload="metadata" />

          {/* Progress */}
          <div className="space-y-1">
            <input
              type="range"
              min={0}
              max={duration || 100}
              value={currentTime}
              onChange={seek}
              className="w-full h-1 appearance-none bg-white/10 rounded-full cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:bg-cyan-400 [&::-webkit-slider-thumb]:rounded-full"
            />
            <div className="flex justify-between text-xs text-white/40" dir="ltr">
              <span>{formatDuration(currentTime)}</span>
              <span>{formatDuration(duration)}</span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => { if (audioRef.current) audioRef.current.currentTime -= 10 }}
                className="text-white/40 hover:text-white transition-colors"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button onClick={toggle} className="btn-cyan w-10 h-10 flex items-center justify-center rounded-full p-0">
                {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 mr-[-2px]" />}
              </button>
              <button
                onClick={() => { if (audioRef.current) audioRef.current.currentTime += 10 }}
                className="text-white/40 hover:text-white transition-colors"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2" dir="ltr">
              <button
                onClick={() => { setMuted(!muted); if (audioRef.current) audioRef.current.muted = !muted }}
                className="text-white/40 hover:text-white transition-colors"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={volume}
                onChange={changeVolume}
                className="w-20 h-1 appearance-none bg-white/10 rounded-full cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2 [&::-webkit-slider-thumb]:h-2 [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:rounded-full"
              />
            </div>
          </div>
        </div>
      )}

      {!audioUrl && !youtubeEmbed && !spotifyEmbed && !sunoEmbed && (
        <div className="glass rounded-2xl p-8 text-center text-white/40">
          <p>אין קובץ אודיו זמין להאזנה</p>
        </div>
      )}
    </div>
  )
}
