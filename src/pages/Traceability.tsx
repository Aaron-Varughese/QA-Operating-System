import { useEffect, useState } from 'react';
import { collection, query, onSnapshot, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';
import { useAuth } from '../AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';

export const Traceability = () => {
  const { isAuthReady } = useAuth();
  const [releases, setReleases] = useState<any[]>([]);
  const [testCases, setTestCases] = useState<any[]>([]);

  useEffect(() => {
    if (!isAuthReady) return;

    const qReleases = query(collection(db, 'releases'), orderBy('createdAt', 'desc'));
    const unsubReleases = onSnapshot(qReleases, (snapshot) => {
      setReleases(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => handleFirestoreError(error, OperationType.GET, 'releases'));

    const qTestCases = query(collection(db, 'testCases'), orderBy('createdAt', 'desc'));
    const unsubTestCases = onSnapshot(qTestCases, (snapshot) => {
      setTestCases(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => handleFirestoreError(error, OperationType.GET, 'testCases'));

    return () => {
      unsubReleases();
      unsubTestCases();
    };
  }, [isAuthReady]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Traceability Matrix</h1>
        <p className="text-slate-500 mt-1">Link requirements, test cases, bugs, and releases.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Releases</CardTitle>
          </CardHeader>
          <CardContent>
            {releases.length === 0 ? (
              <div className="text-sm text-slate-500 text-center py-4">No releases found.</div>
            ) : (
              <div className="space-y-4">
                {releases.map(release => (
                  <div key={release.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border">
                    <div>
                      <p className="font-medium text-slate-900">{release.name}</p>
                      <p className="text-xs text-slate-500">Target: {release.targetDate ? new Date(release.targetDate).toLocaleDateString() : 'TBD'}</p>
                    </div>
                    <Badge variant="outline" className="capitalize">{release.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Test Cases</CardTitle>
          </CardHeader>
          <CardContent>
            {testCases.length === 0 ? (
              <div className="text-sm text-slate-500 text-center py-4">No test cases found.</div>
            ) : (
              <div className="space-y-4">
                {testCases.map(tc => (
                  <div key={tc.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border">
                    <div>
                      <p className="font-medium text-slate-900">{tc.title}</p>
                      <p className="text-xs text-slate-500 truncate max-w-[200px]">{tc.description}</p>
                    </div>
                    <Badge 
                      variant={tc.status === 'passed' ? 'default' : tc.status === 'failed' ? 'destructive' : 'secondary'} 
                      className="capitalize"
                    >
                      {tc.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
