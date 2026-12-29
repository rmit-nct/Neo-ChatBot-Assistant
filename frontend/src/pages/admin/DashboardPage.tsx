import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  CalendarDays,
  Files,
  Flag,
  type LucideIcon,
  MessagesSquare,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { AdminPageHeader } from '@/components/admin/AdminPageHeader'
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

const panel = 'min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5'
const viewAll =
  'inline-flex min-h-11 items-center gap-1 rounded-md text-sm font-medium hover:underline underline-offset-4'

function Metric({
  title,
  value,
  detail,
  icon: Icon,
  to,
  alert,
}: {
  title: string
  value: number | string
  detail: string
  icon: LucideIcon
  to?: string
  alert?: boolean
}) {
  const content = (
    <>
      <div className="flex min-h-10 items-start justify-between gap-1 max-sm:flex-col-reverse max-sm:items-start">
        <p className="text-sm font-medium text-muted-foreground max-sm:min-h-10">{title}</p>
        <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-background sm:size-10">
          <Icon
            aria-hidden="true"
            className={alert ? 'size-5 text-destructive-text' : 'size-5 text-brand-steel'}
          />
        </span>
      </div>
      <p
        className={
          typeof value === 'number'
            ? 'text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl'
            : 'text-sm text-muted-foreground'
        }
      >
        {value}
      </p>
      <p className="mt-2 text-xs text-muted-foreground sm:text-sm">{detail}</p>
    </>
  )
  return to ? (
    <Link data-admin-card="" className={panel} to={to}>
      {content}
    </Link>
  ) : (
    <div className={panel}>{content}</div>
  )
}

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
  const docs = docsQuery.data ?? []
  const indexed = docs.filter((d) => d.status === 'indexed').length
  const flags = flagsQuery.data ?? []
  const open = flags.filter((f) => f.status === 'open').length
  const average = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(
    total / Math.max(perDay.length, 1),
  )
  const peakDate = peak.date ? formatDate(peak.date, lang) : '—'
  const statuses = ['indexed', 'indexing', 'notIndexed'] as const
  return (
    <div className="space-y-5">
      <AdminPageHeader title={t('dashboard')} subtitle={t('dashboardSubtitle')}>
        <SegmentedControl<Range>
          label={t('reportingPeriod')}
          value={range}
          onChange={setRange}
          options={(['7', '14', '30'] as const).map((r) => ({
            value: r,
            label: t(RANGE_LABEL[r]),
          }))}
        />
      </AdminPageHeader>

      {statsQuery.isLoading ? (
        <div className="space-y-5" aria-busy="true">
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
          <div className="grid grid-cols-2 gap-3 sm:gap-5 min-[1152px]:grid-cols-4">
            <Metric
              title={`${t('questions')} (${t(RANGE_LABEL[range])})`}
              value={total}
              detail={t('dailyAverage', { count: average })}
              icon={MessagesSquare}
            />
            <Metric
              title={t('kpiPeakDay')}
              value={peak.count}
              detail={peakDate}
              icon={CalendarDays}
            />
            <Metric
              title={t('kpiIndexedDocs')}
              value={
                docsQuery.isSuccess ? indexed : t(docsQuery.isError ? 'noDataAvailable' : 'loading')
              }
              detail={docsQuery.isSuccess ? t('docsTotal', { count: docs.length }) : ''}
              icon={Files}
              to="/admin/documents?status=indexed"
            />
            <Metric
              title={t('kpiOpenFlags')}
              value={
                flagsQuery.isSuccess ? open : t(flagsQuery.isError ? 'noDataAvailable' : 'loading')
              }
              detail={
                flagsQuery.isSuccess ? t('resolvedTotal', { count: flags.length - open }) : ''
              }
              icon={Flag}
              alert
              to="/admin/flags?status=open"
            />
          </div>

          <div className="grid grid-cols-1 gap-5 min-[1152px]:grid-cols-3">
            <section className={`${panel} min-[1152px]:col-span-2`}>
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">{t('questionsPerDay')}</h2>
                  <p className="text-sm text-muted-foreground">{t('totalQuestions', { total })}</p>
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-brand-steel" />
                    {t('questions')}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-brand-amber" />
                    {t('today')}
                  </span>
                </div>
              </div>
              <ColumnChart
                ariaLabel={t('questionsPerDay')}
                summary={t('perDaySummary', {
                  days,
                  max: peak.count,
                  peakDate,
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

            <section className={`${panel} [section:has(details[open])+&]:self-start`}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-1">
                <h2 className="text-lg font-semibold">{t('indexingOverview')}</h2>
                <Link className={viewAll} to="/admin/documents">
                  {t('dashboardViewAll')}
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
              </div>
              {docsQuery.isError ? (
                <ErrorState onRetry={() => docsQuery.refetch()} />
              ) : docsQuery.isLoading ? (
                <LoadingRows cols={2} />
              ) : (
                <>
                  <div className="rounded-lg bg-nct-navy p-5 text-brand-white">
                    <p className="text-sm">{t('indexedShare')}</p>
                    <p className="mt-1 text-3xl font-semibold tabular-nums">
                      {docs.length
                        ? new Intl.NumberFormat(lang, {
                            style: 'percent',
                            maximumFractionDigits: 1,
                          }).format(indexed / docs.length)
                        : '—'}
                    </p>
                    <div
                      aria-hidden="true"
                      className="mt-4 h-1.5 overflow-hidden rounded-full bg-brand-white/20"
                    >
                      <div
                        className="h-full rounded-full bg-brand-amber"
                        style={{ width: `${docs.length ? (indexed / docs.length) * 100 : 0}%` }}
                      />
                    </div>
                  </div>
                  <ul className="mt-3 divide-y divide-border">
                    {statuses.map((status) => (
                      <li key={status}>
                        <Link
                          className="flex min-h-14 items-center gap-3 rounded-md px-2 text-sm hover:bg-accent"
                          to={`/admin/documents?status=${status}`}
                        >
                          <span
                            aria-hidden="true"
                            className={`size-2.5 rounded-full ${status === 'indexed' ? 'bg-brand-steel' : status === 'indexing' ? 'bg-brand-amber' : 'bg-muted-foreground'}`}
                          />
                          {t(status)}{' '}
                          <span className="ml-auto text-base font-semibold tabular-nums">
                            {docs.filter((d) => d.status === status).length}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
            <section className={panel}>
              <h2 className="mb-3 text-lg font-semibold">{t('mostAskedTopics')}</h2>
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

            <section className={`${panel} min-[1152px]:col-span-2`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">{t('mostFlagged')}</h2>
                <Link to="/admin/flags" className={viewAll}>
                  {t('dashboardViewAll')}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
              {statsQuery.data.topFlagged.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('noFlagsTop3')}</p>
              ) : (
                <table aria-label={t('mostFlagged')} className="w-full text-left text-sm">
                  <thead className="text-xs text-muted-foreground">
                    <tr>
                      <th scope="col" className="py-3 font-medium">
                        {t('question')}
                      </th>
                      <th scope="col" className="hidden px-3 font-medium sm:table-cell">
                        {t('dashboardSource')}
                      </th>
                      <th scope="col" className="hidden px-3 font-medium sm:table-cell">
                        {t('status')}
                      </th>
                      <th scope="col" className="pl-2 text-right font-medium">
                        {t('flagCount')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {statsQuery.data.topFlagged.map((flag) => {
                      const status = flags.find((f) => f.id === flag.flagId)?.status
                      return (
                        <tr key={flag.flagId} className="border-t border-border hover:bg-accent/50">
                          <td className="py-3 wrap-anywhere">
                            <Link
                              to={`/admin/flags?flag=${encodeURIComponent(flag.flagId)}`}
                              className="flex min-h-11 items-center rounded-md font-medium underline-offset-4 hover:underline"
                            >
                              {flag.question}
                            </Link>
                            <span className="text-xs text-muted-foreground sm:hidden">
                              {flag.documentTitle}
                              {status && ` · ${t(status)}`}
                            </span>
                          </td>
                          <td className="hidden w-1/3 px-3 wrap-anywhere text-muted-foreground sm:table-cell">
                            {flag.documentTitle}
                          </td>
                          <td className="hidden px-3 sm:table-cell">{status ? t(status) : '—'}</td>
                          <td className="pl-2 text-right font-semibold tabular-nums">
                            {flag.flagCount}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        </>
      )}
      <RateLimitCard />
    </div>
  )
}
