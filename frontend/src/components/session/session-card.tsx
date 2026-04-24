import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import type { Session, TechniqueCategory } from '@/lib/types'
import { CATEGORY_COLORS } from '@/lib/types'
import { useTranslation } from '@/lib/i18n'
import { relativeDate } from '@/lib/utils/date'
import { ratingColor } from '@/lib/utils/rating'

interface SessionCardProps {
  session: Session
}

export function SessionCard({ session }: SessionCardProps) {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const techniques = session.techniques ?? []
  const visibleTechniques = techniques.slice(0, 3)
  const extraCount = techniques.length - 3

  return (
    <motion.div
      layoutId={`session-${session.id}`}
      onClick={() => navigate(`/session/${session.id}`)}
      whileTap={{ scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 400, damping: 25 }}
      className="cursor-pointer rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 backdrop-blur-xl transition-colors active:bg-white/[0.06]"
    >
      {/* Top row */}
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs text-zinc-500">{relativeDate(session.date)}</span>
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
