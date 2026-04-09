import React, { useEffect, useState } from 'react';
import { collection, query, onSnapshot, orderBy, addDoc, updateDoc, doc, deleteDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors';
import { useAuth } from '../AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Badge } from '../components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '../components/ui/dialog';
import { Label } from '../components/ui/label';
import { Sparkles, Loader2, Trash2, FileText, Download, ChevronDown, ChevronUp, LayoutDashboard, List, Kanban, Search, Filter, Image as ImageIcon, Upload, ArrowUpDown } from 'lucide-react';
import { GoogleGenAI } from '@google/genai';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { DashboardView } from '../components/DashboardView';
import { KanbanView } from '../components/KanbanView';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

export const BugTracker = () => {
  const { user, isAuthReady } = useAuth();
  const [bugs, setBugs] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [newBug, setNewBug] = useState({
    title: '',
    description: '',
    severity: 'medium',
    priority: 'p2',
    imageUrl: ''
  });

  // View State
  const [activeTab, setActiveTab] = useState<'list' | 'kanban' | 'dashboard'>('list');
  
  // Filter & Sort State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [sortConfig, setSortConfig] = useState<{key: string, direction: 'asc'|'desc'}>({ key: 'createdAt', direction: 'desc' });

  // Upload State
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // AI Deduplication State
  const [dedupeDialogOpen, setDedupeDialogOpen] = useState(false);
  const [potentialDuplicate, setPotentialDuplicate] = useState<any>(null);
  const [isCheckingDuplicate, setIsCheckingDuplicate] = useState(false);
  const [pendingBugData, setPendingBugData] = useState<any>(null);

  // AI Analysis State
  const [aiDialogOpen, setAiDialogOpen] = useState(false);
  const [selectedBug, setSelectedBug] = useState<any>(null);
  const [aiAnalysis, setAiAnalysis] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // AI Report State
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [reportTimeframe, setReportTimeframe] = useState('7d');
  const [generatedReport, setGeneratedReport] = useState('');
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);

  const [editForm, setEditForm] = useState<any>(null);

  const openEditDialog = (bug: any) => {
    setEditForm({ ...bug });
    setAttachmentFile(null);
  };

  const handleSaveEdit = async () => {
    if (!editForm) return;
    try {
      let imageUrl = editForm.imageUrl;
      if (attachmentFile) {
        const uploadedUrl = await handleFileUpload(attachmentFile);
        if (uploadedUrl) imageUrl = uploadedUrl;
      }

      await updateDoc(doc(db, 'bugs', editForm.id), {
        title: editForm.title,
        description: editForm.description,
        severity: editForm.severity,
        priority: editForm.priority,
        status: editForm.status,
        imageUrl,
        updatedAt: new Date().toISOString()
      });
      setEditForm(null);
      setAttachmentFile(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `bugs/${editForm.id}`);
    }
  };

  const handleDownloadReport = () => {
    if (!generatedReport) return;
    const element = document.getElementById('report-content');
    if (!element) return;
    
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert("Please allow popups to download the report.");
      return;
    }
    
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Bug Report - ${new Date().toLocaleDateString()}</title>
          <style>
            body { 
              font-family: system-ui, -apple-system, sans-serif; 
              line-height: 1.6; 
              color: #334155; 
              padding: 2rem; 
              max-width: 800px; 
              margin: 0 auto; 
            }
            h1, h2, h3, h4 { color: #0f172a; margin-top: 1.5em; margin-bottom: 0.5em; }
            h1 { font-size: 24px; border-bottom: 1px solid #e2e8f0; padding-bottom: 0.5em; }
            h2 { font-size: 20px; }
            p { margin-bottom: 1em; }
            ul, ol { margin-bottom: 1em; padding-left: 2em; }
            li { margin-bottom: 0.25em; }
            strong { color: #0f172a; }
            table { border-collapse: collapse; width: 100%; margin-bottom: 1.5em; }
            th, td { border: 1px solid #e2e8f0; padding: 12px 16px; text-align: left; }
            th { background-color: #f8fafc; font-weight: 600; color: #0f172a; }
            tr:nth-child(even) { background-color: #f8fafc; }
            @media print {
              body { padding: 0; max-width: none; }
              @page { margin: 2cm; }
            }
          </style>
        </head>
        <body>
          ${element.innerHTML}
          <script>
            window.onload = () => {
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  useEffect(() => {
    if (!isAuthReady) return;

    const q = query(collection(db, 'bugs'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snapshot) => {
      const bugData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setBugs(bugData);
    }, (error) => handleFirestoreError(error, OperationType.GET, 'bugs'));

    return () => unsub();
  }, [isAuthReady]);

  const handleSort = (key: string) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const handleFileUpload = async (file: File) => {
    if (!file) return null;
    setIsUploading(true);
    try {
      const storageRef = ref(storage, `bugs/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      return url;
    } catch (error) {
      console.error("Error uploading file:", error);
      alert("Failed to upload image. Check Firebase Storage rules.");
      return null;
    } finally {
      setIsUploading(false);
    }
  };

  const checkDuplicate = async (title: string, description: string) => {
    if (bugs.length === 0) return null;
    
    const openBugs = bugs.filter(b => b.status !== 'closed' && b.status !== 'resolved');
    if (openBugs.length === 0) return null;

    const bugContext = openBugs.map(b => `ID: ${b.id}\nTitle: ${b.title}\nDesc: ${b.description}`).join('\n\n');
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-pro-preview',
        contents: `You are a QA assistant. Check if the new bug report is a duplicate of any existing open bugs.
        
        New Bug Title: ${title}
        New Bug Desc: ${description}
        
        Existing Bugs:
        ${bugContext}
        
        If it is a clear duplicate, reply with ONLY the ID of the existing bug. If it is NOT a duplicate, reply with "NONE".`,
      });
      
      const result = response.text?.trim();
      if (result && result !== 'NONE') {
        return openBugs.find(b => b.id === result) || null;
      }
    } catch (error) {
      console.error("Dedupe check failed:", error);
    }
    return null;
  };

  const handleCreateBug = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setIsCheckingDuplicate(true);
    const duplicate = await checkDuplicate(newBug.title, newBug.description);
    setIsCheckingDuplicate(false);

    if (duplicate) {
      setPotentialDuplicate(duplicate);
      setPendingBugData({ ...newBug });
      setDedupeDialogOpen(true);
      return;
    }

    await confirmCreateBug({ ...newBug });
  };

  const confirmCreateBug = async (bugData: any) => {
    try {
      let imageUrl = bugData.imageUrl;
      if (attachmentFile) {
        const uploadedUrl = await handleFileUpload(attachmentFile);
        if (uploadedUrl) imageUrl = uploadedUrl;
      }

      await addDoc(collection(db, 'bugs'), {
        ...bugData,
        imageUrl,
        status: 'open',
        reporterId: user?.uid,
        source: 'manual',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      
      setIsOpen(false);
      setDedupeDialogOpen(false);
      setNewBug({ title: '', description: '', severity: 'medium', priority: 'p2', imageUrl: '' });
      setAttachmentFile(null);
      setPendingBugData(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'bugs');
    }
  };

  const handleStatusChange = async (bugId: string, newStatus: string) => {
    try {
      await updateDoc(doc(db, 'bugs', bugId), {
        status: newStatus,
        updatedAt: new Date().toISOString()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `bugs/${bugId}`);
    }
  };

  const handleDeleteBug = async (bugId: string) => {
    try {
      await deleteDoc(doc(db, 'bugs', bugId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `bugs/${bugId}`);
    }
  };

  const handleAnalyzeBug = async (bug: any) => {
    setSelectedBug(bug);
    setAiAnalysis('');
    setIsAnalyzing(true);
    setAiDialogOpen(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const responseStream = await ai.models.generateContentStream({
        model: 'gemini-3.1-pro-preview',
        contents: `You are an expert QA engineer and Lead Developer. Analyze the following bug report and provide:
        1. A brief root cause hypothesis.
        2. 2-3 suggested test cases to verify the fix.
        3. Potential impact or risks.
        
        Bug Title: ${bug.title}
        Description: ${bug.description || 'No description provided.'}
        Severity: ${bug.severity}
        `,
      });

      for await (const chunk of responseStream) {
        setAiAnalysis(prev => prev + chunk.text);
      }
    } catch (error) {
      console.error("AI Analysis failed:", error);
      setAiAnalysis("Failed to generate analysis. Please try again.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleGenerateReport = async () => {
    setIsGeneratingReport(true);
    setGeneratedReport('');
    
    try {
      const now = new Date();
      let filteredBugs = bugs;
      
      if (reportTimeframe === '7d') {
        const cutoff = new Date(now.setDate(now.getDate() - 7));
        filteredBugs = bugs.filter(b => new Date(b.createdAt) >= cutoff);
      } else if (reportTimeframe === '30d') {
        const cutoff = new Date(now.setDate(now.getDate() - 30));
        filteredBugs = bugs.filter(b => new Date(b.createdAt) >= cutoff);
      }

      if (filteredBugs.length === 0) {
        setGeneratedReport("No bugs found in the selected timeframe.");
        setIsGeneratingReport(false);
        return;
      }

      const bugDataString = filteredBugs.map(b => 
        `Title: ${b.title}\nStatus: ${b.status}\nSeverity: ${b.severity}\nCreated: ${new Date(b.createdAt).toLocaleDateString()}`
      ).join('\n\n');

      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const responseStream = await ai.models.generateContentStream({
        model: 'gemini-3.1-pro-preview',
        contents: `You are a QA Manager. Generate a neat, well-aligned, and professional executive summary report of the following bugs reported in the selected timeframe. 
        Use Markdown formatting to make it visually appealing. You MUST use Markdown tables where appropriate.
        
        Follow this EXACT structure and format:

        # Scope & Coverage Summary
        [Provide a brief bulleted list of the scope based on the bugs, e.g., Voice, Agent Desktop, Automation]

        # Test Types Executed
        [List the types of testing executed, e.g., Functional Testing, Regression Testing]

        # Out of Scope / Limited Coverage
        [Mention any areas that were blocked or had limited coverage based on the bugs]

        # QA Bug Testing Report
        [Create a standard Markdown table showing Severity (Critical, High, Medium, Low) vs Open/Closed counts based on the provided data. Ensure there are spaces around the pipes.]

        **Release Blocking Defects:** [Yes/No based on if there are open Critical/High bugs]

        # Repeat / Reappearing Bug Analysis
        **Reappearing Bugs Identified:** [Yes/No]
        [Create a standard Markdown table with columns: SN, Area, Bug Type, Impact. Populate it with any bugs that seem like repeats or are notable. Ensure there are spaces around the pipes.]

        # Top Quality Risks
        [List the top 3 most critical/high impact bugs. For each, include:]
        **[Bug Title]**
        *Impact:* [Severity]
        *Status:* [Status]

        # Final Recommendation
        "[Provide a 1-2 sentence recommendation on whether to release or delay based on the data]"

        # Conditions
        [List 2-3 conditions or next steps]

        # Notes
        [Any final notes or observations]
        
        Bugs Data:
        ${bugDataString}`,
      });

      for await (const chunk of responseStream) {
        setGeneratedReport(prev => prev + chunk.text);
      }
    } catch (error) {
      console.error("Report generation failed:", error);
      setGeneratedReport("Failed to generate report. Please try again.");
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const getSeverityColor = (severity: string) => {
    switch(severity) {
      case 'critical': return 'bg-red-100 text-red-800';
      case 'high': return 'bg-orange-100 text-orange-800';
      case 'medium': return 'bg-yellow-100 text-yellow-800';
      case 'low': return 'bg-green-100 text-green-800';
      default: return 'bg-slate-100 text-slate-800';
    }
  };

  const filteredAndSortedBugs = bugs
    .filter(bug => {
      const matchesSearch = bug.title.toLowerCase().includes(searchQuery.toLowerCase()) || bug.id.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === 'all' || bug.status === statusFilter;
      const matchesSeverity = severityFilter === 'all' || bug.severity === severityFilter;
      return matchesSearch && matchesStatus && matchesSeverity;
    })
    .sort((a, b) => {
      const aValue = a[sortConfig.key];
      const bValue = b[sortConfig.key];
      if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200/60 shadow-sm">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Bug Tracker</h1>
          <p className="text-slate-500 mt-1">Manage and track all reported defects.</p>
        </div>
        
        <div className="flex flex-wrap gap-3">
          <div className="flex bg-slate-100/80 p-1 rounded-xl backdrop-blur-sm border border-slate-200/50">
            <Button 
              variant={activeTab === 'list' ? 'default' : 'ghost'} 
              size="sm" 
              onClick={() => setActiveTab('list')}
              className={`rounded-lg transition-all ${activeTab === 'list' ? 'shadow-sm bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'}`}
            >
              <List className="w-4 h-4 mr-2" /> List
            </Button>
            <Button 
              variant={activeTab === 'kanban' ? 'default' : 'ghost'} 
              size="sm" 
              onClick={() => setActiveTab('kanban')}
              className={`rounded-lg transition-all ${activeTab === 'kanban' ? 'shadow-sm bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'}`}
            >
              <Kanban className="w-4 h-4 mr-2" /> Kanban
            </Button>
            <Button 
              variant={activeTab === 'dashboard' ? 'default' : 'ghost'} 
              size="sm" 
              onClick={() => setActiveTab('dashboard')}
              className={`rounded-lg transition-all ${activeTab === 'dashboard' ? 'shadow-sm bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'}`}
            >
              <LayoutDashboard className="w-4 h-4 mr-2" /> Dashboard
            </Button>
          </div>

          <Dialog open={reportDialogOpen} onOpenChange={setReportDialogOpen}>
            <DialogTrigger render={
              <Button variant="outline" className="text-indigo-600 border-indigo-200 hover:bg-indigo-50 rounded-xl">
                <FileText className="w-4 h-4 mr-2" />
                AI Report
              </Button>
            } />
            <DialogContent className="sm:max-w-[600px] max-h-[80vh] flex flex-col">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-indigo-600" />
                  Generate AI Bug Report
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-4 flex-1 flex flex-col min-h-0">
                <div className="flex items-end gap-4">
                  <div className="space-y-2 flex-1">
                    <Label>Timeframe</Label>
                    <Select value={reportTimeframe} onValueChange={setReportTimeframe}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select timeframe" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="7d">Last 7 Days</SelectItem>
                        <SelectItem value="30d">Last 30 Days</SelectItem>
                        <SelectItem value="all">All Time</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button 
                    onClick={handleGenerateReport} 
                    disabled={isGeneratingReport}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    {isGeneratingReport ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2" />}
                    Generate
                  </Button>
                  {generatedReport && (
                    <Button 
                      onClick={handleDownloadReport} 
                      variant="outline"
                      className="text-slate-700"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Download
                    </Button>
                  )}
                </div>
                
                <div className="flex-1 overflow-y-auto p-4 bg-slate-50 rounded-md border mt-4 min-h-[200px]">
                  {isGeneratingReport && !generatedReport ? (
                    <div className="flex flex-col items-center justify-center py-8 text-slate-500 h-full">
                      <Loader2 className="w-8 h-8 animate-spin mb-4 text-indigo-600" />
                      <p>Analyzing bug data and generating report...</p>
                    </div>
                  ) : generatedReport ? (
                    <div id="report-content" className="prose prose-sm prose-slate max-w-none p-4 bg-white rounded shadow-sm">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{generatedReport}</ReactMarkdown>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center h-full text-slate-400">
                      Select a timeframe and click Generate to create a report.
                    </div>
                  )}
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger render={<Button>Report Bug</Button>} />
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>Report New Bug</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreateBug} className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label htmlFor="title">Title</Label>
                  <Input 
                    id="title" 
                    value={newBug.title}
                    onChange={(e) => setNewBug({...newBug, title: e.target.value})}
                    required 
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea 
                    id="description" 
                    value={newBug.description}
                    onChange={(e) => setNewBug({...newBug, description: e.target.value})}
                    rows={4} 
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Severity</Label>
                    <Select value={newBug.severity} onValueChange={(v) => setNewBug({...newBug, severity: v})}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select severity" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="critical">Critical</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="low">Low</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Priority</Label>
                    <Select value={newBug.priority} onValueChange={(v) => setNewBug({...newBug, priority: v})}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select priority" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="p0">P0 (Blocker)</SelectItem>
                        <SelectItem value="p1">P1 (High)</SelectItem>
                        <SelectItem value="p2">P2 (Normal)</SelectItem>
                        <SelectItem value="p3">P3 (Low)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Attachment (Screenshot)</Label>
                  <div className="flex items-center gap-2">
                    <Input 
                      type="file" 
                      accept="image/*"
                      onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)}
                      className="cursor-pointer"
                    />
                    {attachmentFile && <span className="text-xs text-slate-500 truncate max-w-[100px]">{attachmentFile.name}</span>}
                  </div>
                </div>
                <div className="flex justify-end pt-4">
                  <Button type="submit" disabled={isCheckingDuplicate || isUploading}>
                    {isCheckingDuplicate ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                    {isUploading ? 'Uploading...' : isCheckingDuplicate ? 'Checking...' : 'Create Bug'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="flex gap-3">
        {activeTab !== 'dashboard' && (
          <div className="flex flex-1 gap-3 flex-wrap bg-white p-3 rounded-2xl border border-slate-200/60 shadow-sm">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input 
                placeholder="Search bugs..." 
                className="pl-9 bg-slate-50/50 border-slate-200 focus-visible:ring-indigo-500/30 rounded-xl"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[140px] bg-slate-50/50 border-slate-200 rounded-xl">
                <Filter className="w-4 h-4 mr-2 text-slate-400" />
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="blocked">Blocked</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
              </SelectContent>
            </Select>
            <Select value={severityFilter} onValueChange={setSeverityFilter}>
              <SelectTrigger className="w-[140px] bg-slate-50/50 border-slate-200 rounded-xl">
                <Filter className="w-4 h-4 mr-2 text-slate-400" />
                <SelectValue placeholder="Severity" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Severities</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {activeTab === 'dashboard' && <DashboardView bugs={bugs} />}
      
      {activeTab === 'kanban' && (
        <KanbanView 
          bugs={filteredAndSortedBugs} 
          onStatusChange={handleStatusChange}
          onAnalyze={handleAnalyzeBug}
          onDelete={handleDeleteBug}
          onClick={openEditDialog}
        />
      )}

      {activeTab === 'list' && (
        <Card className="rounded-2xl border-slate-200/60 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 uppercase bg-slate-50/80 border-b border-slate-200/60">
                <tr>
                  <th className="px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => handleSort('id')}>
                    <div className="flex items-center gap-1">ID <ArrowUpDown className="w-3 h-3" /></div>
                  </th>
                  <th className="px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => handleSort('title')}>
                    <div className="flex items-center gap-1">Title <ArrowUpDown className="w-3 h-3" /></div>
                  </th>
                  <th className="px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => handleSort('status')}>
                    <div className="flex items-center gap-1">Status <ArrowUpDown className="w-3 h-3" /></div>
                  </th>
                  <th className="px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => handleSort('severity')}>
                    <div className="flex items-center gap-1">Severity <ArrowUpDown className="w-3 h-3" /></div>
                  </th>
                  <th className="px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => handleSort('createdAt')}>
                    <div className="flex items-center gap-1">Created <ArrowUpDown className="w-3 h-3" /></div>
                  </th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAndSortedBugs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Search className="w-8 h-8 text-slate-300" />
                        <p>No bugs found matching your criteria.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredAndSortedBugs.map((bug) => (
                  <React.Fragment key={bug.id}>
                    <tr 
                      className={`bg-white hover:bg-slate-50/80 transition-colors cursor-pointer group`}
                      onClick={() => openEditDialog(bug)}
                    >
                      <td className="px-6 py-4 font-mono text-xs text-slate-500">
                        <div className="flex items-center gap-2">
                          {bug.id.substring(0, 8)}
                        </div>
                      </td>
                      <td className="px-6 py-4 font-medium text-slate-900 max-w-[300px] truncate">
                        {bug.title}
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant="outline" className="capitalize bg-white shadow-sm">
                          {bug.status.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider ${getSeverityColor(bug.severity)}`}>
                          {bug.severity}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-slate-500">
                        {new Date(bug.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-indigo-600 hover:bg-indigo-50 hover:text-indigo-700"
                            onClick={(e) => { e.stopPropagation(); handleAnalyzeBug(bug); }}
                            title="AI Analyze"
                          >
                            <Sparkles className="w-4 h-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-red-600 hover:bg-red-50 hover:text-red-700"
                            onClick={(e) => { e.stopPropagation(); handleDeleteBug(bug.id); }}
                            title="Delete Bug"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
      )}

      <Dialog open={aiDialogOpen} onOpenChange={setAiDialogOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-600" />
              AI Bug Analysis
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto p-4 bg-slate-50 rounded-md border mt-4">
            {isAnalyzing && !aiAnalysis ? (
              <div className="flex flex-col items-center justify-center py-8 text-slate-500">
                <Loader2 className="w-8 h-8 animate-spin mb-4 text-indigo-600" />
                <p>Analyzing bug report...</p>
              </div>
            ) : (
              <div className="prose prose-sm max-w-none whitespace-pre-wrap text-slate-700">
                {aiAnalysis}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={dedupeDialogOpen} onOpenChange={setDedupeDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-orange-600">
              <Sparkles className="w-5 h-5" />
              Potential Duplicate Found
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-slate-600 mb-4">
              Our AI detected that this bug might be a duplicate of an existing open bug:
            </p>
            {potentialDuplicate && (
              <div className="p-4 bg-orange-50 border border-orange-200 rounded-md mb-4">
                <p className="font-medium text-orange-900">{potentialDuplicate.title}</p>
                <p className="text-sm text-orange-700 mt-1 line-clamp-2">{potentialDuplicate.description}</p>
              </div>
            )}
            <p className="text-sm text-slate-500">Do you still want to create this new bug report?</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDedupeDialogOpen(false)}>Cancel</Button>
            <Button onClick={() => confirmCreateBug(pendingBugData)}>Yes, Create Anyway</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editForm} onOpenChange={(open) => {
        if (!open) {
          setEditForm(null);
          setAttachmentFile(null);
        }
      }}>
        <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Bug</DialogTitle>
          </DialogHeader>
          {editForm && (
            <div className="space-y-4 pt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Title</Label>
                  <Input 
                    value={editForm.title}
                    onChange={(e) => setEditForm({...editForm, title: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select value={editForm.status} onValueChange={(v) => setEditForm({...editForm, status: v})}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="open">Open</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="blocked">Blocked</SelectItem>
                      <SelectItem value="resolved">Resolved</SelectItem>
                      <SelectItem value="closed">Closed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Severity</Label>
                  <Select value={editForm.severity} onValueChange={(v) => setEditForm({...editForm, severity: v})}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="critical">Critical</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="low">Low</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Priority</Label>
                  <Select value={editForm.priority} onValueChange={(v) => setEditForm({...editForm, priority: v})}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="p0">P0 (Blocker)</SelectItem>
                      <SelectItem value="p1">P1 (High)</SelectItem>
                      <SelectItem value="p2">P2 (Normal)</SelectItem>
                      <SelectItem value="p3">P3 (Low)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea 
                  value={editForm.description}
                  onChange={(e) => setEditForm({...editForm, description: e.target.value})}
                  rows={4} 
                />
              </div>
              
              <div className="space-y-2">
                <Label>Attachment</Label>
                {editForm.imageUrl && (
                  <div className="mb-2">
                    <a href={editForm.imageUrl} target="_blank" rel="noopener noreferrer">
                      <img src={editForm.imageUrl} alt="Bug Attachment" className="max-h-48 rounded-md border shadow-sm" />
                    </a>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Input 
                    type="file" 
                    accept="image/*"
                    onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)}
                    className="cursor-pointer max-w-sm"
                  />
                  {attachmentFile && <span className="text-xs text-slate-500 truncate max-w-[100px]">{attachmentFile.name}</span>}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={() => {
                  setEditForm(null);
                  setAttachmentFile(null);
                }}>Cancel</Button>
                <Button onClick={handleSaveEdit} disabled={isUploading}>
                  {isUploading ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
