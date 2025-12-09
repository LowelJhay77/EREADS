import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Database, Trash2, RefreshCw, CheckCircle, AlertCircle, Eye, Move } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { rxdbHelper } from '@/utils/rxdbHelper';

const RxDBDebugPanel = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [dbHealth, setDbHealth] = useState<any>(null);
  const [syncStatus, setSyncStatus] = useState<any>(null);
  const [allData, setAllData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [position, setPosition] = useState({ x: 20, y: 20 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const { toast } = useToast();
  const { user } = useAuth();
  const panelRef = useRef<HTMLDivElement>(null);

  const refreshData = async () => {
    if (!user?.id) return;
    setLoading(true);

    try {
      const [health, sync, data] = await Promise.all([
        rxdbHelper.healthCheck(),
        rxdbHelper.getSyncStatus(user.id),
        rxdbHelper.getAllData(user.id)
      ]);

      setDbHealth(health);
      setSyncStatus(sync);
      setAllData(data);
    } catch (error) {
      toast({
        title: "Error loading RxDB data",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const clearAllData = async () => {
    try {
      await rxdbHelper.clearAllData();
      toast({
        title: "Database Cleared",
        description: "All local RxDB data has been cleared."
      });
      refreshData();
    } catch (error) {
      toast({
        title: "Error clearing data",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive"
      });
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    const rect = panelRef.current?.getBoundingClientRect();
    if (rect) {
      setDragOffset({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      });
    }
    
    setIsDragging(true);
    document.body.style.userSelect = 'none';
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!isDragging) return;
    
    const newX = e.clientX - dragOffset.x;
    const newY = e.clientY - dragOffset.y;
    
    // Keep within viewport bounds
    const maxX = window.innerWidth - (isOpen ? 400 : 120);
    const maxY = window.innerHeight - (isOpen ? 400 : 40);
    
    setPosition({ 
      x: Math.max(0, Math.min(maxX, newX)), 
      y: Math.max(0, Math.min(maxY, newY))
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    document.body.style.userSelect = '';
  };

  // Touch support for mobile
  const handleTouchStart = (e: React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    const touch = e.touches[0];
    const rect = panelRef.current?.getBoundingClientRect();
    if (rect) {
      setDragOffset({
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top
      });
    }
    
    setIsDragging(true);
    document.body.style.userSelect = 'none';
  };

  const handleTouchMove = (e: TouchEvent) => {
    if (!isDragging) return;
    e.preventDefault();
    
    const touch = e.touches[0];
    const newX = touch.clientX - dragOffset.x;
    const newY = touch.clientY - dragOffset.y;
    
    const maxX = window.innerWidth - (isOpen ? 400 : 120);
    const maxY = window.innerHeight - (isOpen ? 400 : 40);
    
    setPosition({ 
      x: Math.max(0, Math.min(maxX, newX)), 
      y: Math.max(0, Math.min(maxY, newY))
    });
  };

  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.addEventListener('touchmove', handleTouchMove, { passive: false });
      document.addEventListener('touchend', handleMouseUp);
      
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
        document.removeEventListener('touchmove', handleTouchMove);
        document.removeEventListener('touchend', handleMouseUp);
      };
    }
  }, [isDragging, dragOffset]);

  useEffect(() => {
    if (isOpen && user?.id) {
      refreshData();
    }
  }, [isOpen, user?.id]);

  // Only show in development or when debugging
  if (process.env.NODE_ENV === 'production') return null;

  return (
    <div 
      ref={panelRef}
      className="fixed z-[9999] select-none"
      style={{ 
        left: `${position.x}px`, 
        top: `${position.y}px`,
        transform: isDragging ? 'scale(1.02)' : 'scale(1)',
        transition: isDragging ? 'none' : 'transform 0.2s ease-out',
        cursor: isDragging ? 'grabbing' : 'grab'
      }}
    >
      {!isOpen ? (
        <Button
          onClick={(e) => {
            e.stopPropagation();
            if (!isDragging) {
              setIsOpen(true);
            }
          }}
          onMouseDown={handleMouseDown}
          onTouchStart={handleTouchStart}
          className="bg-purple-600 hover:bg-purple-700 text-white shadow-xl border-2 border-purple-400/20 backdrop-blur-sm transition-all duration-200 hover:shadow-2xl hover:scale-105 active:scale-95"
          size="sm"
        >
          <Database className="h-4 w-4 mr-2" />
          RxDB
          <Move className="h-3 w-3 ml-2 text-purple-200 opacity-60" />
        </Button>
      ) : (
        <Card className="w-96 max-h-96 overflow-hidden bg-white/95 backdrop-blur-md shadow-2xl border-2 border-purple-200/30 rounded-xl">
          <CardHeader 
            className="pb-3 cursor-grab active:cursor-grabbing bg-gradient-to-r from-purple-50 to-blue-50 border-b border-purple-100"
            onMouseDown={handleMouseDown}
            onTouchStart={handleTouchStart}
          >
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg text-purple-700 flex items-center">
                <Database className="h-5 w-5 mr-2" />
                RxDB Debug Panel
                <Move className="h-4 w-4 ml-2 text-gray-400 opacity-50" />
              </CardTitle>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    refreshData();
                  }}
                  disabled={loading}
                  className="hover:bg-purple-100"
                >
                  <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsOpen(false);
                  }}
                  className="hover:bg-red-100 hover:text-red-600"
                >
                  ✕
                </Button>
              </div>
            </div>
          </CardHeader>
          
          <div className="max-h-80 overflow-y-auto">
          <CardContent className="space-y-4 p-4">
            {/* Database Health */}
            {dbHealth && (
              <div>
                <h4 className="text-sm font-semibold mb-2 flex items-center">
                  {dbHealth.status === 'healthy' ? (
                    <CheckCircle className="h-4 w-4 text-green-500 mr-1" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-red-500 mr-1" />
                  )}
                  Database Health
                </h4>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {Object.entries(dbHealth.collections || {}).map(([name, info]: [string, any]) => (
                    <Badge key={name} variant="outline" className="justify-center">
                      {name}: {info.count}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Sync Status */}
            {syncStatus && (
              <div>
                <h4 className="text-sm font-semibold mb-2">Sync Status</h4>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <Badge variant={syncStatus.needsSync ? "destructive" : "default"}>
                    Unsynced: {syncStatus.totalUnsynced}
                  </Badge>
                  <Badge variant="outline">
                    Students: {syncStatus.unsyncedStudents}
                  </Badge>
                  <Badge variant="outline">
                    Assessments: {syncStatus.unsyncedAssessments}
                  </Badge>
                </div>
              </div>
            )}

            {/* Data Overview */}
            {allData && (
              <div>
                <h4 className="text-sm font-semibold mb-2 flex items-center">
                  <Eye className="h-4 w-4 mr-1" />
                  Local Data
                </h4>
                <div className="text-xs space-y-1">
                  <p>Students: {allData.students?.length || 0}</p>
                  <p>Assessments: {allData.assessments?.length || 0}</p>
                  <p>Total Records: {allData.totalRecords || 0}</p>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-2 pt-2 border-t">
              <Button
                size="sm"
                variant="outline"
                onClick={refreshData}
                disabled={loading}
                className="flex-1"
              >
                <RefreshCw className={`h-3 w-3 mr-1 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={clearAllData}
                className="flex-1"
              >
                <Trash2 className="h-3 w-3 mr-1" />
                Clear All
              </Button>
            </div>

            {/* Console Helper */}
            <div className="text-xs text-gray-600 bg-gray-50 p-2 rounded">
              <strong>Console Commands:</strong><br />
              <code>await rxdbHelper.getAllData()</code><br />
              <code>await rxdbHelper.healthCheck()</code><br />
              <code>await rxdbHelper.clearAllData()</code>
            </div>
          </CardContent>
          </div>
        </Card>
      )}
    </div>
  );
};

export default RxDBDebugPanel;