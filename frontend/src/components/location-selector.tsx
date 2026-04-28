import { useState, useEffect, useRef, useMemo } from 'react'
import { Country, City } from 'country-state-city'
import countries from 'i18n-iso-countries'
import esLocale from 'i18n-iso-countries/langs/es.json'
import enLocale from 'i18n-iso-countries/langs/en.json'
import { ChevronDown, X, MapPin } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

// Register languages
countries.registerLocale(esLocale)
countries.registerLocale(enLocale)

interface LocationSelectorProps {
  country: string | null
  city: string | null
  onChangeCountry: (countryCode: string | null) => void
  onChangeCity: (cityName: string | null) => void
}

export function LocationSelector({ country, city, onChangeCountry, onChangeCity }: LocationSelectorProps) {
  const { t, language } = useTranslation()
  const [showCountryDropdown, setShowCountryDropdown] = useState(false)
  const [showCityDropdown, setShowCityDropdown] = useState(false)
  const [countrySearch, setCountrySearch] = useState('')
  const [citySearch, setCitySearch] = useState('')
  const countryRef = useRef<HTMLDivElement>(null)
  const cityRef = useRef<HTMLDivElement>(null)

  const allCountries = useMemo(() => {
    return Country.getAllCountries().map((c) => ({
      ...c,
      localName: countries.getName(c.isoCode, language) ?? c.name,
    }))
  }, [language])

  const cities = country ? City.getCitiesOfCountry(country) ?? [] : []

  const filteredCountries = useMemo(() => {
    if (!countrySearch) return allCountries
    const q = countrySearch.toLowerCase()
    return allCountries.filter((c) =>
      c.localName.toLowerCase().includes(q) ||
      c.name.toLowerCase().includes(q) ||
      c.isoCode.toLowerCase() === q
    )
  }, [countrySearch, allCountries])

  const filteredCities = citySearch
    ? cities.filter((c) => c.name.toLowerCase().includes(citySearch.toLowerCase()))
    : cities

  const selectedCountry = useMemo(() => {
    if (!country) return null
    const c = Country.getCountryByCode(country)
    if (!c) return null
    return { ...c, localName: countries.getName(c.isoCode, language) ?? c.name }
  }, [country, language])

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (countryRef.current && !countryRef.current.contains(e.target as Node)) {
        setShowCountryDropdown(false)
      }
      if (cityRef.current && !cityRef.current.contains(e.target as Node)) {
        setShowCityDropdown(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  return (
    <div className="space-y-3">
      {/* Country selector */}
      <div ref={countryRef} className="relative">
        <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-widest text-white/30">
          {t('location.country' as any)}
        </label>
        <button
          type="button"
          onClick={() => { setShowCountryDropdown(!showCountryDropdown); setShowCityDropdown(false) }}
          className="flex w-full items-center justify-between rounded-[14px] border border-white/[0.06] bg-white/[0.03] px-4 py-3 text-left"
        >
          <div className="flex items-center gap-2">
            {selectedCountry ? (
              <>
                <span className="text-base">{selectedCountry.flag}</span>
                <span className="text-sm text-white">{selectedCountry.localName}</span>
              </>
            ) : (
              <span className="text-sm text-white/20">{t('location.selectCountry' as any)}</span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {country && (
              <span
                role="button"
                onClick={(e) => { e.stopPropagation(); onChangeCountry(null); onChangeCity(null) }}
                className="cursor-pointer p-1"
              >
                <X className="size-3 text-white/20" />
              </span>
            )}
            <ChevronDown className="size-4 text-white/20" />
          </div>
        </button>

        {showCountryDropdown && (
          <div className="absolute z-20 mt-1 max-h-60 w-full overflow-hidden rounded-xl border border-white/[0.08] bg-[#0E1219] shadow-lg">
            <div className="p-2">
              <input
                type="text"
                value={countrySearch}
                onChange={(e) => setCountrySearch(e.target.value)}
                placeholder={t('location.searchCountry' as any)}
                autoFocus
                className="w-full rounded-lg border border-white/[0.06] bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-white/20 focus:outline-none"
              />
            </div>
            <div className="max-h-48 overflow-y-auto">
              {filteredCountries.slice(0, 50).map((c) => (
                <button
                  key={c.isoCode}
                  type="button"
                  onClick={() => {
                    onChangeCountry(c.isoCode)
                    onChangeCity(null)
                    setShowCountryDropdown(false)
                    setCountrySearch('')
                  }}
                  className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-white/70 transition-colors active:bg-white/[0.06]"
                >
                  <span>{c.flag}</span>
                  <span>{c.localName}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* City selector */}
      {country && (
        <div ref={cityRef} className="relative">
          <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-widest text-white/30">
            {t('location.city' as any)}
          </label>
          <button
            type="button"
            onClick={() => { setShowCityDropdown(!showCityDropdown); setShowCountryDropdown(false) }}
            className="flex w-full items-center justify-between rounded-[14px] border border-white/[0.06] bg-white/[0.03] px-4 py-3 text-left"
          >
            <div className="flex items-center gap-2">
              <MapPin className="size-3.5 text-white/30" />
              {city ? (
                <span className="text-sm text-white">{city}</span>
              ) : (
                <span className="text-sm text-white/20">{t('location.selectCity' as any)}</span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {city && (
                <span
                  role="button"
                  onClick={(e) => { e.stopPropagation(); onChangeCity(null) }}
                  className="cursor-pointer p-1"
                >
                  <X className="size-3 text-white/20" />
                </span>
              )}
              <ChevronDown className="size-4 text-white/20" />
            </div>
          </button>

          {showCityDropdown && (
            <div className="absolute z-20 mt-1 max-h-60 w-full overflow-hidden rounded-xl border border-white/[0.08] bg-[#0E1219] shadow-lg">
              <div className="p-2">
                <input
                  type="text"
                  value={citySearch}
                  onChange={(e) => setCitySearch(e.target.value)}
                  placeholder={t('location.searchCity' as any)}
                  autoFocus
                  className="w-full rounded-lg border border-white/[0.06] bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-white/20 focus:outline-none"
                />
              </div>
              <div className="max-h-48 overflow-y-auto">
                {filteredCities.slice(0, 50).map((c, i) => (
                  <button
                    key={`${c.name}-${i}`}
                    type="button"
                    onClick={() => {
                      onChangeCity(c.name)
                      setShowCityDropdown(false)
                      setCitySearch('')
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm text-white/70 transition-colors active:bg-white/[0.06]"
                  >
                    {c.name}
                  </button>
                ))}
                {filteredCities.length === 0 && (
                  <p className="px-4 py-3 text-xs text-white/20">{t('location.noResults' as any)}</p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
