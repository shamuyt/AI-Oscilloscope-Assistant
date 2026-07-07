import React, { useState } from 'react';
import { useListExperiments, useDeleteExperiment } from '@workspace/api-client-react';
import { Link } from 'wouter';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { FolderClock, Search, Eye, Trash2, AlertTriangle, ActivitySquare } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

export default function Experiments() {
  const { data: experiments, isLoading, isError } = useListExperiments();
  const deleteMutation = useDeleteExperiment();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchParams] = useState('');

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this capture from memory?")) return;
    
    try {
      await deleteMutation.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: ['/api/experiments'] });
      toast({ title: "Memory Purged", description: `Experiment ${id} deleted.` });
    } catch (err) {
      toast({ title: "Delete Failed", variant: "destructive" });
    }
  };

  const filteredExperiments = experiments?.filter(exp => 
    exp.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    exp.signalType.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  if (isError) {
    return (
      <div className="p-8 flex items-center justify-center h-full">
        <div className="text-center space-y-4">
          <AlertTriangle className="w-12 h-12 text-destructive mx-auto" />
          <h2 className="text-xl font-mono text-destructive">Memory Read Error</h2>
          <p className="text-muted-foreground font-mono">Failed to access experiments database.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto h-full flex flex-col">
      <div className="flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-3xl font-mono font-bold text-foreground">SAVED EXPERIMENTS</h1>
          <p className="text-muted-foreground font-mono mt-1">Non-volatile waveform capture memory</p>
        </div>
        <Link href="/oscilloscope">
          <Button className="font-mono bg-primary text-primary-foreground hover:bg-primary/90">
            <ActivitySquare className="w-4 h-4 mr-2" />
            NEW CAPTURE
          </Button>
        </Link>
      </div>

      <Card className="bg-card border-border crt-border flex-1 flex flex-col overflow-hidden">
        <CardHeader className="border-b border-border pb-4 shrink-0">
          <div className="flex items-center justify-between">
            <CardTitle className="font-mono flex items-center gap-2 text-primary">
              <FolderClock className="w-5 h-5" /> MEMORY BANK
            </CardTitle>
            <div className="relative w-72">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search index..."
                className="pl-8 font-mono bg-background border-border text-foreground"
                value={searchTerm}
                onChange={(e) => setSearchParams(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0 flex-1 overflow-auto">
          {isLoading ? (
            <div className="p-4 space-y-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full bg-secondary/50" />
              ))}
            </div>
          ) : filteredExperiments.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground font-mono space-y-4 py-16">
              <FolderClock className="w-16 h-16 opacity-20" />
              <p className="text-lg">MEMORY BANK EMPTY</p>
              <p className="text-sm opacity-60">No matching captures found.</p>
            </div>
          ) : (
            <Table>
              <TableHeader className="bg-secondary/30 sticky top-0 z-10">
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="font-mono text-primary">ID / DATE</TableHead>
                  <TableHead className="font-mono text-primary">NAME</TableHead>
                  <TableHead className="font-mono text-primary">SIGNAL TYPE</TableHead>
                  <TableHead className="font-mono text-primary text-right">FREQ / AMP</TableHead>
                  <TableHead className="font-mono text-primary text-right">ACTIONS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredExperiments.map((exp) => (
                  <TableRow key={exp.id} className="border-border hover:bg-secondary/40 transition-colors cursor-default group">
                    <TableCell className="font-mono">
                      <div className="text-foreground">EXP-{exp.id.toString().padStart(4, '0')}</div>
                      <div className="text-xs text-muted-foreground">{new Date(exp.createdAt).toLocaleDateString()}</div>
                    </TableCell>
                    <TableCell className="font-mono font-medium">{exp.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono border-primary text-primary bg-primary/10 rounded-none">
                        {exp.signalType.toUpperCase()}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-right text-muted-foreground">
                      <div>{exp.frequency ? `${exp.frequency} Hz` : 'N/A'}</div>
                      <div className="text-xs">{exp.amplitude ? `${exp.amplitude} V` : 'N/A'}</div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Link href={`/experiments/${exp.id}`}>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-primary hover:text-primary hover:bg-primary/20">
                            <Eye className="w-4 h-4" />
                          </Button>
                        </Link>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/20"
                          onClick={() => handleDelete(exp.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
