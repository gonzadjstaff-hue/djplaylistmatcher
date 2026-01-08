import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Loader2 } from 'lucide-react';

interface AnalysisProgressProps {
  progress: number;
}

export function AnalysisProgress({ progress }: AnalysisProgressProps) {
  return (
    <Card className="glass-card">
      <CardContent className="py-12">
        <div className="flex flex-col items-center gap-6">
          <div className="relative">
            <div className="h-20 w-20 rounded-full border-4 border-primary/20" />
            <Loader2 className="absolute inset-0 h-20 w-20 animate-spin text-primary" />
          </div>
          
          <div className="text-center space-y-2">
            <h3 className="text-xl font-semibold">Analizando playlist...</h3>
            <p className="text-muted-foreground">
              Comparando canciones con tu biblioteca
            </p>
          </div>
          
          <div className="w-full max-w-xs space-y-2">
            <Progress value={progress} className="h-2" />
            <p className="text-center text-sm text-muted-foreground">
              {Math.round(progress)}%
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
