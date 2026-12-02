import { useState } from 'react'
import { AGE_LABEL, DEFAULT_QUERY, PURPOSE_LABEL, TIME_BANDS } from '../lib/constants'
import type { PopulationQuery, Purpose } from '../lib/types'
import './FilterPanel.css'

interface Props {
  applied: PopulationQuery
  onApply: (q: PopulationQuery) => void
  /** '추천 분석하기' 클릭. 입력 중인 조건을 넘긴다. */
  onRecommend: (q: PopulationQuery) => void
  /** 왼쪽 탭에서 다른 패널을 골랐을 때 true. 입력 중인 조건은 그대로 둔다. */
  hidden: boolean
  /** /meta의 availableDayTypes. 여기 없는 요일은 서버가 400 UNSUPPORTED_FILTER로 거절하므로 고를 수 없게 한다. 아직 모르면 null */
  availableDayTypes: string[] | null
}

const GENDER_OPTIONS = [['ALL', '전체'], ['MALE', '남성'], ['FEMALE', '여성']] as const
const FLOW_OPTIONS = [['ALL', '전체'], ['STAY', '체류'], ['WALK', '보행'], ['DRIVE', '주행']] as const
const PERIOD_OPTIONS = [['YEAR', '연간'], ['SEASON', '계절'], ['MONTH', '월']] as const
const SEASON_OPTIONS = [
  ['SPRING', '봄', '3~5월'], ['SUMMER', '여름', '6~8월'], ['AUTUMN', '가을', '9~11월'], ['WINTER', '겨울', '12·1·2월'],
] as const
const DAY_OPTIONS = [['ALL', '전체'], ['WEEKDAY', '주중'], ['WEEKEND', '주말']] as const
const PURPOSES = Object.keys(PURPOSE_LABEL) as Purpose[]
// 칩 폭이 좁아 '시'를 뺀 짧은 표시를 쓴다. (06_08 → 06~08)
const shortTime = (t: string) => `${t.slice(0, 2)}~${t.slice(3)}`

/**
 * 조건 입력 영역. 입력 중인 조건(draft)은 '조건 적용'을 눌렀을 때만 반영한다.
 * '추천 분석하기'도 같은 조건으로 추천 API를 호출한다.
 */
function FilterPanel({ applied, onApply, onRecommend, hidden, availableDayTypes }: Props) {
  const [draft, setDraft] = useState<PopulationQuery>(applied)
  const set = <K extends keyof PopulationQuery>(key: K, value: PopulationQuery[K]) => setDraft({ ...draft, [key]: value })
  const toggle = (key: 'ageGroups' | 'timeBands', item: string, order: string[]) => {
    const list = draft[key].includes(item) ? draft[key].filter((v) => v !== item) : [...draft[key], item]
    set(key, order.filter((v) => list.includes(v)))
  }
  const togglePurpose = (item: Purpose) => {
    const list = draft.purposes.includes(item) ? draft.purposes.filter((v) => v !== item) : [...draft.purposes, item]
    set('purposes', PURPOSES.filter((v) => list.includes(v)))
  }
  const ages = DEFAULT_QUERY.ageGroups
  const invalid = draft.ageGroups.length === 0 || draft.timeBands.length === 0
  const noPurpose = draft.purposes.length === 0

  return (
    <section className="panel filter-panel" hidden={hidden}>
      <div className="panel-head">
        <h2>조건 설정</h2>
        <button type="button" className="link" onClick={() => setDraft(DEFAULT_QUERY)}>초기화</button>
      </div>

      <div className="panel-scroll">
        <fieldset>
          <legend>성별</legend>
          <div className="seg">
            {GENDER_OPTIONS.map(([value, label]) => (
              <label key={value}><input type="radio" name="gender" checked={draft.gender === value} onChange={() => set('gender', value)} />
                <span>{label}</span></label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>연령대 <small>복수 선택</small></legend>
          <div className="chips cols3">
            {ages.map((a) => (
              <label key={a}><input type="checkbox" checked={draft.ageGroups.includes(a)} onChange={() => toggle('ageGroups', a, ages)} />
                <span>{AGE_LABEL[a]}</span></label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>유동 유형</legend>
          <div className="seg">
            {FLOW_OPTIONS.map(([value, label]) => (
              <label key={value}><input type="radio" name="flowType" checked={draft.flowType === value} onChange={() => set('flowType', value)} />
                <span>{label}</span></label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>시간대 <small>복수 선택</small></legend>
          <div className="chips cols4">
            {TIME_BANDS.map((t) => (
              <label key={t}><input type="checkbox" checked={draft.timeBands.includes(t)} onChange={() => toggle('timeBands', t, TIME_BANDS)} />
                <span>{shortTime(t)}</span></label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>기간 <small>2025년</small></legend>
          <div className="seg">
            {PERIOD_OPTIONS.map(([value, label]) => (
              <label key={value}><input type="radio" name="periodKind" checked={draft.periodKind === value} onChange={() => set('periodKind', value)} />
                <span>{label}</span></label>
            ))}
          </div>
          {draft.periodKind === 'SEASON' && (
            <div className="chips cols4 sub-options">
              {SEASON_OPTIONS.map(([value, label, months]) => (
                <label key={value} title={months}><input type="radio" name="season" checked={draft.season === value} onChange={() => set('season', value)} />
                  <span>{label}</span></label>
              ))}
            </div>
          )}
          {draft.periodKind === 'MONTH' && (
            <div className="chips cols6 sub-options">
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <label key={m}><input type="radio" name="month" checked={draft.month === m} onChange={() => set('month', m)} />
                  <span>{m}월</span></label>
              ))}
            </div>
          )}
        </fieldset>

        <fieldset>
          <legend>요일</legend>
          <div className="seg">
            {DAY_OPTIONS.map(([value, label]) => {
              const unavailable = availableDayTypes !== null && !availableDayTypes.includes(value)
              return (
                <label key={value} title={unavailable ? '데이터에 없는 요일 구분입니다.' : undefined}>
                  <input type="radio" name="dayType" checked={draft.dayType === value} disabled={unavailable}
                    onChange={() => set('dayType', value)} />
                  <span>{label}</span></label>
              )
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend>게시대 용도 <small>추천 대상 · 복수 선택</small></legend>
          <div className="chips cols3">
            {PURPOSES.map((p) => (
              <label key={p}><input type="checkbox" checked={draft.purposes.includes(p)} onChange={() => togglePurpose(p)} />
                <span>{PURPOSE_LABEL[p]}</span></label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="panel-actions">
        {invalid && <p className="hint">연령대와 시간대를 하나 이상 선택하세요.</p>}
        {!invalid && noPurpose && <p className="hint">추천하려면 게시대 용도를 하나 이상 선택하세요.</p>}
        <button type="button" className="btn primary" disabled={invalid} onClick={() => onApply(draft)}>조건 적용</button>
        <button type="button" className="btn" disabled={invalid || noPurpose} onClick={() => onRecommend(draft)}>
          추천 분석하기
        </button>
      </div>
    </section>
  )
}

export default FilterPanel
