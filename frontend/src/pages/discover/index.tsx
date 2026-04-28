import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Search, Loader2, X, SlidersHorizontal, ChevronDown } from 'lucide-react'
import { AnimatePresence } from 'framer-motion'
import { useTranslation } from '@/lib/i18n'
import { useDiscoverStore } from '@/stores/discover-store'
import { FeedCard } from '@/components/social/feed-card'
import { supabase } from '@/lib/supabase'
import type { BeltRank } from '@/lib/types'

const BELT_COLORS: Record<BeltRank, string> = {
  white: '#F5F5F5', blue: '#1565C0', purple: '#7B1FA2', brown: '#5D4037', black: '#212121',
}

export default function DiscoverPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const {
    feedItems, loading, hasMore, loadFeed, loadMore,
    searchQuery, setSearchQuery, searchUsers, searchResults,
    filters, setFilter,
  } = useDiscoverStore()

  const [showSearch, setShowSearch] = useState(false)
  const [showFilters, setShowFilters] = useState(false)
  const [activeTab, setActiveTab] = useState<'sessions' | 'people'>('sessions')
  const observerRef = useRef<HTMLDivElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout>>()

  useEffect(() => {
    loadFeed()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Infinite scroll — use refs to avoid recreating observer
  const stateRef = useRef({ hasMore, loading })
  stateRef.current = { hasMore, loading }

  useEffect(() => {
    const el = observerRef.current
    if (!el) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && stateRef.current.hasMore && !stateRef.current.loading) {
          loadMore()
        }
      },
      { threshold: 0.1 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [loadMore])

  // Search debounce
  const handleSearchChange = (value: string) => {
    setSearchQuery(value)
    setShowSearch(activeTab === 'sessions' && value.length > 0)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      searchUsers(value)
    }, 300)
  }

  return (
    <div className="px-4 pb-32 pt-4">
      <h1 className="mb-4 text-xl font-bold text-white">
        {t('nav.discover' as any)}
      </h1>

      {/* Search bar */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/30" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => handleSearchChange(e.target.value)}
          onFocus={() => setShowSearch(true)}
          placeholder={t('discover.searchPlaceholder' as any)}
          className="w-full rounded-xl border border-white/[0.06] bg-white/[0.03] py-3 pl-10 pr-10 text-sm text-white placeholder:text-white/20 focus:border-white/[0.12] focus:outline-none"
        />
        {searchQuery && (
          <button
            onClick={() => { setSearchQuery(''); searchUsers(''); setShowSearch(false) }}
            className="absolute right-3 top-1/2 -translate-y-1/2"
          >
            <X className="size-4 text-white/30" />
          </button>
        )}
      </div>

      {/* Search results dropdown */}
      {showSearch && searchResults.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-4 rounded-xl border border-white/[0.08] bg-[#0E1219] p-2"
        >
          {searchResults.map((user) => {
            const avatar = user.avatar_url
              ? supabase.storage.from('avatars').getPublicUrl(user.avatar_url).data?.publicUrl
              : null
            return (
              <button
                key={user.id}
                onClick={() => {
                  if (user.username) navigate(`/user/${user.username}`)
                  setShowSearch(false)
                  setSearchQuery('')
                }}
                className="flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors active:bg-white/[0.06]"
              >
                <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.1] bg-white/[0.08]">
                  {avatar ? (
                    <img src={avatar} alt="" className="size-full object-cover" />
                  ) : (
                    <span className="text-xs font-bold text-white">
                      {user.display_name?.charAt(0).toUpperCase() ?? '?'}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-white">{user.display_name}</p>
                  <div className="flex items-center gap-2">
                    {user.username && <span className="text-xs text-white/40">@{user.username}</span>}
                    <div className="h-1 w-5 rounded-full" style={{ backgroundColor: BELT_COLORS[user.belt_rank] }} />
                  </div>
                </div>
              </button>
            )
          })}
        </motion.div>
      )}

      {/* Tabs + Filters row */}
      <div className="relative mb-4 flex items-center justify-between">
        {/* Tabs */}
        <div className="flex rounded-lg bg-white/[0.03] p-1">
          {(['sessions', 'people'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className="relative rounded-md px-4 py-1.5 text-xs font-medium"
            >
              {activeTab === tab && (
                <motion.div
                  layoutId="discover-tab"
                  className="absolute inset-0 rounded-md border border-white/[0.08] bg-white/[0.08]"
                  transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                />
              )}
              <span className={`relative z-10 ${activeTab === tab ? 'text-white' : 'text-white/40'}`}>
                {t(`discover.tab${tab.charAt(0).toUpperCase() + tab.slice(1)}` as any)}
              </span>
            </button>
          ))}
        </div>

        {/* Filters button */}
        {activeTab === 'sessions' && (() => {
          const activeCount = [filters.belt, filters.gi, filters.sessionType].filter(Boolean).length + (filters.sort !== 'recent' ? 1 : 0)
          return (
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                activeCount > 0
                  ? 'border-white/[0.12] bg-white/[0.08] text-white'
                  : 'border-white/[0.06] bg-white/[0.03] text-white/40'
              }`}
            >
              <SlidersHorizontal className="size-3" />
              {activeCount > 0 && (
                <span className="flex size-4 items-center justify-center rounded-full bg-white/20 text-[9px] text-white">
                  {activeCount}
                </span>
              )}
              <ChevronDown className={`size-3 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
            </button>
          )
        })()}
      </div>

      {/* Filters panel — overlay */}
      <AnimatePresence>
        {showFilters && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-10"
              onClick={() => setShowFilters(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="absolute left-4 right-4 z-20 rounded-[14px] border border-white/[0.08] bg-[#0E1219] shadow-lg"
            >
            <div className="space-y-4 p-4">
              {/* Belt */}
              <div>
                <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-white/30">
                  {t('profile.beltRank' as any)}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(['white', 'blue', 'purple', 'brown', 'black'] as BeltRank[]).map((belt) => (
                    <button
                      key={belt}
                      onClick={() => setFilter('belt', filters.belt === belt ? null : belt)}
                      className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium capitalize transition-colors ${
                        filters.belt === belt ? 'bg-white/[0.15] text-white' : 'bg-white/[0.04] text-white/30'
                      }`}
                    >
                      <div className="size-2.5 rounded-full" style={{ backgroundColor: BELT_COLORS[belt] }} />
                      {belt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Gi / No-Gi */}
              <div>
                <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-white/30">
                  Gi / No-Gi
                </p>
                <div className="flex gap-2">
                  {(['gi', 'nogi'] as const).map((gi) => (
                    <button
                      key={gi}
                      onClick={() => setFilter('gi', filters.gi === gi ? null : gi)}
                      className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                        filters.gi === gi ? 'bg-white/[0.15] text-white' : 'bg-white/[0.04] text-white/30'
                      }`}
                    >
                      {gi === 'gi' ? 'Gi' : 'No-Gi'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Session type */}
              <div>
                <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-white/30">
                  {t('session.type' as any)}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(['sparring', 'drilling', 'open_mat', 'competition'] as const).map((type) => (
                    <button
                      key={type}
                      onClick={() => setFilter('sessionType', filters.sessionType === type ? null : type)}
                      className={`rounded-lg px-3 py-2 text-xs font-medium capitalize transition-colors ${
                        filters.sessionType === type ? 'bg-white/[0.15] text-white' : 'bg-white/[0.04] text-white/30'
                      }`}
                    >
                      {type.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sort */}
              <div>
                <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-white/30">
                  {t('discover.sortBy' as any)}
                </p>
                <div className="flex gap-2">
                  {(['recent', 'popular'] as const).map((sort) => (
                    <button
                      key={sort}
                      onClick={() => setFilter('sort', sort)}
                      className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                        filters.sort === sort ? 'bg-white/[0.15] text-white' : 'bg-white/[0.04] text-white/30'
                      }`}
                    >
                      {t(`discover.sort${sort.charAt(0).toUpperCase() + sort.slice(1)}` as any)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Clear filters */}
              {[filters.belt, filters.gi, filters.sessionType].some(Boolean) && (
                <button
                  onClick={() => {
                    setFilter('belt', null)
                    setFilter('gi', null)
                    setFilter('sessionType', null)
                    setFilter('sort', 'recent')
                  }}
                  className="text-xs text-white/30 transition-colors active:text-white/50"
                >
                  {t('discover.clearFilters' as any)}
                </button>
              )}
            </div>
          </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Content by tab */}
      {!showSearch && activeTab === 'sessions' && (
        <div className="space-y-4">
          {feedItems.map((item) => (
            <FeedCard key={item.session_id} item={item} />
          ))}

          {loading && (
            <div className="flex justify-center py-8">
              <Loader2 className="size-5 animate-spin text-white/30" />
            </div>
          )}

          {!loading && feedItems.length === 0 && (
            <div className="flex flex-col items-center py-16">
              <p className="text-sm text-white/40">{t('discover.empty' as any)}</p>
            </div>
          )}

          <div ref={observerRef} className="h-1" />
        </div>
      )}

      {!showSearch && activeTab === 'people' && (
        <div>
          {searchResults.length > 0 ? (
            <div className="space-y-3">
              {searchResults.map((user) => {
                const avatar = user.avatar_url
                  ? supabase.storage.from('avatars').getPublicUrl(user.avatar_url).data?.publicUrl
                  : null
                return (
                  <button
                    key={user.id}
                    onClick={() => user.username && navigate(`/user/${user.username}`)}
                    className="flex w-full items-center gap-3 rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-3 text-left transition-colors active:bg-white/[0.06]"
                  >
                    <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/[0.1] bg-white/[0.08]">
                      {avatar ? (
                        <img src={avatar} alt="" className="size-full object-cover" />
                      ) : (
                        <span className="text-sm font-bold text-white">
                          {user.display_name?.charAt(0).toUpperCase() ?? '?'}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white">{user.display_name}</p>
                      <div className="flex items-center gap-2">
                        {user.username && <span className="text-xs text-white/40">@{user.username}</span>}
                        <div className="h-1.5 w-6 rounded-full" style={{ backgroundColor: BELT_COLORS[user.belt_rank] }} />
                        {user.city && <span className="text-[10px] text-white/20">{user.city}</span>}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center py-16">
              <p className="text-sm text-white/40">{t('discover.searchPeople' as any)}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
