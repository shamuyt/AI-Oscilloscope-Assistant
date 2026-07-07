import React, { useState } from 'react';
import { useListReports, useGenerateReport } from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { FileText, Download, Plus, AlertTriangle, FileCheck2, BookMarked } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useQueryClient } from '@tanstack/react-query';

export default function Reports() {
  const { data: reports, isLoading, isError } = useListReports();
  const generateMutation = useGenerateReport();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    studentName: '',
    experimentName: 'Lab 1: Basic Waveforms',
    collegeName: 'ECE Department'
  });

  const experimentPresets = [
    'Lab 1: Basic Waveforms',
    'Lab 2: Fourier Analysis & FFT',
    'Lab 3: RC Filter Frequency Response',
    'Lab 4: Op-Amp Amplifier Circuits',
    'Lab 5: PWM Signal Generation',
    'Lab 6: Signal Sampling & Aliasing',
    'Lab 7: Harmonic Distortion Analysis',
    'Lab 8: Fault Diagnosis in Power Circuits',
  ];

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.studentName) return;

    try {
      await generateMutation.mutateAsync({
        data: {
          studentName: formData.studentName,
          experimentName: formData.experimentName,
          collegeName: formData.collegeName,
          // Sending dummy data to satisfy backend requirement for standard report
          aiExplanation: "The signal demonstrated standard periodicity with characteristics matching the theoretical model. No significant anomalies were detected during the observation window.",
          analysisJson: JSON.stringify({ frequency: 1000, peakToPeak: 10, rmsVoltage: 3.53 }),
          classificationJson: JSON.stringify({ signalType: "sine", confidence: 0.99 }),
        }
      });
      queryClient.invalidateQueries({ queryKey: ['/api/reports'] });
      setIsDialogOpen(false);
      setFormData({ ...formData, studentName: '' });
      toast({ title: "Report Generated", description: "PDF is ready for download." });
    } catch (err) {
      toast({ title: "Generation Failed", variant: "destructive" });
    }
  };

  const handleDownload = (base64: string, filename: string) => {
    try {
      const binaryString = window.atob(base64);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      
      const link = document.createElement('a');
      link.href = url;
      link.download = `${filename}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      toast({ title: "Download Failed", description: "PDF data corrupted.", variant: "destructive" });
    }
  };

  if (isError) {
    return (
      <div className="p-8 flex items-center justify-center h-full">
        <div className="text-center space-y-4">
          <AlertTriangle className="w-12 h-12 text-destructive mx-auto" />
          <h2 className="text-xl font-mono text-destructive">Report Spooler Error</h2>
          <p className="text-muted-foreground font-mono">Failed to access report directory.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6 max-w-7xl mx-auto h-full flex flex-col">
      <div className="flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-3xl font-mono font-bold text-foreground">LAB REPORTS</h1>
          <p className="text-muted-foreground font-mono mt-1">Generated PDF documentation</p>
        </div>
        
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="font-mono bg-primary text-primary-foreground hover:bg-primary/90">
              <Plus className="w-4 h-4 mr-2" /> NEW REPORT
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-card border-border crt-border sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle className="font-mono text-primary flex items-center gap-2">
                <FileText className="w-5 h-5" /> COMPILE LAB REPORT
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleGenerate} className="space-y-4 py-4">
              <div className="space-y-2">
                <Label className="font-mono text-xs text-muted-foreground flex items-center gap-1">
                  <BookMarked className="w-3 h-3" /> QUICK TEMPLATE
                </Label>
                <Select
                  value={formData.experimentName}
                  onValueChange={(v) => setFormData({...formData, experimentName: v})}
                >
                  <SelectTrigger className="font-mono text-xs h-8 bg-background border-border">
                    <SelectValue placeholder="Choose a preset experiment..." />
                  </SelectTrigger>
                  <SelectContent>
                    {experimentPresets.map(p => (
                      <SelectItem key={p} value={p} className="font-mono text-xs">{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="studentName" className="font-mono text-xs text-muted-foreground">STUDENT ID / NAME</Label>
                <Input 
                  id="studentName" 
                  value={formData.studentName}
                  onChange={(e) => setFormData({...formData, studentName: e.target.value})}
                  className="font-mono bg-background border-border"
                  placeholder="e.g. John Doe (ID: 1001)"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="experimentName" className="font-mono text-xs text-muted-foreground">EXPERIMENT TITLE</Label>
                <Input 
                  id="experimentName" 
                  value={formData.experimentName}
                  onChange={(e) => setFormData({...formData, experimentName: e.target.value})}
                  className="font-mono bg-background border-border"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="collegeName" className="font-mono text-xs text-muted-foreground">INSTITUTION</Label>
                <Input 
                  id="collegeName" 
                  value={formData.collegeName}
                  onChange={(e) => setFormData({...formData, collegeName: e.target.value})}
                  className="font-mono bg-background border-border"
                />
              </div>
              <DialogFooter className="pt-4">
                <Button 
                  type="submit" 
                  className="w-full font-mono bg-primary text-primary-foreground hover:bg-primary/90"
                  disabled={generateMutation.isPending}
                >
                  {generateMutation.isPending ? 'COMPILING PDF...' : 'GENERATE'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="bg-card border-border crt-border flex-1 flex flex-col overflow-hidden">
        <CardHeader className="border-b border-border pb-4 shrink-0">
          <CardTitle className="font-mono flex items-center gap-2 text-primary">
            <FileCheck2 className="w-5 h-5" /> DOCUMENT SPOOL
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 flex-1 overflow-auto">
          {isLoading ? (
            <div className="p-4 space-y-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full bg-secondary/50" />
              ))}
            </div>
          ) : reports?.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground font-mono space-y-4 py-16">
              <FileText className="w-16 h-16 opacity-20" />
              <p className="text-lg">SPOOL EMPTY</p>
              <p className="text-sm opacity-60">No reports have been generated yet.</p>
            </div>
          ) : (
            <Table>
              <TableHeader className="bg-secondary/30 sticky top-0 z-10">
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="font-mono text-primary">REPORT ID</TableHead>
                  <TableHead className="font-mono text-primary">EXPERIMENT</TableHead>
                  <TableHead className="font-mono text-primary">STUDENT</TableHead>
                  <TableHead className="font-mono text-primary">DATE</TableHead>
                  <TableHead className="font-mono text-primary text-right">ACTION</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reports?.map((report) => (
                  <TableRow key={report.id} className="border-border hover:bg-secondary/40 transition-colors">
                    <TableCell className="font-mono font-medium">
                      DOC-{report.id.toString().padStart(4, '0')}
                    </TableCell>
                    <TableCell className="font-mono text-muted-foreground">{report.experimentName}</TableCell>
                    <TableCell className="font-mono">{report.studentName}</TableCell>
                    <TableCell className="font-mono text-sm text-muted-foreground">
                      {new Date(report.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="font-mono border-primary text-primary hover:bg-primary/20 h-8"
                        disabled={!report.pdfBase64}
                        onClick={() => report.pdfBase64 && handleDownload(report.pdfBase64, `Lab_Report_${report.id}`)}
                      >
                        <Download className="w-4 h-4 mr-2" /> PDF
                      </Button>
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
