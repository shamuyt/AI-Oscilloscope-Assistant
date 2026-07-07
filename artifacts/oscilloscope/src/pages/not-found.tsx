import React from 'react';
import { Link } from 'wouter';
import { Button } from '@/components/ui/button';
import { AlertTriangle } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="h-full flex items-center justify-center bg-background">
      <div className="text-center space-y-6">
        <div className="relative inline-block">
          <AlertTriangle className="w-24 h-24 text-destructive mx-auto animate-pulse crt-glow" />
          <div className="absolute inset-0 border-4 border-destructive/20 rounded-full animate-ping"></div>
        </div>
        <div>
          <h1 className="text-4xl font-mono font-bold text-foreground">404: SIGNAL LOST</h1>
          <p className="mt-2 text-muted-foreground font-mono">The requested sector could not be located in memory.</p>
        </div>
        <Link href="/">
          <Button className="font-mono bg-primary text-primary-foreground hover:bg-primary/90 crt-border">
            RETURN TO TELEMETRY
          </Button>
        </Link>
      </div>
    </div>
  );
}
