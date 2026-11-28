
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from "recharts";

export default function Chart({ data, h = 200 }) {
  return (
    <ResponsiveContainer width="100%" height={h}>
      <BarChart data={data}>
        <CartesianGrid
          strokeDasharray="3 3"
          stroke="#d3e8da"
          vertical={false}
        />

        <XAxis
          dataKey="name"
          tickLine={false}
          axisLine={false}
          fontSize={12}
        />

        <YAxis
          allowDecimals={false}
          tickLine={false}
          axisLine={false}
          fontSize={12}
          width={36}
        />

        <Tooltip
          cursor={{ fill: "#e4f5ea" }}
        />

        <Bar
          dataKey="v"
          fill="#34b36b"
          radius={[8, 8, 0, 0]}
          animationDuration={800}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
