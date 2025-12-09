import React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Mic, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/use-toast';

interface PermissionManagerProps {
  onPermissionGranted?: () => void;
  showCard?: boolean;
}

const PermissionManager: React.FC<PermissionManagerProps> = ({ 
  onPermissionGranted,
  showCard = true 
}) => {
  const { permissions, requestMicrophonePermission } = usePermissions();
  const { toast } = useToast();

  const handleRequestPermission = async () => {
    const granted = await requestMicrophonePermission();
    
    if (granted) {
      toast({
        title: "Permission Granted",
        description: "Microphone access has been granted successfully.",
        variant: "default",
      });
      onPermissionGranted?.();
    } else {
      toast({
        title: "Permission Denied",
        description: "Microphone access is required for assessments. Please enable it in your browser settings.",
        variant: "destructive",
      });
    }
  };

  const getPermissionIcon = () => {
    switch (permissions.microphone) {
      case 'granted':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'denied':
        return <XCircle className="h-5 w-5 text-red-600" />;
      case 'prompt':
        return <AlertCircle className="h-5 w-5 text-yellow-600" />;
      default:
        return <Mic className="h-5 w-5 text-gray-600" />;
    }
  };

  const getPermissionStatus = () => {
    switch (permissions.microphone) {
      case 'granted':
        return 'Granted';
      case 'denied':
        return 'Denied';
      case 'prompt':
        return 'Permission needed';
      default:
        return 'Checking...';
    }
  };

  const getStatusColor = () => {
    switch (permissions.microphone) {
      case 'granted':
        return 'text-green-600';
      case 'denied':
        return 'text-red-600';
      case 'prompt':
        return 'text-yellow-600';
      default:
        return 'text-gray-600';
    }
  };

  if (!showCard) {
    return (
      <div className="flex items-center space-x-2">
        {getPermissionIcon()}
        <span className={`text-sm font-medium ${getStatusColor()}`}>
          Microphone: {getPermissionStatus()}
        </span>
        {permissions.microphone === 'prompt' && (
          <Button 
            onClick={handleRequestPermission}
            size="sm"
            variant="outline"
          >
            Allow
          </Button>
        )}
      </div>
    );
  }

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Mic className="h-5 w-5" />
          <span>Microphone Permission</span>
        </CardTitle>
        <CardDescription>
          Microphone access is required for reading assessments
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            {getPermissionIcon()}
            <span className={`font-medium ${getStatusColor()}`}>
              {getPermissionStatus()}
            </span>
          </div>
          
          {permissions.microphone !== 'granted' && (
            <Button 
              onClick={handleRequestPermission}
              size="sm"
              disabled={permissions.microphone === 'denied'}
            >
              {permissions.microphone === 'denied' ? 'Blocked' : 'Allow Access'}
            </Button>
          )}
        </div>
        
        {permissions.microphone === 'denied' && (
          <p className="text-sm text-red-600 mt-2">
            Please enable microphone access in your browser settings to use reading assessments.
          </p>
        )}
      </CardContent>
    </Card>
  );
};

export default PermissionManager;