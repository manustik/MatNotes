import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, Play, Pause, RotateCcw, Minus, Plus } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

type TimerPhase = 'idle' | 'prep' | 'round' | 'rest' | 'finished'

export default function TimerPage() {
  const navigate = useNavigate()
  const { t } = useTranslation()

  // Settings
  const [prepSeconds, setPrepSeconds] = useState(10)
  const [roundMinutes, setRoundMinutes] = useState(5)
  const [restSeconds, setRestSeconds] = useState(60)
  const [totalRounds, setTotalRounds] = useState(5)

  // Timer state
  const [phase, setPhase] = useState<TimerPhase>('idle')
  const [currentRound, setCurrentRound] = useState(1)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [isRunning, setIsRunning] = useState(false)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const audioRef = useRef<AudioContext | null>(null)

  const playBell = useCallback((strikes: number = 1) => {
    try {
      if (!audioRef.current) audioRef.current = new AudioContext()
      const ctx = audioRef.current

      const strike = (time: number) => {
        // Main bell tone — two detuned oscillators for metallic character
        const osc1 = ctx.createOscillator()
        const osc2 = ctx.createOscillator()
        const osc3 = ctx.createOscillator()
        const gain = ctx.createGain()
        const filter = ctx.createBiquadFilter()

        osc1.type = 'sine'
        osc1.frequency.value = 800
        osc2.type = 'sine'
        osc2.frequency.value = 1200
        osc3.type = 'sine'
        osc3.frequency.value = 3200

        filter.type = 'bandpass'
        filter.frequency.value = 1500
        filter.Q.value = 2

        osc1.connect(filter)
        osc2.connect(filter)
        osc3.connect(gain)
        filter.connect(gain)
        gain.connect(ctx.destination)

        // Bell-like envelope: sharp attack, long decay
        gain.gain.setValueAtTime(0, time)
        gain.gain.linearRampToValueAtTime(0.4, time + 0.005)
        gain.gain.exponentialRampToValueAtTime(0.001, time + 1.2)

        osc1.start(time)
        osc2.start(time)
        osc3.start(time)
        osc1.stop(time + 1.3)
        osc2.stop(time + 1.3)
        osc3.stop(time + 1.3)
      }

      const now = ctx.currentTime
      for (let i = 0; i < strikes; i++) {
        strike(now + i * 0.4)
      }
    } catch {
      // Audio not available
    }
  }, [])

  const playTick = useCallback(() => {
    try {
      if (!audioRef.current) audioRef.current = new AudioContext()
      const ctx = audioRef.current
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.frequency.value = 1000
      gain.gain.setValueAtTime(0.15, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08)
      osc.start()
      osc.stop(ctx.currentTime + 0.1)
    } catch {
      // Audio not available
    }
  }, [])

  const playRoundStart = useCallback(() => playBell(2), [playBell])
  const playRoundEnd = useCallback(() => playBell(3), [playBell])
  const playFinished = useCallback(() => playBell(5), [playBell])

  // Clean up interval on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [])

  // Timer tick
  useEffect(() => {
    if (!isRunning) {
      if (intervalRef.current) clearInterval(intervalRef.current)
      return
    }

    intervalRef.current = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          // Phase ended
          if (phase === 'prep') {
            setPhase('round')
            playRoundStart()
            return roundMinutes * 60
          } else if (phase === 'round') {
            playRoundEnd()
            if (currentRound >= totalRounds) {
              setPhase('finished')
              setIsRunning(false)
              setTimeout(playFinished, 300)
              return 0
            } else {
              setPhase('rest')
              return restSeconds
            }
          } else if (phase === 'rest') {
            setCurrentRound((r) => r + 1)
            setPhase('round')
            playRoundStart()
            return roundMinutes * 60
          }
          return 0
        }

        // Warning ticks at 3, 2, 1
        if (prev <= 4 && prev > 1) {
          playTick()
        }

        return prev - 1
      })
    }, 1000)

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [isRunning, phase, currentRound, totalRounds, restSeconds, roundMinutes, playTick, playRoundStart, playRoundEnd, playFinished])

  const startTimer = () => {
    if (prepSeconds > 0) {
      setPhase('prep')
      setSecondsLeft(prepSeconds)
    } else {
      setPhase('round')
      setSecondsLeft(roundMinutes * 60)
      playRoundStart()
    }
    setCurrentRound(1)
    setIsRunning(true)
  }

  const togglePause = () => {
    setIsRunning(!isRunning)
  }

  const resetTimer = () => {
    setIsRunning(false)
    setPhase('idle')
    setCurrentRound(1)
    setSecondsLeft(0)
  }

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  const totalForPhase = phase === 'round' ? roundMinutes * 60
    : phase === 'rest' ? restSeconds
    : phase === 'prep' ? prepSeconds
    : 1
  const progress = (phase !== 'idle' && phase !== 'finished')
    ? 1 - (secondsLeft - 1) / (totalForPhase - 1)
    : 0

  const circumference = 2 * Math.PI * 120

  return (
    <div className="pt-2">
      {/* Header */}
      <div className="mb-6 flex items-center gap-3">
        <button
          onClick={() => navigate('/tools')}
          className="flex size-9 items-center justify-center rounded-xl border border-white/[0.06] bg-white/[0.03] text-white/60 active:bg-white/[0.08]"
        >
          <ArrowLeft className="size-4" />
        </button>
        <h1 className="font-heading text-lg font-semibold text-white">
          {t('timer.title')}
        </h1>
      </div>

      {/* Timer Display */}
      <div className="flex flex-col items-center">
        {/* Circular progress */}
        <div className="relative mb-6 flex size-64 items-center justify-center">
          <svg className="absolute inset-0 -rotate-90" viewBox="0 0 260 260">
            {/* Background circle */}
            <circle
              cx="130" cy="130" r="120"
              fill="none"
              stroke="rgba(255,255,255,0.04)"
              strokeWidth="6"
            />
            {/* Progress circle */}
            {phase !== 'idle' && phase !== 'finished' && (
              <circle
                cx="130" cy="130" r="120"
                fill="none"
                stroke={phase === 'round' ? 'rgba(52,211,153,0.6)' : phase === 'prep' ? 'rgba(167,139,250,0.6)' : 'rgba(245,166,35,0.6)'}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - progress)}
                className="transition-all duration-1000 ease-linear"
              />
            )}
          </svg>

          {/* Center content */}
          <div className="relative z-10 flex flex-col items-center">
            {phase === 'idle' && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center"
              >
                <span className="font-heading text-5xl font-bold text-white">
                  {roundMinutes}:00
                </span>
                <span className="mt-1 text-sm text-white/30">
                  {t('timer.ready')}
                </span>
              </motion.div>
            )}

            {phase === 'prep' && (
              <motion.div
                key="prep"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center"
              >
                <span className="mb-1 text-xs font-bold uppercase tracking-widest text-purple-400/70">
                  {t('timer.getReady')}
                </span>
                <span className="font-heading text-5xl font-bold text-white">
                  {secondsLeft}
                </span>
              </motion.div>
            )}

            {(phase === 'round' || phase === 'rest') && (
              <motion.div
                key={phase}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center"
              >
                <span className={`mb-1 text-xs font-bold uppercase tracking-widest ${
                  phase === 'round' ? 'text-emerald-400/70' : 'text-amber-400/70'
                }`}>
                  {phase === 'round' ? t('timer.round') : t('timer.rest')}
                </span>
                <span className="font-heading text-5xl font-bold text-white">
                  {formatTime(secondsLeft)}
                </span>
                <span className="mt-1 text-sm text-white/30">
                  {t('timer.roundOf', { current: String(currentRound), total: String(totalRounds) })}
                </span>
              </motion.div>
            )}

            {phase === 'finished' && (
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                className="flex flex-col items-center"
              >
                <span className="font-heading text-4xl font-bold text-white">
                  {t('timer.done')}
                </span>
                <span className="mt-1 text-sm text-white/30">
                  {totalRounds} {t('timer.roundsCompleted')}
                </span>
              </motion.div>
            )}
          </div>
        </div>

        {/* Controls */}
        <div className="mb-8 flex items-center gap-4">
          {phase === 'idle' ? (
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={startTimer}
              className="flex size-16 items-center justify-center rounded-full bg-white/[0.12] shadow-[0_0_20px_rgba(255,255,255,0.06)] backdrop-blur-xl active:bg-white/[0.18]"
            >
              <Play className="ml-1 size-7 text-white" />
            </motion.button>
          ) : phase === 'finished' ? (
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={resetTimer}
              className="flex size-16 items-center justify-center rounded-full bg-white/[0.12] backdrop-blur-xl active:bg-white/[0.18]"
            >
              <RotateCcw className="size-6 text-white" />
            </motion.button>
          ) : (
            <>
              <motion.button
                whileTap={{ scale: 0.92 }}
                onClick={resetTimer}
                className="flex size-12 items-center justify-center rounded-full bg-white/[0.06] text-white/50 active:bg-white/[0.1]"
              >
                <RotateCcw className="size-5" />
              </motion.button>
              <motion.button
                whileTap={{ scale: 0.92 }}
                onClick={togglePause}
                className="flex size-16 items-center justify-center rounded-full bg-white/[0.12] shadow-[0_0_20px_rgba(255,255,255,0.06)] backdrop-blur-xl active:bg-white/[0.18]"
              >
                {isRunning ? (
                  <Pause className="size-7 text-white" />
                ) : (
                  <Play className="ml-1 size-7 text-white" />
                )}
              </motion.button>
              <div className="size-12" /> {/* Spacer for symmetry */}
            </>
          )}
        </div>
      </div>

      {/* Settings — only visible when idle */}
      <AnimatePresence>
        {phase === 'idle' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="space-y-3"
          >
            {/* Prep Time */}
            <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 backdrop-blur-xl">
              <span className="mb-3 block text-sm text-white/50">{t('timer.prepTime')}</span>
              <div className="flex items-center justify-center gap-5">
                <button
                  onClick={() => setPrepSeconds((v) => Math.max(0, v - 5))}
                  className="flex size-10 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.06] active:bg-white/[0.12]"
                >
                  <Minus className="size-4 text-white/60" />
                </button>
                <div className="flex flex-col items-center">
                  <span className="font-heading text-3xl font-bold text-white">{prepSeconds}</span>
                  <span className="text-xs text-white/30">sec</span>
                </div>
                <button
                  onClick={() => setPrepSeconds((v) => Math.min(30, v + 5))}
                  className="flex size-10 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.06] active:bg-white/[0.12]"
                >
                  <Plus className="size-4 text-white/60" />
                </button>
              </div>
            </div>

            {/* Round Duration */}
            <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 backdrop-blur-xl">
              <span className="mb-3 block text-sm text-white/50">{t('timer.roundDuration')}</span>
              <div className="flex items-center justify-center gap-5">
                <button
                  onClick={() => setRoundMinutes((v) => Math.max(1, v - 1))}
                  className="flex size-10 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.06] active:bg-white/[0.12]"
                >
                  <Minus className="size-4 text-white/60" />
                </button>
                <div className="flex flex-col items-center">
                  <span className="font-heading text-3xl font-bold text-white">{roundMinutes}</span>
                  <span className="text-xs text-white/30">min</span>
                </div>
                <button
                  onClick={() => setRoundMinutes((v) => Math.min(15, v + 1))}
                  className="flex size-10 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.06] active:bg-white/[0.12]"
                >
                  <Plus className="size-4 text-white/60" />
                </button>
              </div>
            </div>

            {/* Rest Duration */}
            <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 backdrop-blur-xl">
              <span className="mb-3 block text-sm text-white/50">{t('timer.restDuration')}</span>
              <div className="flex items-center justify-center gap-5">
                <button
                  onClick={() => setRestSeconds((v) => Math.max(10, v - 10))}
                  className="flex size-10 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.06] active:bg-white/[0.12]"
                >
                  <Minus className="size-4 text-white/60" />
                </button>
                <div className="flex flex-col items-center">
                  <span className="font-heading text-3xl font-bold text-white">{restSeconds}</span>
                  <span className="text-xs text-white/30">sec</span>
                </div>
                <button
                  onClick={() => setRestSeconds((v) => Math.min(180, v + 10))}
                  className="flex size-10 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.06] active:bg-white/[0.12]"
                >
                  <Plus className="size-4 text-white/60" />
                </button>
              </div>
            </div>

            {/* Number of Rounds */}
            <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 backdrop-blur-xl">
              <span className="mb-3 block text-sm text-white/50">{t('timer.numberOfRounds')}</span>
              <div className="flex items-center justify-center gap-5">
                <button
                  onClick={() => setTotalRounds((v) => Math.max(1, v - 1))}
                  className="flex size-10 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.06] active:bg-white/[0.12]"
                >
                  <Minus className="size-4 text-white/60" />
                </button>
                <div className="flex flex-col items-center">
                  <span className="font-heading text-3xl font-bold text-white">{totalRounds}</span>
                  <span className="text-xs text-white/30">{t('timer.rounds')}</span>
                </div>
                <button
                  onClick={() => setTotalRounds((v) => Math.min(20, v + 1))}
                  className="flex size-10 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.06] active:bg-white/[0.12]"
                >
                  <Plus className="size-4 text-white/60" />
                </button>
              </div>
            </div>

            {/* Presets */}
            <div>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-white/20">
                {t('timer.presets')}
              </p>
              <div className="flex gap-2">
                {[
                  { label: 'Drilling', round: 3, rest: 30, rounds: 8 },
                  { label: 'Sparring', round: 5, rest: 60, rounds: 5 },
                  { label: 'Competition', round: 6, rest: 120, rounds: 3 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    onClick={() => {
                      setRoundMinutes(preset.round)
                      setRestSeconds(preset.rest)
                      setTotalRounds(preset.rounds)
                    }}
                    className="flex-1 rounded-xl border border-white/[0.06] bg-white/[0.03] py-2.5 text-center text-xs font-medium text-white/40 transition-colors active:bg-white/[0.08]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
