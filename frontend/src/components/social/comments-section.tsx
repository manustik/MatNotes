import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { MessageCircle, Send, Trash2, Loader2 } from 'lucide-react'
import { useInteractionStore } from '@/stores/interaction-store'
import { useAuthStore } from '@/stores/auth-store'
import { useTranslation } from '@/lib/i18n'
import { supabase } from '@/lib/supabase'

interface CommentsSectionProps {
  sessionId: string
  initialCount?: number
}

export function CommentsSection({ sessionId, initialCount }: CommentsSectionProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const { comments, loadComments, addComment, deleteComment } = useInteractionStore()

  const [expanded, setExpanded] = useState(false)
  const [newComment, setNewComment] = useState('')
  const [sending, setSending] = useState(false)

  const sessionComments = comments[sessionId] ?? []
  const count = expanded ? sessionComments.length : (initialCount ?? 0)

  useEffect(() => {
    if (expanded) {
      loadComments(sessionId)
    }
  }, [expanded, sessionId, loadComments])

  const handleSend = async () => {
    if (!newComment.trim() || sending) return
    setSending(true)
    await addComment(sessionId, newComment.trim())
    setNewComment('')
    setSending(false)
  }

  return (
    <div>
      {/* Toggle button */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-1.5"
      >
        <MessageCircle className="size-4 text-white/20" />
        <span className="text-xs text-white/20">{count}</span>
      </button>

      {/* Expanded comments */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-3 overflow-hidden"
          >
            {/* Comments list */}
            <div className="mb-3 space-y-2">
              {sessionComments.length === 0 && (
                <p className="py-2 text-center text-xs text-white/20">
                  {t('comments.empty' as any)}
                </p>
              )}
              {sessionComments.map((comment) => {
                const avatar = comment.avatar_url
                  ? supabase.storage.from('avatars').getPublicUrl(comment.avatar_url).data?.publicUrl
                  : null

                return (
                  <div key={comment.id} className="flex gap-2">
                    <button
                      onClick={() => comment.username && navigate(`/user/${comment.username}`)}
                      className="flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/[0.08]"
                    >
                      {avatar ? (
                        <img src={avatar} alt="" className="size-full object-cover" />
                      ) : (
                        <span className="text-[8px] font-bold text-white">
                          {comment.display_name?.charAt(0).toUpperCase() ?? '?'}
                        </span>
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs">
                        <button
                          onClick={() => comment.username && navigate(`/user/${comment.username}`)}
                          className="font-medium text-white/60"
                        >
                          {comment.display_name ?? comment.username}
                        </button>
                        {' '}
                        <span className="text-white/40">{comment.content}</span>
                      </p>
                      <span className="text-[9px] text-white/15">
                        {new Date(comment.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    {user && comment.user_id === user.id && (
                      <button
                        onClick={() => deleteComment(comment.id, sessionId)}
                        className="shrink-0 self-start p-1"
                      >
                        <Trash2 className="size-3 text-white/15" />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Add comment input */}
            <div className="flex gap-2">
              <input
                type="text"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder={t('comments.placeholder' as any)}
                maxLength={500}
                className="min-w-0 flex-1 rounded-lg border border-white/[0.06] bg-white/[0.03] px-3 py-2 text-xs text-white placeholder:text-white/20 focus:outline-none"
              />
              <button
                onClick={handleSend}
                disabled={!newComment.trim() || sending}
                className="flex size-8 items-center justify-center rounded-lg bg-white/[0.08] transition-colors disabled:opacity-30 active:bg-white/[0.12]"
              >
                {sending ? (
                  <Loader2 className="size-3.5 animate-spin text-white/40" />
                ) : (
                  <Send className="size-3.5 text-white/50" />
                )}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
