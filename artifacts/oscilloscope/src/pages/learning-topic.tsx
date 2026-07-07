import React, { useState } from 'react';
import { useParams, Link } from 'wouter';
import { useGetLearningTopic } from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, BookOpen, CheckCircle2, ChevronRight, AlertTriangle, HelpCircle } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';

export default function LearningTopic() {
  const { id } = useParams();
  const { data: topic, isLoading, isError } = useGetLearningTopic(id || '', {
    query: { enabled: !!id }
  });

  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [showResults, setShowResults] = useState(false);

  if (isLoading) {
    return (
      <div className="p-8 space-y-6 max-w-4xl mx-auto h-full">
        <Skeleton className="h-8 w-24 mb-6" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (isError || !topic) {
    return (
      <div className="p-8 flex items-center justify-center h-full">
        <div className="text-center space-y-4">
          <AlertTriangle className="w-12 h-12 text-destructive mx-auto" />
          <h2 className="text-xl font-mono text-destructive">Module Not Found</h2>
          <Link href="/learning">
            <Button variant="outline" className="font-mono mt-4">BACK TO DIRECTORY</Button>
          </Link>
        </div>
      </div>
    );
  }

  const score = showResults 
    ? topic.quiz.reduce((acc, q, idx) => acc + (quizAnswers[idx] === q.correctIndex ? 1 : 0), 0)
    : 0;

  return (
    <div className="p-8 space-y-6 max-w-5xl mx-auto flex flex-col h-full overflow-hidden">
      <div className="flex items-center gap-4 shrink-0">
        <Link href="/learning">
          <Button variant="ghost" size="icon" className="hover:bg-secondary">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <div className="text-xs font-mono text-primary mb-1 uppercase tracking-widest">{topic.category}</div>
          <h1 className="text-2xl font-mono font-bold text-foreground flex items-center gap-3">
            {topic.title}
          </h1>
        </div>
      </div>

      <Card className="bg-card border-border crt-border flex-1 flex flex-col overflow-hidden">
        <Tabs defaultValue="lesson-0" className="flex-1 flex flex-col">
          <div className="border-b border-border/50 px-4 pt-4 bg-secondary/10 shrink-0">
            <TabsList className="bg-transparent space-x-2 h-auto pb-4 overflow-x-auto justify-start w-full">
              {topic.lessons.map((lesson, idx) => (
                <TabsTrigger 
                  key={`t-l-${idx}`} 
                  value={`lesson-${idx}`}
                  className="font-mono text-xs border border-border data-[state=active]:bg-primary/20 data-[state=active]:border-primary data-[state=active]:text-primary px-4 py-2"
                >
                  <BookOpen className="w-3 h-3 mr-2" />
                  {idx + 1}. {lesson.title.substring(0, 15)}...
                </TabsTrigger>
              ))}
              {topic.quiz && topic.quiz.length > 0 && (
                <TabsTrigger 
                  value="quiz"
                  className="font-mono text-xs border border-border data-[state=active]:bg-chart-4/20 data-[state=active]:border-chart-4 data-[state=active]:text-chart-4 px-4 py-2"
                >
                  <HelpCircle className="w-3 h-3 mr-2" />
                  KNOWLEDGE CHECK
                </TabsTrigger>
              )}
            </TabsList>
          </div>

          <div className="flex-1 overflow-y-auto p-6 md:p-10 bg-background relative">
            <div className="pointer-events-none absolute inset-0 z-0 opacity-10 bg-[radial-gradient(circle_at_center,hsl(var(--primary))_0,transparent_100%)] mix-blend-screen" />
            
            <div className="max-w-3xl mx-auto relative z-10">
              {topic.lessons.map((lesson, idx) => (
                <TabsContent key={`c-l-${idx}`} value={`lesson-${idx}`} className="space-y-8 m-0 outline-none">
                  <div>
                    <h2 className="text-2xl font-mono font-bold text-primary border-b border-primary/30 pb-4 mb-6">
                      {lesson.title}
                    </h2>
                    
                    <div className="prose prose-invert prose-p:font-mono prose-p:text-muted-foreground prose-p:leading-relaxed max-w-none">
                      {lesson.content.split('\n\n').map((p, i) => (
                        <p key={i}>{p}</p>
                      ))}
                    </div>
                  </div>

                  {lesson.formula && (
                    <div className="my-8 p-6 border border-chart-2/30 bg-chart-2/5 rounded-lg text-center">
                      <div className="text-xs font-mono text-chart-2 mb-3 uppercase tracking-widest">Key Formula</div>
                      <div className="font-mono text-xl tracking-wider text-foreground">
                        {lesson.formula}
                      </div>
                    </div>
                  )}

                  {lesson.keyPoints && lesson.keyPoints.length > 0 && (
                    <div className="mt-8 bg-secondary/30 p-6 border-l-2 border-primary rounded-r">
                      <h3 className="font-mono text-lg font-bold text-foreground mb-4 flex items-center gap-2">
                        <CheckCircle2 className="w-5 h-5 text-primary" /> KEY TAKEAWAYS
                      </h3>
                      <ul className="space-y-3 font-mono text-sm text-muted-foreground list-none pl-0">
                        {lesson.keyPoints.map((point, i) => (
                          <li key={i} className="flex items-start gap-3">
                            <span className="text-primary mt-0.5">▸</span>
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  
                  {/* Next button helper (visual only, requires manual tab switch in real implementation) */}
                  <div className="flex justify-end pt-8">
                    <div className="text-xs font-mono text-muted-foreground flex items-center gap-1">
                      CONTINUE TO NEXT TAB <ChevronRight className="w-4 h-4" />
                    </div>
                  </div>
                </TabsContent>
              ))}

              {topic.quiz && topic.quiz.length > 0 && (
                <TabsContent value="quiz" className="space-y-8 m-0 outline-none">
                  <div>
                    <h2 className="text-2xl font-mono font-bold text-chart-4 border-b border-chart-4/30 pb-4 mb-6">
                      KNOWLEDGE CHECK
                    </h2>
                    <p className="font-mono text-muted-foreground mb-8">
                      Verify your understanding of the concepts covered in this module.
                    </p>

                    <div className="space-y-10">
                      {topic.quiz.map((q, qIdx) => (
                        <div key={qIdx} className={`p-6 rounded-lg border ${
                          showResults 
                            ? quizAnswers[qIdx] === q.correctIndex 
                              ? 'border-primary/50 bg-primary/5' 
                              : 'border-destructive/50 bg-destructive/5'
                            : 'border-border bg-card'
                        }`}>
                          <h3 className="font-mono text-foreground font-medium mb-4 text-base">
                            {qIdx + 1}. {q.question}
                          </h3>
                          
                          <RadioGroup 
                            disabled={showResults}
                            value={quizAnswers[qIdx] !== undefined ? quizAnswers[qIdx].toString() : undefined}
                            onValueChange={(val) => setQuizAnswers({...quizAnswers, [qIdx]: parseInt(val)})}
                            className="space-y-3"
                          >
                            {q.options.map((opt, oIdx) => (
                              <div key={oIdx} className="flex items-center space-x-3 bg-background p-3 rounded border border-border/50">
                                <RadioGroupItem value={oIdx.toString()} id={`q${qIdx}-o${oIdx}`} className={showResults && oIdx === q.correctIndex ? 'text-primary border-primary' : ''} />
                                <Label 
                                  htmlFor={`q${qIdx}-o${oIdx}`} 
                                  className={`font-mono text-sm leading-tight cursor-pointer ${
                                    showResults && oIdx === q.correctIndex ? 'text-primary font-bold' : 'text-muted-foreground'
                                  }`}
                                >
                                  {opt}
                                </Label>
                              </div>
                            ))}
                          </RadioGroup>

                          {showResults && (
                            <div className={`mt-4 p-3 text-sm font-mono rounded ${
                              quizAnswers[qIdx] === q.correctIndex 
                                ? 'text-primary' 
                                : 'text-destructive'
                            }`}>
                              <span className="font-bold mr-2">Explanation:</span> 
                              {q.explanation}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="mt-8 border-t border-border pt-6 flex items-center justify-between">
                      {showResults ? (
                        <>
                          <div className="font-mono text-lg">
                            Score: <span className={score === topic.quiz.length ? 'text-primary font-bold' : 'text-foreground font-bold'}>
                              {score} / {topic.quiz.length}
                            </span>
                          </div>
                          <Button 
                            variant="outline" 
                            className="font-mono"
                            onClick={() => {
                              setShowResults(false);
                              setQuizAnswers({});
                            }}
                          >
                            RETRY QUIZ
                          </Button>
                        </>
                      ) : (
                        <Button 
                          className="font-mono bg-chart-4 text-white hover:bg-chart-4/90 ml-auto"
                          disabled={Object.keys(quizAnswers).length < topic.quiz.length}
                          onClick={() => setShowResults(true)}
                        >
                          EVALUATE ANSWERS
                        </Button>
                      )}
                    </div>

                  </div>
                </TabsContent>
              )}
            </div>
          </div>
        </Tabs>
      </Card>
    </div>
  );
}
