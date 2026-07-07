import React from 'react';
import { useListLearningTopics } from '@workspace/api-client-react';
import { Link } from 'wouter';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { GraduationCap, BookOpen, AlertTriangle } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';

export default function Learning() {
  const { data: topics, isLoading, isError } = useListLearningTopics();

  if (isError) {
    return (
      <div className="p-8 flex items-center justify-center h-full">
        <div className="text-center space-y-4">
          <AlertTriangle className="w-12 h-12 text-destructive mx-auto" />
          <h2 className="text-xl font-mono text-destructive">Database Connection Error</h2>
          <p className="text-muted-foreground font-mono">Failed to load curriculum modules.</p>
        </div>
      </div>
    );
  }

  // Group topics by category
  const categories = topics?.reduce((acc, topic) => {
    if (!acc[topic.category]) acc[topic.category] = [];
    acc[topic.category].push(topic);
    return acc;
  }, {} as Record<string, typeof topics>) || {};

  return (
    <div className="p-8 space-y-8 max-w-7xl mx-auto h-full overflow-y-auto">
      <div>
        <h1 className="text-3xl font-mono font-bold text-foreground">TRAINING MODULES</h1>
        <p className="text-muted-foreground font-mono mt-1">Electronics & DSP theory integration</p>
      </div>

      {isLoading ? (
        <div className="space-y-8">
          <Skeleton className="h-8 w-48 mb-4" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-48 rounded-lg bg-secondary/50" />
            ))}
          </div>
        </div>
      ) : Object.keys(categories).length === 0 ? (
        <div className="flex flex-col items-center justify-center text-muted-foreground font-mono space-y-4 py-16">
          <GraduationCap className="w-16 h-16 opacity-20" />
          <p className="text-lg">NO MODULES AVAILABLE</p>
        </div>
      ) : (
        <div className="space-y-10">
          {Object.entries(categories).map(([category, catTopics]) => (
            <div key={category} className="space-y-4">
              <h2 className="text-xl font-mono font-bold text-primary flex items-center gap-2 border-b border-border/50 pb-2">
                <BookOpen className="w-5 h-5" /> {category}
              </h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {catTopics.map(topic => (
                  <Link key={topic.id} href={`/learning/${topic.id}`}>
                    <Card className="bg-card border-border crt-border hover:border-primary transition-colors cursor-pointer group h-full flex flex-col">
                      <CardHeader className="pb-2">
                        <div className="flex justify-between items-start">
                          <Badge variant="outline" className="font-mono text-xs rounded-none bg-secondary/50 text-muted-foreground border-border group-hover:border-primary/50">
                            {topic.lessonCount} LESSONS
                          </Badge>
                          <span className="font-mono text-2xl opacity-20 group-hover:opacity-100 group-hover:text-primary transition-all">
                            {topic.icon || '📘'}
                          </span>
                        </div>
                        <CardTitle className="font-mono text-lg mt-2 group-hover:text-primary transition-colors">
                          {topic.title}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="flex-1">
                        <CardDescription className="font-mono text-sm leading-relaxed text-muted-foreground line-clamp-3">
                          {topic.description}
                        </CardDescription>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
