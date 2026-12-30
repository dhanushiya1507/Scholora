import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { StudentMatchEntry } from '../lib/types.ts';

interface DashboardChartsProps {
  matches: StudentMatchEntry[];
  onSelectEligibility: (status: 'Eligible' | 'Needs Verification' | 'Not Eligible') => void;
}

const STATUS_COLORS: Record<string, string> = {
  Eligible: '#145C45',
  'Needs Verification': '#D6B66A',
  'Not Eligible': '#A84A3E',
};

export function DashboardCharts({ matches, onSelectEligibility }: DashboardChartsProps) {
  const eligibilityData = useMemo(() => {
    let eligible = 0;
    let verify = 0;
    let notEligible = 0;
    for (const m of matches) {
      if (m.eligibility.status === 'Eligible') eligible += 1;
      else if (m.eligibility.status === 'Needs Verification') verify += 1;
      else notEligible += 1;
    }
    return [
      { name: 'Eligible', value: eligible },
      { name: 'Needs Verification', value: verify },
      { name: 'Not Eligible', value: notEligible },
    ].filter((d) => d.value > 0);
  }, [matches]);

  const typeData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of matches) {
      for (const tag of m.scholarship.scholarshipTypes || []) {
        const shortLabel = tag
          .replace('National Scholarship Portal (NSP)', 'NSP Portal')
          .replace('Tamil Nadu State Government', 'Tamil Nadu Govt')
          .replace('Central Government', 'Central Govt')
          .replace('College & University', 'College / Univ');
        counts.set(shortLabel, (counts.get(shortLabel) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [matches]);

  if (matches.length === 0) return null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Eligibility Breakdown Donut */}
      <section className="card-surface rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-[#24332D]">
            Eligibility Match Distribution
          </h2>
          <p className="text-xs text-[#52645C] mt-0.5">
            Click a legend item to inspect rules in your Eligibility Result Centre.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 items-center">
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={eligibilityData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={48}
                  outerRadius={74}
                  paddingAngle={3}
                  strokeWidth={0}
                >
                  {eligibilityData.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={STATUS_COLORS[entry.name] || '#38A581'}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #E3DCCD',
                    backgroundColor: '#FFFFFF',
                    fontSize: 12,
                    color: '#24332D',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <ul className="space-y-2.5">
            {eligibilityData.map((entry) => {
              const pct = Math.round((entry.value / matches.length) * 100);
              return (
                <li key={entry.name}>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectEligibility(
                        entry.name as 'Eligible' | 'Needs Verification' | 'Not Eligible'
                      )
                    }
                    className="w-full flex items-center justify-between gap-2 rounded-xl border border-[#ECE6D8] px-3 py-2 text-xs hover:border-[#145C45] transition-colors"
                  >
                    <span className="inline-flex items-center gap-2 text-[#24332D] font-medium">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: STATUS_COLORS[entry.name] }}
                      />
                      <span>{entry.name}</span>
                    </span>
                    <span className="font-mono font-semibold text-[#24332D] tabular-nums">
                      {entry.value} ({pct}%)
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Scholarships by Category Bar Chart */}
      <section className="card-surface rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-[#24332D]">
            Verified Scholarships by Category
          </h2>
          <p className="text-xs text-[#52645C] mt-0.5">
            Coverage across official government portals, private providers, and merit/need tracks.
          </p>
        </div>

        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={typeData}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
            >
              <XAxis
                type="number"
                allowDecimals={false}
                tick={{ fontSize: 11, fill: '#52645C' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={108}
                tick={{ fontSize: 11, fill: '#24332D' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: '#F4F0E6' }}
                contentStyle={{
                  borderRadius: 12,
                  border: '1px solid #E3DCCD',
                  backgroundColor: '#FFFFFF',
                  fontSize: 12,
                  color: '#24332D',
                }}
              />
              <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={16}>
                {typeData.map((entry, idx) => (
                  <Cell
                    key={entry.name}
                    fill={idx % 2 === 0 ? '#145C45' : '#38A581'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
