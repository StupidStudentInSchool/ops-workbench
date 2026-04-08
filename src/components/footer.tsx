'use client';

import { useLanguage } from '@/hooks/use-language';
import { Code2, Heart } from 'lucide-react';

export function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="py-6 px-4 border-t border-border/50 bg-card">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Logo */}
          <div className="flex items-center gap-2 text-primary font-bold">
            <Code2 className="w-5 h-5" />
            <span>OPC</span>
          </div>

          {/* Copyright */}
          <div className="text-sm text-muted-foreground text-center">
            {t.footer.copyright}
          </div>

          {/* Made with love */}
          <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <span>Built with</span>
            <Heart className="w-3.5 h-3.5 text-red-500 fill-red-500" />
            <span>& Code</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
