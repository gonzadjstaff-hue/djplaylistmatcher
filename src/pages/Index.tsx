import { useState, useCallback } from 'react';
import { Header } from '@/components/Header';
import { StepIndicator } from '@/components/StepIndicator';
import { PlaylistInput } from '@/components/PlaylistInput';
import { LibraryUpload } from '@/components/LibraryUpload';
import { MatchingConfig } from '@/components/MatchingConfig';
import { AnalysisProgress } from '@/components/AnalysisProgress';
import { ResultsView } from '@/components/ResultsView';
import { useMatcherWorker } from '@/hooks/useMatcherWorker';
import type { MatchingConfig as MatchingConfigType } from '@/core/types';

const STEPS = [
  { id: 1, title: 'Playlist', description: 'Pega la playlist del cliente' },
  { id: 2, title: 'Biblioteca', description: 'Sube tu biblioteca' },
  { id: 3, title: 'Configurar', description: 'Ajusta parámetros' },
  { id: 4, title: 'Resultados', description: 'Ver resultados' },
];

const DEFAULT_CONFIG: MatchingConfigType = {
  sureThreshold: 85,
  probableThreshold: 70,
  artistWeight: 0.4,
  titleWeight: 0.6,
  strictMode: false,
};

export default function Index() {
  const [currentStep, setCurrentStep] = useState(1);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [playlistText, setPlaylistText] = useState('');
  const [config, setConfig] = useState<MatchingConfigType>(DEFAULT_CONFIG);
  
  const { 
    isLoading, 
    progress, 
    error, 
    libraryCount, 
    result,
    indexLibrary,
    analyze,
    reset: resetWorker
  } = useMatcherWorker();

  const markStepComplete = (step: number) => {
    if (!completedSteps.includes(step)) {
      setCompletedSteps(prev => [...prev, step]);
    }
  };

  const handlePlaylistNext = () => {
    markStepComplete(1);
    setCurrentStep(2);
  };

  const handleLibraryLoaded = useCallback(async (content: string, filename: string) => {
    await indexLibrary(content, filename);
  }, [indexLibrary]);

  const handleLibraryNext = () => {
    markStepComplete(2);
    setCurrentStep(3);
  };

  const handleAnalyze = async () => {
    markStepComplete(3);
    setCurrentStep(4);
    await analyze(playlistText, config);
  };

  const handleReset = () => {
    resetWorker();
    setPlaylistText('');
    setCurrentStep(1);
    setCompletedSteps([]);
    setConfig(DEFAULT_CONFIG);
  };

  const playlistLineCount = playlistText.split('\n').filter(l => l.trim()).length;

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="container max-w-3xl px-4 py-8">
        {currentStep < 4 && (
          <StepIndicator 
            steps={STEPS} 
            currentStep={currentStep} 
            completedSteps={completedSteps} 
          />
        )}
        
        {currentStep === 1 && (
          <PlaylistInput
            value={playlistText}
            onChange={setPlaylistText}
            onNext={handlePlaylistNext}
          />
        )}
        
        {currentStep === 2 && (
          <LibraryUpload
            onLibraryLoaded={handleLibraryLoaded}
            libraryCount={libraryCount}
            isLoading={isLoading}
            error={error}
            progress={progress}
            onNext={handleLibraryNext}
            onBack={() => setCurrentStep(1)}
          />
        )}
        
        {currentStep === 3 && (
          <MatchingConfig
            config={config}
            onChange={setConfig}
            onAnalyze={handleAnalyze}
            onBack={() => setCurrentStep(2)}
            isLoading={isLoading}
            playlistCount={playlistLineCount}
            libraryCount={libraryCount}
          />
        )}
        
        {currentStep === 4 && isLoading && (
          <AnalysisProgress progress={progress} />
        )}
        
        {currentStep === 4 && !isLoading && result && (
          <ResultsView result={result} onReset={handleReset} />
        )}
      </main>
    </div>
  );
}
