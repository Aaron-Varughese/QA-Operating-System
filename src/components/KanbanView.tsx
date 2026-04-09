import React from 'react';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Sparkles, Trash2 } from 'lucide-react';
import { Button } from './ui/button';

const COLUMNS = [
  { id: 'open', title: 'Open', color: 'bg-red-50 border-red-200' },
  { id: 'in_progress', title: 'In Progress', color: 'bg-yellow-50 border-yellow-200' },
  { id: 'blocked', title: 'Blocked', color: 'bg-orange-50 border-orange-200' },
  { id: 'resolved', title: 'Resolved', color: 'bg-blue-50 border-blue-200' },
  { id: 'closed', title: 'Closed', color: 'bg-green-50 border-green-200' }
];

export const KanbanView = ({ 
  bugs, 
  onStatusChange,
  onAnalyze,
  onDelete,
  onClick
}: { 
  bugs: any[], 
  onStatusChange: (id: string, status: string) => void,
  onAnalyze: (bug: any) => void,
  onDelete: (id: string) => void,
  onClick: (bug: any) => void
}) => {

  const onDragEnd = (result: DropResult) => {
    const { destination, source, draggableId } = result;

    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;

    // The droppableId is the status
    onStatusChange(draggableId, destination.droppableId);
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

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <div className="flex gap-4 overflow-x-auto pb-4 min-h-[600px] items-start kanban-scroll">
        {COLUMNS.map(col => {
          const columnBugs = bugs.filter(b => b.status === col.id);
          
          return (
            <div key={col.id} className={`flex-shrink-0 w-80 rounded-xl border ${col.color} flex flex-col shadow-sm`}>
              <div className="p-3 border-b border-inherit bg-white/60 backdrop-blur-sm rounded-t-xl flex justify-between items-center">
                <h3 className="font-semibold text-slate-700">{col.title}</h3>
                <Badge variant="secondary" className="bg-white shadow-sm">{columnBugs.length}</Badge>
              </div>
              
              <Droppable droppableId={col.id}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`flex-1 p-3 flex flex-col gap-3 min-h-[150px] transition-colors rounded-b-xl ${snapshot.isDraggingOver ? 'bg-slate-900/5' : ''}`}
                  >
                    {columnBugs.map((bug, index) => (
                      <Draggable key={bug.id} draggableId={bug.id} index={index}>
                        {(provided, snapshot) => (
                          <Card
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                            className={`cursor-grab active:cursor-grabbing shadow-sm hover:shadow-md transition-all duration-200 border-slate-200/60 rounded-xl ${snapshot.isDragging ? 'shadow-xl ring-2 ring-indigo-500/20 scale-[1.02]' : ''}`}
                            onClick={() => onClick(bug)}
                          >
                            <CardContent className="p-4 flex flex-col gap-3">
                              <div className="flex justify-between items-start gap-2">
                                <span className="font-mono text-xs text-slate-400">{bug.id.substring(0, 6)}</span>
                                <span className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider ${getSeverityColor(bug.severity)}`}>
                                  {bug.severity}
                                </span>
                              </div>
                              
                              <p className="font-medium text-sm text-slate-900 line-clamp-2 leading-snug">
                                {bug.title}
                              </p>
                              
                              {bug.imageUrl && (
                                <div className="mt-1">
                                  <img src={bug.imageUrl} alt="Attachment" className="h-24 w-full object-cover rounded-md border" />
                                </div>
                              )}

                              <div className="flex items-center justify-between mt-1 pt-3 border-t border-slate-100">
                                <span className="text-xs text-slate-500 font-medium uppercase">{bug.priority}</span>
                                <div className="flex gap-1">
                                  <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="h-6 w-6 text-indigo-600 hover:bg-indigo-50"
                                    onClick={(e) => { e.stopPropagation(); onAnalyze(bug); }}
                                    title="AI Analyze"
                                  >
                                    <Sparkles className="w-3.5 h-3.5" />
                                  </Button>
                                  <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="h-6 w-6 text-red-600 hover:bg-red-50"
                                    onClick={(e) => { e.stopPropagation(); onDelete(bug.id); }}
                                    title="Delete Bug"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </Button>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </div>
          );
        })}
      </div>
    </DragDropContext>
  );
};
