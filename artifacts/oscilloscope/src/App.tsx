import React, { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Route, Switch, Router as WouterRouter } from 'wouter';

import { Layout } from '@/components/layout';
import Dashboard from '@/pages/dashboard';
import Oscilloscope from '@/pages/oscilloscope';
import Chat from '@/pages/chat';
import Experiments from '@/pages/experiments';
import ExperimentDetail from '@/pages/experiment-detail';
import Reports from '@/pages/reports';
import Learning from '@/pages/learning';
import LearningTopic from '@/pages/learning-topic';
import NotFound from '@/pages/not-found';

const queryClient = new QueryClient();

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/oscilloscope" component={Oscilloscope} />
        <Route path="/chat" component={Chat} />
        <Route path="/experiments" component={Experiments} />
        <Route path="/experiments/:id" component={ExperimentDetail} />
        <Route path="/reports" component={Reports} />
        <Route path="/learning" component={Learning} />
        <Route path="/learning/:id" component={LearningTopic} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function ThemeManager({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Force dark mode for lab instrument aesthetic
    document.documentElement.classList.add('dark');
  }, []);
  
  return <>{children}</>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeManager>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </ThemeManager>
    </QueryClientProvider>
  );
}

export default App;
