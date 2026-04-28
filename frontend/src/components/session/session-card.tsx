import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Share2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import type { Session, TechniqueCategory } from '@/lib/types'
import { CATEGORY_COLORS } from '@/lib/types'
import { useTranslation } from '@/lib/i18n'
import { relativeDate } from '@/lib/utils/date'
import { ratingColor } from '@/lib/utils/rating'

interface SessionCardProps {
  session: Session
  onShareToggle?: (id: string, isShared: boolean) => void
}

export function SessionCard({ session, onShareToggle }: SessionCardProps) {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const techniques = session.techniques ?? []
  const visibleTechniques = techniques.slice(0, 3)
  const extraCount = techniques.length - 3

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation()
    const newValue = !session.is_shared
    await supabase.from('sessions').update({ is_shared: newValue }).eq('id', session.id)
    onShareToggle?.(session.id, newValue)
  }

  return (
    <motion.div
      layoutId={`session-${session.id}`}
      onClick={() => navigate(`/session/${session.id}`)}
      whileTap={{ scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 400, damping: 25 }}
      className="cursor-pointer rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 transition-colors active:bg-white/[0.06]"
    >
      {/* Top row */}
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs text-zinc-500">{relativeDate(session.date)}</span>
        <div className="flex items-center gap-2.5">
          {/* Share toggle */}
          <button
            onClick={handleShare}
            className={`flex items-center gap-1 rounded-full border px-2 py-0.5 transition-colors ${
              session.is_shared
                ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
                : 'border-white/[0.08] bg-white/[0.04] text-white/30 active:bg-white/[0.08]'
            }`}
          >
            <Share2 className="size-3" />
            <span className="text-[9px] font-medium">
              {session.is_shared ? t('session.shared' as any) : t('session.share' as any)}
            </span>
          </button>

          {session.rating != null && (
            <div className="flex items-center gap-1.5">
              <span
                className={`size-1.5 rounded-full ${
                  session.rating <= 3
                    ? 'bg-red-400'
                    : session.rating <= 6
                      ? 'bg-amber-400'
                      : 'bg-emerald-400'
                }`}
              />
              <span className={`text-xs font-semibold ${ratingColor(session.rating)}`}>
                {session.rating}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Session meta line */}
      {(session.gi_type || session.session_type || session.duration_minutes) && (
        <p className="mb-3 text-[11px] text-white/30">
          {[
            session.gi_type ? t(`giType.${session.gi_type}` as any) : null,
            session.session_type ? t(`sessionType.${session.session_type}` as any) : null,
            session.duration_minutes ? `${session.duration_minutes}min` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}
      {!session.gi_type && !session.session_type && !session.duration_minutes && (
        <div className="mb-2" />
      )}

      {/* Technique badges */}
      {techniques.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {visibleTechniques.map((t) => {
            const color = CATEGORY_COLORS[t.category as TechniqueCategory]
            return (
              <span
                key={t.id}
                className="rounded-full px-2 py-0.5 text-xs font-medium"
                style={{
                  backgroundColor: `${color}14`,
                  color: `${color}CC`,
                }}
              >
                {t.name}
              </span>
            )
          })}
          {extraCount > 0 && (
            <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-xs text-zinc-400">
              +{extraCount}
            </span>
          )}
        </div>
      )}

      {/* Notes preview */}
      {session.notes ? (
        <p className="line-clamp-2 text-sm leading-relaxed text-zinc-500">
          {session.notes}
        </p>
      ) : (
        <p className="text-sm italic text-white/15">{t('session.noNotes')}</p>
      )}
    </motion.div>
  )
}
