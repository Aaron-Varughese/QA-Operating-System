import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, LineChart, Line, ResponsiveContainer } from 'recharts';
import { format, subDays, startOfDay } from 'date-fns';

const STATUS_COLORS = {
  open: '#ef4444',
  in_progress: '#eab308',
  blocked: '#f97316',
  resolved: '#3b82f6',
  closed: '#22c55e'
};

const SEVERITY_COLORS = {
  critical: '#991b1b',
  high: '#ea580c',
  medium: '#eab308',
  low: '#22c55e'
};

export const DashboardView = ({ bugs }: { bugs: any[] }) => {
  // 1. Status Distribution (Pie Chart)
  const statusCounts = bugs.reduce((acc, bug) => {
    acc[bug.status] = (acc[bug.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  
  const statusData = Object.keys(statusCounts).map(key => ({
    name: key.replace('_', ' ').toUpperCase(),
    value: statusCounts[key],
    color: STATUS_COLORS[key as keyof typeof STATUS_COLORS] || '#cbd5e1'
  }));

  // 2. Severity Distribution (Bar Chart)
  const severityCounts = bugs.reduce((acc, bug) => {
    acc[bug.severity] = (acc[bug.severity] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const severityData = Object.keys(SEVERITY_COLORS).map(key => ({
    name: key.toUpperCase(),
    count: severityCounts[key] || 0,
    fill: SEVERITY_COLORS[key as keyof typeof SEVERITY_COLORS]
  }));

  // 3. Trend over time (Line Chart - last 14 days)
  const trendData = Array.from({ length: 14 }).map((_, i) => {
    const date = startOfDay(subDays(new Date(), 13 - i));
    const dateStr = format(date, 'MMM dd');
    
    const reportedOnDate = bugs.filter(b => startOfDay(new Date(b.createdAt)).getTime() === date.getTime()).length;
    const resolvedOnDate = bugs.filter(b => 
      (b.status === 'resolved' || b.status === 'closed') && 
      startOfDay(new Date(b.updatedAt)).getTime() === date.getTime()
    ).length;

    return {
      date: dateStr,
      Reported: reportedOnDate,
      Resolved: resolvedOnDate
    };
  });

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Bugs by Status</CardTitle>
        </CardHeader>
        <CardContent className="h-[300px]">
          {bugs.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                  label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                >
                  {statusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <RechartsTooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-full text-slate-400">No data available</div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Bugs by Severity</CardTitle>
        </CardHeader>
        <CardContent className="h-[300px]">
          {bugs.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={severityData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" />
                <YAxis allowDecimals={false} />
                <RechartsTooltip cursor={{fill: 'transparent'}} />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {severityData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-full text-slate-400">No data available</div>
          )}
        </CardContent>
      </Card>

      <Card className="md:col-span-2">
        <CardHeader>
          <CardTitle className="text-lg">Bug Trends (Last 14 Days)</CardTitle>
        </CardHeader>
        <CardContent className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trendData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="date" />
              <YAxis allowDecimals={false} />
              <RechartsTooltip />
              <Legend />
              <Line type="monotone" dataKey="Reported" stroke="#ef4444" strokeWidth={2} activeDot={{ r: 8 }} />
              <Line type="monotone" dataKey="Resolved" stroke="#22c55e" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
};
