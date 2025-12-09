
import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Mic, Square, Pause, Play } from 'lucide-react';

interface RecordingControlsProps {
  countdown: number;
  isRecording: boolean;
  isPaused: boolean;
  isAnalyzing: boolean;
  onStartCountdown: () => void;
  onStopRecording: () => void;
  onPauseRecording?: () => void;
  onResumeRecording?: () => void;
}

export const RecordingControls: React.FC<RecordingControlsProps> = ({
  countdown,
  isRecording,
  isPaused,
  isAnalyzing,
  onStartCountdown,
  onStopRecording,
  onPauseRecording,
  onResumeRecording
}) => {
  const getStatusMessage = () => {
    if (countdown > 0) return 'Get ready...';
    if (countdown === -1) return 'Start reading now!';
    if (isAnalyzing) return 'Analyzing speech... Please wait';
    if (isRecording && isPaused) return 'Recording paused - Click to resume';
    if (isRecording) return 'Recording... Speak clearly into your microphone';
    return 'Click to start recording';
  };

  const getStatusColor = () => {
    if (countdown > 0) return 'text-orange-600';
    if (countdown === -1) return 'text-green-600';
    if (isAnalyzing) return 'text-blue-600';
    if (isRecording) return 'text-red-600';
    return 'text-blue-600';
  };

  return (
    <Card className="shadow-lg">
      <CardContent className="text-center py-8">
        {countdown > 0 && (
          <div className="text-6xl font-bold text-orange-600 mb-4">{countdown}</div>
        )}
        {countdown === -1 && (
          <div className="text-4xl font-bold text-green-600 mb-4">Start!</div>
        )}
        
        {countdown === 0 && !isRecording && !isAnalyzing && (
          <Button
            onClick={onStartCountdown}
            className="w-20 h-20 rounded-full bg-blue-500 hover:bg-blue-600 text-white mb-4"
          >
            <Mic className="h-8 w-8" />
          </Button>
        )}
        
        {isRecording && !isPaused && (
          <div className="flex gap-4 justify-center mb-4">
            {onPauseRecording && (
              <Button
                onClick={onPauseRecording}
                className="w-16 h-16 rounded-full bg-yellow-500 hover:bg-yellow-600 text-white"
              >
                <Pause className="h-6 w-6" />
              </Button>
            )}
            <Button
              onClick={onStopRecording}
              className="w-20 h-20 rounded-full bg-red-600 hover:bg-red-700 text-white animate-pulse"
            >
              <Square className="h-8 w-8" />
            </Button>
          </div>
        )}
        
        {isRecording && isPaused && onResumeRecording && (
          <div className="flex gap-4 justify-center mb-4">
            <Button
              onClick={onResumeRecording}
              className="w-16 h-16 rounded-full bg-green-500 hover:bg-green-600 text-white"
            >
              <Play className="h-6 w-6" />
            </Button>
            <Button
              onClick={onStopRecording}
              className="w-20 h-20 rounded-full bg-red-600 hover:bg-red-700 text-white"
            >
              <Square className="h-8 w-8" />
            </Button>
          </div>
        )}
        
        <p className={`${getStatusColor()} font-medium`}>
          {getStatusMessage()}
        </p>
        
        {isAnalyzing && (
          <div className="mt-4">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
            <p className="text-sm text-gray-600 mt-2">
              Processing audio and analyzing speech patterns...
            </p>
          </div>
        )}
        
        {isRecording && (
          <div className="mt-4">
            <div className="flex justify-center items-center space-x-1">
              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" style={{animationDelay: '0.1s'}}></div>
              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" style={{animationDelay: '0.2s'}}></div>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Make sure you're in a quiet environment for best results
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
