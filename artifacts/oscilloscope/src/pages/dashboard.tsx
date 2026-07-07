import React from 'react';
import { useGetDashboardStats } from '@workspace/api-client-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ActivitySquare, BookOpen, Clock, FileText, FlaskConical, MessageSquare, AlertTriangle } from 'lucide-react';
import { Link } from 'wouter';
import { Skeleton } from '@/components/ui/skeleton';

export default function Dashboard() {
  const { data: stats, isLoading, isError } = useGetDashboardStats();

  if (isLoading) {
    return (
      <div className="p-8 space-y-6">
        <Skeleton className="h-10 w-48 mb-6" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  if (isError || !stats) {
    return (
      <div className="p-8 flex items-center justify-center h-full">
        <div className="text-center space-y-4">
          <AlertTriangle className="w-12 h-12 text-destructive mx-auto" />
          <h2 className="text-xl font-mono text-destructive">Failed to load system stats</h2>
          <p className="text-muted-foreground font-mono">Check connection to instrument mainframe.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-mono font-bold text-foreground">SYSTEM OVERVIEW</h1>
          <p className="text-muted-foreground font-mono mt-1">AI Oscilloscope Assistant Telemetry</p>
        </div>
        <div className="flex gap-4">
          <Link href="/learning">
            <Button variant="outline" className="font-mono border-primary/30 text-primary hover:bg-primary/10">
              <BookOpen className="w-4 h-4 mr-2" />
              LEARNING MODULES
            </Button>
          </Link>
          <Link href="/oscilloscope">
            <Button className="font-mono bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_0_15px_hsl(var(--primary)/0.3)]">
              <ActivitySquare className="w-4 h-4 mr-2" />
              LAUNCH SCOPE
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-card border-border crt-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-mono font-medium text-muted-foreground">TOTAL EXPERIMENTS</CardTitle>
            <FlaskConical className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-mono font-bold text-foreground">{stats.totalExperiments}</div>
          </CardContent>
        </Card>
        
        <Card className="bg-card border-border crt-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-mono font-medium text-muted-foreground">GENERATED REPORTS</CardTitle>
            <FileText className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-mono font-bold text-foreground">{stats.totalReports}</div>
          </CardContent>
        </Card>

        <Card className="bg-card border-border crt-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-mono font-medium text-muted-foreground">AI CONVERSATIONS</CardTitle>
            <MessageSquare className="w-4 h-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-mono font-bold text-foreground">{stats.totalConversations}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Experiments */}
        <Card className="bg-card border-border flex flex-col crt-border">
          <CardHeader>
            <CardTitle className="font-mono flex items-center gap-2">
              <Clock className="w-5 h-5 text-primary" /> 
              RECENT CAPTURES
            </CardTitle>
            <CardDescription className="font-mono">Latest waveforms stored in memory</CardDescription>
          </CardHeader>
          <CardContent className="flex-1">
            {stats.recentExperiments.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-muted-foreground font-mono space-y-2 py-8">
                <FlaskConical className="w-8 h-8 opacity-50" />
                <p>No captures in memory.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {stats.recentExperiments.map(exp => (
                  <div key={exp.id} className="flex items-center justify-between p-3 rounded bg-secondary/50 border border-border/50">
                    <div>
                      <div className="font-mono text-sm text-primary">{exp.name}</div>
                      <div className="font-mono text-xs text-muted-foreground">{new Date(exp.createdAt).toLocaleString()}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-xs px-2 py-1 rounded bg-background border border-border text-foreground inline-block">
                        {exp.signalType.toUpperCase()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Signal Types Breakdown */}
        <Card className="bg-card border-border flex flex-col crt-border">
          <CardHeader>
            <CardTitle className="font-mono">SIGNAL DEMOGRAPHICS</CardTitle>
            <CardDescription className="font-mono">Distribution of analyzed signal types</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col">
             {stats.signalTypeBreakdown.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-muted-foreground font-mono space-y-2 py-8">
                  <ActivitySquare className="w-8 h-8 opacity-50" />
                  <p>Insufficient data.</p>
                </div>
             ) : (
               <div className="space-y-4">
                  {stats.signalTypeBreakdown.map((item, idx) => {
                    const maxCount = Math.max(...stats.signalTypeBreakdown.map(i => i.count));
                    const percentage = (item.count / maxCount) * 100;
                    return (
                      <div key={idx} className="space-y-1">
                        <div className="flex justify-between font-mono text-xs">
                          <span className="text-foreground uppercase">{item.label}</span>
                          <span className="text-primary">{item.count} captures</span>
                        </div>
                        <div className="h-2 w-full bg-secondary rounded overflow-hidden">
                          <div 
                            className="h-full bg-primary" 
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
               </div>
             )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
