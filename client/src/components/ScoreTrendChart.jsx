import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const formatShortDate = (value) =>
  new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;

  return (
    <div className="rounded-lg border border-slate-700 bg-slate-950/95 px-3 py-2 text-xs shadow-xl">
      <p className="font-semibold capitalize text-white">
        {item.role} &bull; {item.difficulty}
      </p>
      <p className="mt-0.5 text-slate-400">
        {new Date(item.date).toLocaleDateString()}
      </p>
      <p className="mt-1 font-semibold text-indigo-300">
        Score: {Number(item.overallScore).toFixed(1)} / 10
      </p>
    </div>
  );
};

const ScoreTrendChart = ({ data = [] }) => {
  const chartData = data.map((entry, idx) => ({
    ...entry,
    label: formatShortDate(entry.date),
    pointKey: `${idx}-${entry.interviewId}`,
  }));

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-white">Score Trend</h2>
        <p className="mt-0.5 text-xs text-slate-400">
          Last 10 completed interviews
        </p>
      </div>

      {chartData.length === 0 ? (
        <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-800 text-sm text-slate-500">
          Complete an interview to see your score trend.
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
            >
              <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                stroke="#64748b"
                tick={{ fill: "#94a3b8", fontSize: 12 }}
              />
              <YAxis
                domain={[0, 10]}
                ticks={[0, 2, 4, 6, 8, 10]}
                stroke="#64748b"
                tick={{ fill: "#94a3b8", fontSize: 12 }}
              />
              <Tooltip content={<CustomTooltip />} />
              <Line
                type="monotone"
                dataKey="overallScore"
                stroke="#818cf8"
                strokeWidth={2.5}
                dot={{ r: 4, fill: "#6366f1", stroke: "#0f172a", strokeWidth: 2 }}
                activeDot={{ r: 6, fill: "#a5b4fc" }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};

export { ScoreTrendChart };
export default ScoreTrendChart;
