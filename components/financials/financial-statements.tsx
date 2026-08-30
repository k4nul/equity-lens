"use client";

import { useMemo, useState } from "react";
import { formatCompact, formatDate, formatPercent, rawValueLabel } from "@/components/dashboard/format";
import type { FinancialPeriod, FinancialValue, Financials } from "@/lib/types";

type Statement = "income" | "balance" | "cashflow";
type Frequency = "annual" | "quarterly";

type Row = {
  label: string;
  value: (period: FinancialPeriod, index: number, periods: FinancialPeriod[]) => FinancialValue | number | null;
  percent?: boolean;
};

const nullValue: FinancialValue = {
  value: null,
  unit: null,
  period: null,
  missingReason: "계산에 필요한 원천 값이 없습니다.",
};

function numberOf(value: FinancialValue) {
  return value.value;
}

function ratio(numerator: number | null, denominator: number | null) {
  if (numerator === null || denominator === null || denominator <= 0) return null;
  return numerator / denominator;
}

function growth(period: FinancialPeriod, index: number, periods: FinancialPeriod[], key: "revenue" | "dilutedEps") {
  const current = numberOf(period[key]);
  const previous = periods[index + 1] ? numberOf(periods[index + 1][key]) : null;
  if (current === null || previous === null || previous <= 0) return null;
  return current / previous - 1;
}

const rows: Record<Statement, Row[]> = {
  income: [
    { label: "매출", value: (period) => period.revenue },
    { label: "매출 성장률", value: (period, index, periods) => growth(period, index, periods, "revenue"), percent: true },
    { label: "매출총이익", value: (period) => period.grossProfit },
    { label: "영업이익", value: (period) => period.operatingIncome },
    {
      label: "영업이익률",
      value: (period) => ratio(numberOf(period.operatingIncome), numberOf(period.revenue)),
      percent: true,
    },
    { label: "순이익", value: (period) => period.netIncome },
    {
      label: "순이익률",
      value: (period) => ratio(numberOf(period.netIncome), numberOf(period.revenue)),
      percent: true,
    },
    { label: "EPS", value: (period) => period.dilutedEps },
  ],
  balance: [
    { label: "현금", value: (period) => period.cash },
    { label: "유동자산", value: (period) => period.currentAssets },
    { label: "총자산", value: (period) => period.assets },
    { label: "유동부채", value: (period) => period.currentLiabilities },
    { label: "총부채", value: (period) => period.liabilities },
    { label: "장기부채", value: (period) => period.longTermDebt },
    { label: "자본", value: (period) => period.equity },
    { label: "발행주식수", value: (period) => period.sharesOutstanding },
    {
      label: "BPS",
      value: (period) => ratio(numberOf(period.equity), numberOf(period.sharesOutstanding)),
    },
  ],
  cashflow: [
    { label: "영업현금흐름", value: (period) => period.operatingCashFlow },
    { label: "CAPEX", value: (period) => period.capex },
    {
      label: "잉여현금흐름",
      value: (period) => {
        const cfo = numberOf(period.operatingCashFlow);
        const capex = numberOf(period.capex);
        return cfo === null || capex === null ? null : cfo - capex;
      },
    },
    {
      label: "FCF 마진",
      value: (period) => {
        const cfo = numberOf(period.operatingCashFlow);
        const capex = numberOf(period.capex);
        const revenue = numberOf(period.revenue);
        return cfo === null || capex === null ? null : ratio(cfo - capex, revenue);
      },
      percent: true,
    },
  ],
};

const statementLabels: Record<Statement, string> = {
  income: "손익계산서",
  balance: "재무상태표",
  cashflow: "현금흐름표",
};

export function FinancialStatements({ financials }: { financials: Financials }) {
  const [statement, setStatement] = useState<Statement>("income");
  const [frequency, setFrequency] = useState<Frequency>("annual");
  const periods = useMemo(
    () => (frequency === "annual" ? financials.annual : financials.quarterly),
    [financials, frequency],
  );

  return (
    <section className="panel statements-panel" id="statements" aria-labelledby="statements-title">
      <div className="section-heading split-heading">
        <div>
          <p className="eyebrow">SEC EDGAR</p>
          <h2 id="statements-title">상세 재무제표</h2>
          <p>각 값의 공시일·회계기간을 함께 검토해 중복 및 누적값 혼동을 줄였습니다.</p>
        </div>
        <div className="segmented" aria-label="표 기간 선택">
          {(["annual", "quarterly"] as const).map((item) => (
            <button
              key={item}
              type="button"
              className={frequency === item ? "active" : ""}
              aria-pressed={frequency === item}
              onClick={() => setFrequency(item)}
            >
              {item === "annual" ? "연간" : "분기"}
            </button>
          ))}
        </div>
      </div>

      <div className="tab-list" role="tablist" aria-label="재무제표 종류">
        {(Object.keys(statementLabels) as Statement[]).map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={statement === item}
            className={statement === item ? "active" : ""}
            onClick={() => setStatement(item)}
          >
            {statementLabels[item]}
          </button>
        ))}
      </div>

      {periods.length === 0 ? (
        <div className="inline-state empty" role="status">
          <strong>{frequency === "annual" ? "연간" : "분기"} 공시 데이터가 없습니다.</strong>
          <span>SEC 제출 기업 여부와 XBRL 태그 지원 범위를 확인해 주세요.</span>
        </div>
      ) : (
        <div className="financial-table-wrap">
          <table className="financial-table">
            <caption>
              {statementLabels[statement]} · {frequency === "annual" ? "최근 5개 연간 기간" : "최근 4개 독립 분기"}
            </caption>
            <thead>
              <tr>
                <th scope="col">지표</th>
                {periods.map((period) => (
                  <th scope="col" key={`${period.form}-${period.periodEnd}-${period.filedAt}`}>
                    <span>{period.label}</span>
                    <small>{period.form} · {formatDate(period.filedAt)}</small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows[statement].map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  {periods.map((period, index) => {
                    const result = row.value(period, index, periods);
                    const wrapped = typeof result === "number" || result === null
                      ? { ...nullValue, value: result }
                      : result;
                    const source = wrapped.period;
                    const sourceDescription = source
                      ? `대상기간 ${source.start ? `${source.start}~` : ""}${source.end} · 공시 ${source.filed} (${source.form})`
                      : `대상기간 ${period.periodEnd} · 공시 ${period.filedAt} (${period.form})`;
                    return (
                      <td
                        key={`${row.label}-${period.periodEnd}`}
                        title={wrapped.value === null
                          ? `${wrapped.missingReason || "결측"} · ${sourceDescription}`
                          : `${rawValueLabel(wrapped.value, wrapped.unit || financials.currency)} · ${sourceDescription}`}
                      >
                        {row.percent ? formatPercent(wrapped.value) : formatCompact(wrapped.value)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="source-note">
        최신 공시일 {formatDate(financials.latestFiledAt)} · 최신 대상기간 {formatDate(financials.latestPeriodEnd)} ·
        통화 {financials.currency} · 조회 {formatDate(financials.fetchedAt, true)}
      </p>
    </section>
  );
}
