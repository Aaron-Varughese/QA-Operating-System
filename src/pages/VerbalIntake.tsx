import { useState, useEffect } from 'react';
import { collection, query, onSnapshot, orderBy, addDoc, updateDoc, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';
import { useAuth } from '../AuthContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Textarea } from '../components/ui/textarea';
import { Badge } from '../components/ui/badge';
import { Loader2, Mic, Check, X, Sparkles } from 'lucide-react';
import { GoogleGenAI, Type } from '@google/genai';

export const VerbalIntake = () => {
  const { user, isAuthReady } = useAuth();
  const [issues, setIssues] = useState<any[]>([]);
  const [transcript, setTranscript] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (!isAuthReady) return;

    const q = query(collection(db, 'verbalIssues'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snapshot) => {
      const issueData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setIssues(issueData);
    }, (error) => handleFirestoreError(error, OperationType.GET, 'verbalIssues'));

    return () => unsub();
  }, [isAuthReady]);

  const handleExtractIssues = async () => {
    if (!transcript.trim() || !user) return;
    
    setIsProcessing(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Extract potential software bugs or defects from the following meeting transcript. 
        Ignore feature requests or general chatter. Focus only on things that are broken, failing, or unexpected behavior.
        
        Transcript:
        ${transcript}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING, description: "A concise title for the bug" },
                description: { type: Type.STRING, description: "Detailed description of the issue based on the transcript" },
                confidence: { type: Type.NUMBER, description: "Confidence score between 0 and 1 that this is a real bug" }
              },
              required: ["title", "description", "confidence"]
            }
          }
        }
      });

      const extractedIssues = JSON.parse(response.text || '[]');
      
      // Save each extracted issue to Firestore
      for (const issue of extractedIssues) {
        if (issue.confidence > 0.5) {
          await addDoc(collection(db, 'verbalIssues'), {
            transcript: transcript.substring(0, 500) + (transcript.length > 500 ? '...' : ''), // Save snippet
            extractedTitle: issue.title,
            extractedDescription: issue.description,
            confidence: issue.confidence,
            status: 'pending_review',
            reporterId: user.uid,
            createdAt: new Date().toISOString()
          });
        }
      }
      
      setTranscript('');
    } catch (error) {
      console.error("Error extracting issues:", error);
      alert("Failed to extract issues. Check console for details.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConvert = async (issue: any) => {
    if (!user) return;
    try {
      // Create bug
      await addDoc(collection(db, 'bugs'), {
        title: issue.extractedTitle,
        description: issue.extractedDescription + '\n\nSource Transcript Snippet:\n' + issue.transcript,
        status: 'open',
        severity: 'medium',
        priority: 'p2',
        reporterId: user.uid,
        source: 'verbal',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });

      // Update issue status
      await updateDoc(doc(db, 'verbalIssues', issue.id), {
        status: 'converted',
        createdAt: issue.createdAt // Preserve immutable field
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `verbalIssues/${issue.id}`);
    }
  };

  const handleReject = async (issue: any) => {
    try {
      await updateDoc(doc(db, 'verbalIssues', issue.id), {
        status: 'rejected',
        createdAt: issue.createdAt
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `verbalIssues/${issue.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Verbal Bug Intake</h1>
        <p className="text-slate-500 mt-1">Extract bugs from meeting transcripts or standup notes using AI.</p>
      </div>

      <Card className="border-indigo-100 shadow-sm">
        <CardHeader className="bg-indigo-50/50 border-b border-indigo-100">
          <CardTitle className="flex items-center gap-2 text-indigo-900">
            <Sparkles className="w-5 h-5 text-indigo-600" />
            AI Issue Extraction
          </CardTitle>
          <CardDescription>Paste meeting notes or transcript below to automatically identify defects.</CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <Textarea 
            placeholder="e.g., 'During testing, I noticed the checkout button is completely unresponsive on mobile. Also, the email receipt is showing the wrong timezone...'"
            className="min-h-[150px] mb-4"
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
          />
          <div className="flex justify-end">
            <Button 
              onClick={handleExtractIssues} 
              disabled={isProcessing || !transcript.trim()}
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              {isProcessing ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Processing...</>
              ) : (
                <><Mic className="w-4 h-4 mr-2" /> Extract Issues</>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-slate-900">Review Queue</h2>
        
        {issues.filter(i => i.status === 'pending_review').length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl border border-dashed border-slate-300 text-slate-500">
            No issues pending review.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {issues.filter(i => i.status === 'pending_review').map(issue => (
              <Card key={issue.id} className="flex flex-col">
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-start gap-4">
                    <CardTitle className="text-lg leading-tight">{issue.extractedTitle}</CardTitle>
                    <Badge variant={issue.confidence > 0.8 ? "default" : "secondary"}>
                      {Math.round(issue.confidence * 100)}% Confidence
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col">
                  <p className="text-sm text-slate-600 mb-4 flex-1">{issue.extractedDescription}</p>
                  <div className="bg-slate-50 p-3 rounded-md text-xs text-slate-500 font-mono mb-4 line-clamp-3">
                    "{issue.transcript}"
                  </div>
                  <div className="flex gap-2 mt-auto">
                    <Button 
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700" 
                      onClick={() => handleConvert(issue)}
                    >
                      <Check className="w-4 h-4 mr-2" /> Convert to Bug
                    </Button>
                    <Button 
                      variant="outline" 
                      className="flex-1 text-red-600 hover:text-red-700 hover:bg-red-50"
                      onClick={() => handleReject(issue)}
                    >
                      <X className="w-4 h-4 mr-2" /> Reject
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
