import React, { useState, useEffect } from 'react';
import { DepartmentRiskSummary } from '../types.js';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  CartesianGrid,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  PieChart as PieChartIcon,
  TrendingUp
} from 'lucide-react';

interface PredictiveRiskHeatmapProps {
  lang: 'en' | 'ar';
  onSelectDepartmentFilter?: (dept: string) => void;
  selectedDepartment?: string;
  refreshKey?: number;
}

export const PredictiveRiskHeatmap: React.FC<PredictiveRiskHeatmapProps> = ({
  lang,
  onSelectDepartmentFilter,
  selectedDepartment = 'all',
  refreshKey = 0
}) => {
  const isAr = lang === 'ar';
  const [data, setData] = useState<DepartmentRiskSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchHeatmap = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/risk-heatmap');
      if (res.ok) {
        const heatmapData: DepartmentRiskSummary[] = await res.json();
        setData(heatmapData);
      }
    } catch (err) {
      console.error('Failed to load risk heatmap', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHeatmap();
  }, [refreshKey]);

  const translateDept = (dept: string) => {
    if (!isAr) return dept;
    if (dept === 'Flight Operations') return 'عمليات الطيران';
    if (dept === 'Airport Operations') return 'عمليات المطار';
    if (dept === 'Commercial') return 'القطاع التجاري';
    if (dept === 'Engineering') return 'الهندسة والصيانة';
    if (dept === 'HR') return 'الموارد البشرية';
    return dept;
  };

  const chartData = data.map(d => ({
    department: d.department,
    deptShort:
      d.department === 'Flight Operations'
        ? isAr ? 'عمليات الطيران' : 'Flight Ops'
        : d.department === 'Airport Operations'
        ? isAr ? 'عمليات المطار' : 'Airport Ops'
        : d.department === 'Commercial'
        ? isAr ? 'التجاري' : 'Commercial'
        : d.department === 'Engineering'
        ? isAr ? 'الهندسة' : 'Engineering'
        : isAr ? 'الموارد' : 'HR',
    low: d.lowRiskCount,
    med: d.medRiskCount,
    high: d.highRiskCount,
    total: d.totalPending,
    avgReturn: d.avgReturnRisk,
    avgDelay: d.avgDelayRisk,
    highRiskPct: d.highRiskPercentage,
    alert: d.riskPocketAlert
  }));

  const totalLowRiskCases = data.reduce((acc, curr) => acc + curr.lowRiskCount, 0);
  const totalMedRiskCases = data.reduce((acc, curr) => acc + curr.medRiskCount, 0);
  const totalHighRiskCases = data.reduce((acc, curr) => acc + curr.highRiskCount, 0);
  const totalCases = data.reduce((acc, curr) => acc + curr.totalPending, 0);

  const tierDistributionData = [
    {
      name: isAr ? 'منخفض المخاطر' : 'Low Risk',
      value: totalLowRiskCases,
      color: '#16A34A'
    },
    {
      name: isAr ? 'متوسط المخاطر' : 'Medium Risk',
      value: totalMedRiskCases,
      color: '#D97706'
    },
    {
      name: isAr ? 'عالي المخاطر' : 'High Risk',
      value: totalHighRiskCases,
      color: '#DC2626'
    }
  ].filter(item => item.value > 0);

  return (
    <div className="p-6 rounded-xl border border-slate-200 bg-white space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#D71921]">
              {isAr ? 'ذكاء المخاطر المؤسسية' : 'Organizational Risk Intelligence'}
            </span>
            <span className="text-slate-300">·</span>
            <span className="text-xs text-slate-500 font-medium">
              {isAr ? 'خريطة توزيع المخاطر والتحليلات حسب الإدارة' : 'Department Severity & Predictive Risk Analytics'}
            </span>
          </div>
          <h3 className="text-base font-bold text-slate-900 mt-0.5 flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#D71921]" />
            <span>{isAr ? 'خريطة المخاطر التنبؤية (Predictive Risk Heatmap)' : 'Predictive Risk Heatmap & Portfolio Analytics'}</span>
          </h3>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            {isAr
              ? 'تحليل تركز المخاطر التنبؤية لطلبات النقل والتعيين المعلقة عبر إدارات مجموعة الإمارات لتحديد بؤر الخطر التنظيمية واتخاذ قرارات التدخل الاستباقي.'
              : 'Real-time severity distribution and average Return vs. Delay risk exposure across Emirates business units. Click any bar or card to filter active requests.'}
          </p>
        </div>

        {/* Quick Summary Pill */}
        <div className="flex items-center gap-2 text-xs shrink-0 self-start sm:self-auto">
          <span className="px-3 py-1.5 rounded-lg bg-red-50 text-red-800 border border-red-200 font-medium flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
            <span>
              {isAr
                ? `${totalHighRiskCases} حالات عالية الخطورة من أصل ${totalCases}`
                : `${totalHighRiskCases} High-Risk Pockets (${totalCases} Pending)`}
            </span>
          </span>
        </div>
      </div>

      {/* Dual Analytics Grid: Stacked Severity + Avg Risk Exposure & Tier Mix */}
      {loading ? (
        <div className="h-64 flex items-center justify-center text-xs text-slate-400">
          {isAr ? 'جاري تحميل خريطة المخاطر...' : 'Loading risk distribution...'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Chart 1: Stacked Severity by Department (6 cols) */}
          <div className="lg:col-span-6 p-4 rounded-xl border border-slate-100 bg-slate-50/40 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                {isAr ? 'توزيع حالات المخاطر حسب الإدارة' : 'Pending Requests by Department & Severity'}
              </span>
              <span className="text-[11px] text-slate-400 font-mono">
                {isAr ? 'تفاعلي' : 'Click bar to filter'}
              </span>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 10, right: 16, left: -10, bottom: 10 }}
                  onClick={(e: any) => {
                    if (e && e.activePayload && e.activePayload[0] && onSelectDepartmentFilter) {
                      const dept = e.activePayload[0].payload.department;
                      onSelectDepartmentFilter(selectedDepartment === dept ? 'all' : dept);
                    }
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="deptShort" tick={{ fontSize: 11 }} interval={0} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const d = payload[0].payload;
                        return (
                          <div className="bg-slate-900 text-white p-3 rounded-lg shadow-xl text-xs space-y-1.5 border border-slate-700 max-w-xs">
                            <div className="font-bold text-[#BA9653] border-b border-slate-800 pb-1">
                              {translateDept(d.department)}
                            </div>
                            <div className="flex items-center justify-between gap-4">
                              <span className="text-emerald-400">● {isAr ? 'منخفض الخطورة' : 'Low Risk (Express)'}:</span>
                              <span className="font-mono font-bold">{d.low}</span>
                            </div>
                            <div className="flex items-center justify-between gap-4">
                              <span className="text-amber-400">● {isAr ? 'متوسط الخطورة' : 'Medium Risk'}:</span>
                              <span className="font-mono font-bold">{d.med}</span>
                            </div>
                            <div className="flex items-center justify-between gap-4">
                              <span className="text-red-400">● {isAr ? 'عالي الخطورة' : 'High Risk'}:</span>
                              <span className="font-mono font-bold">{d.high}</span>
                            </div>
                            <div className="pt-1.5 border-t border-slate-800 text-[11px] text-slate-300">
                              <div>
                                {isAr ? 'متوسط خطر الإرجاع' : 'Avg Return Risk'}: <strong className="text-white font-mono">{d.avgReturn}%</strong>
                              </div>
                              <div>
                                {isAr ? 'متوسط خطر التأخير' : 'Avg Delay Risk'}: <strong className="text-white font-mono">{d.avgDelay}%</strong>
                              </div>
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Legend
                    formatter={value => {
                      if (value === 'low') return isAr ? 'منخفض' : 'Low Risk';
                      if (value === 'med') return isAr ? 'متوسط' : 'Medium Risk';
                      return isAr ? 'عالي' : 'High Risk';
                    }}
                    wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }}
                  />
                  <Bar dataKey="low" stackId="a" fill="#16A34A" radius={[0, 0, 0, 0]} cursor="pointer" />
                  <Bar dataKey="med" stackId="a" fill="#D97706" radius={[0, 0, 0, 0]} cursor="pointer" />
                  <Bar dataKey="high" stackId="a" fill="#DC2626" radius={[4, 4, 0, 0]} cursor="pointer" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Avg Return Risk vs Delay Risk by Department (4 cols) */}
          <div className="lg:col-span-4 p-4 rounded-xl border border-slate-100 bg-slate-50/40 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-[#D71921]" />
                <span>{isAr ? 'متوسط خطر الإرجاع مقابل التأخير' : 'Avg Return vs. Delay Risk (%)'}</span>
              </span>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -12, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="deptShort" tick={{ fontSize: 10 }} interval={0} />
                  <YAxis tick={{ fontSize: 10 }} unit="%" domain={[0, 100]} />
                  <Tooltip
                    formatter={(val: any, name: any) => [
                      `${val}%`,
                      name === 'avgReturn'
                        ? isAr ? 'متوسط خطر الإرجاع' : 'Avg Return Risk'
                        : isAr ? 'متوسط خطر التأخير' : 'Avg Delay Risk'
                    ]}
                    contentStyle={{ fontSize: '11px', borderRadius: '8px' }}
                  />
                  <Legend
                    formatter={val =>
                      val === 'avgReturn'
                        ? isAr ? 'خطر الإرجاع' : 'Return Risk'
                        : isAr ? 'خطر التأخير' : 'Delay Risk'
                    }
                    wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }}
                  />
                  <Bar dataKey="avgReturn" fill="#D71921" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="avgDelay" fill="#BA9653" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 3: Portfolio Risk Mix Donut (2 cols) */}
          <div className="lg:col-span-2 p-4 rounded-xl border border-slate-100 bg-slate-50/40 flex flex-col justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <PieChartIcon className="w-3.5 h-3.5 text-[#BA9653]" />
              <span>{isAr ? 'توزيع المحفظة' : 'Risk Mix'}</span>
            </div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={tierDistributionData}
                    cx="50%"
                    cy="50%"
                    innerRadius={34}
                    outerRadius={54}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {tierDistributionData.map((entry, idx) => (
                      <Cell key={`cell-${idx}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: any, name: any) => [`${val} ${isAr ? 'طلبات' : 'reqs'}`, name]}
                    contentStyle={{ fontSize: '11px', borderRadius: '8px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-1 text-[11px]">
              {tierDistributionData.map(item => (
                <div key={item.name} className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: item.color }} />
                    <span>{item.name}</span>
                  </span>
                  <span className="font-mono font-bold text-slate-900">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Organizational Risk Pockets Table & Action Drilldown */}
      <div className="pt-3 border-t border-slate-100">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            {isAr ? 'مؤشر بؤر المخاطر التنظيمية (Organizational Risk Index)' : 'Organizational Risk Pocket Index'}
          </span>
          <span className="text-[11px] text-slate-500">
            {isAr ? 'انقر على أي إدارة لتصفية الطلبات المعلقة فوراً' : 'Click any row to filter In-Flight requests'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {data.map(item => {
            const isCritical = item.highRiskPercentage >= 50;
            const isModerate = item.highRiskPercentage > 20 || item.medRiskCount >= 2;
            const isSelected = selectedDepartment === item.department;

            return (
              <div
                key={item.department}
                onClick={() => {
                  if (onSelectDepartmentFilter) {
                    onSelectDepartmentFilter(isSelected ? 'all' : item.department);
                  }
                }}
                className={`p-3 rounded-lg border text-xs cursor-pointer transition-all ${
                  isSelected
                    ? 'border-[#D71921] bg-red-50/50 ring-1 ring-[#D71921] shadow-xs'
                    : isCritical
                    ? 'border-red-200 bg-red-50/20 hover:border-red-300'
                    : isModerate
                    ? 'border-amber-200 bg-amber-50/20 hover:border-amber-300'
                    : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-bold text-slate-800 line-clamp-1">{translateDept(item.department)}</span>
                  <span
                    className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                      isCritical
                        ? 'bg-red-100 text-red-700'
                        : isModerate
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {item.highRiskPercentage}% {isAr ? 'عالي' : 'High'}
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{isAr ? 'إجمالي معلق:' : 'Pending:'} <strong className="text-slate-800">{item.totalPending}</strong></span>
                  <span className="font-mono">
                    {isAr ? 'إرجاع:' : 'Ret:'} <strong>{item.avgReturnRisk}%</strong>
                  </span>
                </div>

                <div className="mt-1.5 w-full bg-slate-200 h-1.5 rounded-full overflow-hidden flex">
                  {item.totalPending > 0 && (
                    <>
                      <div
                        className="bg-emerald-500 h-full"
                        style={{ width: `${(item.lowRiskCount / item.totalPending) * 100}%` }}
                      />
                      <div
                        className="bg-amber-500 h-full"
                        style={{ width: `${(item.medRiskCount / item.totalPending) * 100}%` }}
                      />
                      <div
                        className="bg-red-600 h-full"
                        style={{ width: `${(item.highRiskCount / item.totalPending) * 100}%` }}
                      />
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
