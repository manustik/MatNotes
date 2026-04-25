import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Brain, Scale, Trophy, Target, GraduationCap, Timer, ChevronRight } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

const containerVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
}

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' as const } },
}

export default function ToolsPage() {
  const navigate = useNavigate()
  const { t } = useTranslation()

  const tools = [
    {
      icon: Brain,
      label: t('tools.aiCoach'),
      sub: t('tools.aiCoachSub'),
      path: '/ai/insights',
      color: '#A78BFA',
    },
    {
      icon: Scale,
      label: t('tools.weight'),
      sub: t('tools.weightSub'),
      path: '/profile/weight',
      color: '#67E8F9',
    },
    {
      icon: Trophy,
      label: t('tools.competitions'),
      sub: t('tools.competitionsSub'),
      path: '/profile/competitions',
      color: '#F5A623',
    },
    {
      icon: Target,
      label: t('tools.myGame'),
      sub: t('tools.myGameSub'),
      path: '/profile/game-plan',
      color: '#34D399',
    },
    {
      icon: GraduationCap,
      label: t('tools.curriculum'),
      sub: t('tools.curriculumSub'),
      path: '/profile/curriculum',
      color: '#FB923C',
    },
    {
      icon: Timer,
      label: t('tools.timer'),
      sub: t('tools.timerSub'),
      path: '/tools/timer',
      color: '#F06060',
    },
  ]

  return (
    <div className="pt-2">
      <h1 className="mb-6 font-heading text-lg font-semibold text-white">
        {t('tools.title')}
      </h1>

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="space-y-3"
      >
        {tools.map((tool) => (
          <motion.button
            key={tool.path}
            variants={itemVariants}
            onClick={() => navigate(tool.path)}
            whileTap={{ scale: 0.98 }}
            className="flex w-full items-center gap-4 rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-4 text-left backdrop-blur-xl transition-colors active:bg-white/[0.06]"
          >
            <div
              className="flex size-12 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: `${tool.color}12` }}
            >
              <tool.icon className="size-6" style={{ color: tool.color }} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white">{tool.label}</p>
              <p className="mt-0.5 text-xs text-white/35">{tool.sub}</p>
            </div>
            <ChevronRight className="size-4 shrink-0 text-white/15" />
          </motion.button>
        ))}
      </motion.div>
    </div>
  )
}
