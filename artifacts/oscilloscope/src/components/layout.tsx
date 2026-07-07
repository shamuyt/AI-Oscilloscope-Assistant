import React from 'react';
import { Link, useLocation } from 'wouter';
import { 
  ActivitySquare, 
  LayoutDashboard, 
  MessageSquare, 
  FolderClock, 
  FileText, 
  GraduationCap 
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Separator } from '@/components/ui/separator';

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  const navItems = [
    { href: '/', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/oscilloscope', label: 'Oscilloscope', icon: ActivitySquare },
    { href: '/experiments', label: 'Experiments', icon: FolderClock },
    { href: '/reports', label: 'Reports', icon: FileText },
    { href: '/chat', label: 'AI Assistant', icon: MessageSquare },
    { href: '/learning', label: 'Learning', icon: GraduationCap },
  ];

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden text-foreground selection:bg-primary/30">
      {/* Sidebar */}
      <aside className="w-64 border-r border-border bg-card flex flex-col z-10 shrink-0">
        <div className="p-6 flex items-center gap-3">
          <ActivitySquare className="w-8 h-8 text-primary crt-glow" />
          <div>
            <h1 className="font-mono font-bold text-lg leading-tight tracking-tight text-primary crt-glow">AI OSCILLOSCOPE</h1>
            <p className="text-[10px] uppercase font-mono text-primary/70 tracking-widest">Lab Assistant v1.0</p>
          </div>
        </div>
        
        <Separator className="bg-border/50" />
        
        <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
          <div className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-4 px-2">Navigation</div>
          {navItems.map((item) => {
            const isActive = location === item.href || (item.href !== '/' && location.startsWith(item.href));
            const Icon = item.icon;
            
            return (
              <Link 
                key={item.href} 
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-md font-mono text-sm transition-all duration-200 group",
                  isActive 
                    ? "bg-primary/10 text-primary crt-glow border border-primary/20" 
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                )}
                data-testid={`nav-${item.label.toLowerCase()}`}
              >
                <Icon className={cn("w-4 h-4", isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground")} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border mt-auto">
          <div className="flex items-center justify-between font-mono text-xs text-muted-foreground">
            <span>SYS STATUS</span>
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse shadow-[0_0_8px_hsl(var(--primary))]"></span>
              ONLINE
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-full relative overflow-hidden">
        {/* CRT Scanline Overlay */}
        <div className="pointer-events-none absolute inset-0 z-50 opacity-[0.03] bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] bg-[length:100%_4px,3px_100%]" />
        
        <div className="flex-1 overflow-y-auto scroll-smooth">
          {children}
        </div>
      </main>
    </div>
  );
}