import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;

  return (
    <div className="rounded-lg border border-slate-700 bg-slate-950/95 px-3 py-2 text-xs shadow-xl">
      <p className="font-semibold text-white">{item.topic}</p>
      <p className="mt-1 text-slate-300">
        Avg Score: {Number(item.averageScore).toFixed(1)} / 10
      </p>
      <p className="text-slate-400">
        {item.answerCount} {item.answerCount === 1 ? "answer" : "answers"}
      </p>
    </div>
  );
};

const TopicPerformanceChart = ({ data = [] }) => {
  const minScore =
    data.length > 0 ? Math.min(...data.map((item) => item.averageScore)) : 0;

  const isWeakTopic = (item) =>
    item.averageScore < 5.5 ||
    (data.length > 1 && item.averageScore === minScore && minScore < 8);

  const weakestTopics = data.filter(isWeakTopic);

  const getBarColor = (item) => {
    if (isWeakTopic(item)) return "#f43f5e";
    if (item.averageScore >= 7.5) return "#10b981";
    return "#6366f1";
  };

  const chartHeight = Math.max(256, data.length * 40);

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-white">
            Topic Performance
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Average score per topic (weakest highlighted in rose)
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
            Weak
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-indigo-500" />
            Good
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
            Strong
          </span>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-800 text-sm text-slate-500">
          Topic breakdown appears once your answers are evaluated.
        </div>
      ) : (
        <>
          <div className="w-full" style={{ height: `${chartHeight}px` }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
              >
                <CartesianGrid
                  stroke="#1e293b"
                  strokeDasharray="3 3"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  domain={[0, 10]}
                  ticks={[0, 2, 4, 6, 8, 10]}
                  stroke="#64748b"
                  tick={{ fill: "#94a3b8", fontSize: 12 }}
                />
                <YAxis
                  type="category"
                  dataKey="topic"
                  width={125}
                  stroke="#64748b"
                  tick={{ fill: "#cbd5e1", fontSize: 12 }}
                />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: "#1e293b66" }} />
                <Bar dataKey="averageScore" radius={[0, 6, 6, 0]} barSize={20}>
                  {data.map((entry) => (
                    <Cell key={entry.topic} fill={getBarColor(entry)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {weakestTopics.length > 0 && (
            <p className="mt-4 rounded-lg border border-rose-500/20 bg-rose-500/5 px-3 py-2 text-xs text-rose-300">
              Focus next on:{" "}
              <span className="font-semibold">
                {weakestTopics.map((t) => t.topic).join(", ")}
              </span>
            </p>
          )}
        </>
      )}
    </section>
  );
};

export { TopicPerformanceChart };
export default TopicPerformanceChart;
