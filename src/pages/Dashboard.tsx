import { useEffect, useState } from 'react';
import { collection, query, onSnapshot, where } from 'firebase/firestore';
import { db } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Bug, AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { useAuth } from '../AuthContext';

export const Dashboard = () => {
  const { isAuthReady } = useAuth();
  const [stats, setStats] = useState({
    totalOpen: 0,
    critical: 0,
    verbalPending: 0,
    resolvedToday: 0
  });

  useEffect(() => {
    if (!isAuthReady) return;

    // Listen to open bugs
    const qOpen = query(collection(db, 'bugs'), where('status', 'in', ['open', 'in_progress', 'blocked']));
    const unsubOpen = onSnapshot(qOpen, (snapshot) => {
      let criticalCount = 0;
      snapshot.forEach(doc => {
        if (doc.data().severity === 'critical') criticalCount++;
      });
      setStats(s => ({ ...s, totalOpen: snapshot.size, critical: criticalCount }));
    }, (error) => handleFirestoreError(error, OperationType.GET, 'bugs'));

    // Listen to verbal issues pending review
    const qVerbal = query(collection(db, 'verbalIssues'), where('status', '==', 'pending_review'));
    const unsubVerbal = onSnapshot(qVerbal, (snapshot) => {
      setStats(s => ({ ...s, verbalPending: snapshot.size }));
    }, (error) => handleFirestoreError(error, OperationType.GET, 'verbalIssues'));

    return () => {
      unsubOpen();
      unsubVerbal();
    };
  }, [isAuthReady]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">QA Command Center</h1>
        <p className="text-slate-500 mt-1">Real-time overview of quality metrics and pending actions.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Open Bugs</CardTitle>
            <Bug className="w-4 h-4 text-slate-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900">{stats.totalOpen}</div>
            <p className="text-xs text-slate-500 mt-1">Across all active releases</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Critical Issues</CardTitle>
            <AlertCircle className="w-4 h-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{stats.critical}</div>
            <p className="text-xs text-slate-500 mt-1">Requires immediate attention</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Verbal Intake Queue</CardTitle>
            <Clock className="w-4 h-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">{stats.verbalPending}</div>
            <p className="text-xs text-slate-500 mt-1">Pending QA Lead review</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">Resolved Today</CardTitle>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">{stats.resolvedToday}</div>
            <p className="text-xs text-slate-500 mt-1">Bugs closed in last 24h</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="col-span-1">
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm text-slate-500 text-center py-8">
              Activity feed will appear here
            </div>
          </CardContent>
        </Card>
        
        <Card className="col-span-1">
          <CardHeader>
            <CardTitle>Release Readiness</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm text-slate-500 text-center py-8">
              Release metrics will appear here
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
