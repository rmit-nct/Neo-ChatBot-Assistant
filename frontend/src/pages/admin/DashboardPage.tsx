import { useQuery } from '@tanstack/react-query'
import { ArrowRight } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { AdminPreferences } from '@/components/admin/AdminPreferences'
import { ColumnChart, RankedBars } from '@/components/admin/Charts'
import { categoryLabelKeys } from '@/components/admin/categories'
import { RateLimitCard } from '@/components/admin/RateLimitCard'
import { SegmentedControl } from '@/components/admin/SegmentedControl'
import { EmptyState, ErrorState, LoadingRows } from '@/components/admin/States'
import { useT } from '@/i18n'
import { formatDate, localDay } from '@/lib/admin-dates'
import { api } from '@/lib/api'

type Range = '7' | '14' | '30'

const RANGE_LABEL = {
  '7': 'range7',
  '14': 'range14',
  '30': 'range30',
} as const

export function DashboardPage() {
  const { t, lang } = useT()
  const [params, setParams] = useSearchParams()
  const requested = params.get('range')
  const range: Range = requested === '7' || requested === '30' ? requested : '14'
  function setRange(value: Range) {
    const next = new URLSearchParams(params)
    next.set('range', value)
    setParams(next, { replace: true })
  }
  const days = Number(range)

  const statsQuery = useQuery({
    queryKey: ['stats', days],
    queryFn: () => api.getStats(days),
  })
  const docsQuery = useQuery({
    queryKey: ['documents'],
    queryFn: api.listDocuments,
  })
  const flagsQuery = useQuery({
    queryKey: ['flags'],
    queryFn: api.listFlags,
  })

  const perDay = statsQuery.data?.perDay ?? []
  const topics = statsQuery.data?.topics ?? []
  const lastTopic = topics.at(-1)
  const total = perDay.reduce((sum, d) => sum + d.count, 0)
  const today = localDay()
  const peak = perDay.reduce((best, d) => (d.count > best.count ? d : best), {
    date: '',
    count: 0,
  })
  const indexedDocsCount = docsQuery.isSuccess
    ? docsQuery.data.filter((d) => d.status === 'indexed').length
    : t(docsQuery.isError ? 'noDataAvailable' : 'loading')
  const openFlagsCount = flagsQuery.isSuccess
    ? flagsQuery.data.filter((f) => f.status === 'open').length
    : t(flagsQuery.isError ? 'noDataAvailable' : 'loading')

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{t('dashboard')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('dashboardSubtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AdminPreferences />
          <SegmentedControl<Range>
            label={t('dashboard')}
            value={range}
            onChange={setRange}
            options={(['7', '14', '30'] as const).map((r) => ({
              value: r,
              label: t(RANGE_LABEL[r]),
            }))}
          />
        </div>
      </div>

      {statsQuery.isLoading ? (
        <div className="space-y-6" aria-busy="true">
          <div className="rounded-xl border border-border bg-card">
            <LoadingRows cols={6} />
          </div>
        </div>
      ) : statsQuery.isError ? (
        <div className="rounded-xl border border-border bg-card">
          <ErrorState onRetry={() => statsQuery.refetch()} />
        </div>
      ) : !statsQuery.data || perDay.length === 0 ? (
        <div className="rounded-xl border border-border bg-card">
          <EmptyState message={t('noStats')} />
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-xs font-medium text-muted-foreground">
                {t('questions')} ({t(RANGE_LABEL[range])})
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{total}</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="text-xs font-medium text-muted-foreground">{t('kpiPeakDay')}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{peak.count}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {peak.date ? formatDate(peak.date, lang) : '—'}
              </p>
            </div>
            <Link
              to="/admin/documents"
              className="rounded-xl border border-border bg-card p-4 transition-colors hover:bg-accent/50"
            >
              <p className="text-xs font-medium text-muted-foreground">{t('kpiIndexedDocs')}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{indexedDocsCount}</p>
            </Link>
            <Link
              to="/admin/flags"
              className="rounded-xl border border-border bg-card p-4 transition-colors hover:bg-accent/50"
            >
              <p className="text-xs font-medium text-muted-foreground">{t('kpiOpenFlags')}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-destructive-text">
                {openFlagsCount}
              </p>
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-xl border border-border bg-card p-4 sm:p-6 lg:col-span-2">
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-base font-semibold">{t('questionsPerDay')}</h2>
                <p className="text-sm text-muted-foreground">{t('totalQuestions', { total })}</p>
              </div>
              <ColumnChart
                ariaLabel={t('questionsPerDay')}
                summary={t('perDaySummary', {
                  days,
                  max: peak.count,
                  peakDate: peak.date ? formatDate(peak.date, lang) : '—',
                })}
                data={perDay.map((d) => ({
                  key: d.date,
                  label: formatDate(d.date, lang, 'axis'),
                  fullLabel: formatDate(d.date, lang),
                  value: d.count,
                  highlight: d.date === today,
                }))}
              />
              <p className="mt-3 text-xs text-muted-foreground">
                {t('today')}: {formatDate(today, lang)}
              </p>
              <details className="mt-2 border-t border-border">
                <summary className="min-h-11 cursor-pointer rounded-sm py-3 text-sm font-medium hover:underline">
                  {t('dailyCounts')}
                </summary>
                <table className="w-full text-left text-sm tabular-nums">
                  <caption className="sr-only">{t('questionsPerDay')}</caption>
                  <thead className="sticky top-0 bg-card">
                    <tr>
                      <th scope="col" className="py-2">
                        {t('dayLabel')}
                      </th>
                      <th scope="col" className="text-right">
                        {t('questions')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {perDay.map(({ date, count }) => (
                      <tr key={date} className="border-t border-border">
                        <th scope="row" className="py-2 font-normal">
                          <time dateTime={date}>{formatDate(date, lang)}</time>
                        </th>
                        <td className="text-right">{count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </section>

            <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
              <h2 className="mb-4 text-base font-semibold">{t('mostAskedTopics')}</h2>
              <RankedBars
                ariaLabel={t('chartSummary')}
                summary={t('topicsSummary', {
                  total: topics.reduce((sum, topic) => sum + topic.count, 0),
                  first: topics[0] ? t(categoryLabelKeys[topics[0].category]) : '—',
                  last: lastTopic ? t(categoryLabelKeys[lastTopic.category]) : '—',
                })}
                data={topics.map((topic) => ({
                  key: topic.category,
                  label: t(categoryLabelKeys[topic.category]),
                  value: topic.count,
                  href: `/admin/documents?category=${topic.category}`,
                }))}
              />
            </section>

            <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
              <h2 className="mb-4 text-base font-semibold">{t('mostFlagged')}</h2>
              {statsQuery.data.topFlagged.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('noFlagsTop3')}</p>
              ) : (
                <ol className="space-y-2">
                  {statsQuery.data.topFlagged.map((flag, i) => (
                    <li key={flag.flagId}>
                      <Link
                        to={`/admin/flags?flag=${flag.flagId}`}
                        className="flex min-h-11 items-center justify-between gap-3 rounded-lg bg-muted p-3 text-sm underline-offset-4 hover:underline"
                      >
                        <span className="min-w-0">
                          <span className="mr-2 font-semibold text-muted-foreground">{i + 1}.</span>
                          <span className="font-medium wrap-anywhere">{flag.question}</span>
                          <span className="block truncate text-muted-foreground">
                            {flag.documentTitle}
                          </span>
                        </span>
                        <span className="shrink-0 rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive-text">
                          {t('flagCountLabel', { count: flag.flagCount })}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              )}
              <Link
                to="/admin/flags"
                className="mt-4 inline-flex h-11 items-center gap-1 text-sm font-medium underline-offset-4 hover:underline"
              >
                {t('flags')}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </section>
          </div>
        </>
      )}
      <RateLimitCard />
    </div>
  )
}
