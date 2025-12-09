
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { supabase } from '@/integrations/supabase/client';
import { ArrowLeft, Settings, Save, Database, Users, Shield, LogOut } from 'lucide-react';
import { toast } from 'sonner';

interface SystemSettings {
  maintenance_mode: boolean;
  auto_backup_enabled: boolean;
  notification_email: string;
  session_timeout: number;
}

const AdminSettings = () => {
  const { adminUser, logout } = useAdminAuth();
  const navigate = useNavigate();
  const [settings, setSettings] = useState<SystemSettings>({
    maintenance_mode: false,
    auto_backup_enabled: true,
    notification_email: '',
    session_timeout: 60
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!adminUser) {
      navigate('/admin/login');
      return;
    }
    fetchSettings();
  }, [adminUser, navigate]);

  const fetchSettings = async () => {
    try {
      // Backend table 'system_settings' not present; load defaults
      setSettings({
        maintenance_mode: false,
        auto_backup_enabled: true,
        notification_email: '',
        session_timeout: 60,
      });
      toast.info('System settings backend not configured yet. Using defaults.');
    } finally {
      setLoading(false);
    }
  };

  const saveSettings = async () => {
    setSaving(true);
    try {
      toast.info('Saving settings is disabled until backend table is added.');
    } finally {
      setSaving(false);
    }
  };

  const getSettingDescription = (key: string): string => {
    const descriptions: Record<string, string> = {
      maintenance_mode: 'Enable maintenance mode to restrict access',
      auto_backup_enabled: 'Enable automatic database backups',
      notification_email: 'Email address for system notifications',
      session_timeout: 'Session timeout in minutes'
    };
    return descriptions[key] || '';
  };

  const handleLogout = async () => {
    try {
      // Log the logout event
      await supabase.from('system_logs').insert({
        event_type: 'admin_logout',
        user_id: adminUser?.id,
        user_type: 'admin',
        description: `Admin ${adminUser?.name} logged out`
      });

      // Clear admin session
      logout();
      
      toast.success('Logged out successfully');
      navigate('/admin/login');
    } catch (error) {
      console.error('Error during logout:', error);
      toast.error('Failed to logout properly');
    }
  };

  const handleBackup = async () => {
    try {
      // Implement backup functionality - using correct table names
      const { data: assessments } = await supabase.from('assessments').select('*');
      const { data: systemLogs } = await supabase.from('system_logs').select('*');
      const stories: any[] = [];
      
      const backupData = {
        timestamp: new Date().toISOString(),
        assessments,
        stories,
        systemLogs
      };
      
      const dataStr = JSON.stringify(backupData, null, 2);
      const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
      
      const exportFileDefaultName = `eread-backup-${new Date().toISOString().split('T')[0]}.json`;
      
      const linkElement = document.createElement('a');
      linkElement.setAttribute('href', dataUri);
      linkElement.setAttribute('download', exportFileDefaultName);
      linkElement.click();
      
      toast.success('Backup completed successfully');
    } catch (error) {
      console.error('Error creating backup:', error);
      toast.error('Failed to create backup');
    }
  };

  const handleRestore = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    try {
      const text = await file.text();
      const backupData = JSON.parse(text);
      
      if (confirm('This will replace all existing data. Are you sure?')) {
        // Restore data to Supabase using correct table names
        if (backupData.assessments) {
          await supabase.from('assessments').delete().neq('id', '');
          await supabase.from('assessments').insert(backupData.assessments);
        }
        
        toast.success('Data restored successfully');
      }
    } catch (error) {
      console.error('Error restoring backup:', error);
      toast.error('Failed to restore backup');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center py-4">
            <Button 
              variant="ghost" 
              onClick={() => navigate('/admin/dashboard')}
              className="mr-4"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Button>
            <div className="flex items-center space-x-4">
              <Settings className="h-6 w-6 text-gray-500" />
              <div>
                <h1 className="text-xl font-bold text-gray-900">System Settings</h1>
                <p className="text-sm text-gray-500">Configure application settings and preferences</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* General Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Settings className="h-5 w-5 mr-2" />
                  General Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Maintenance Mode</Label>
                    <p className="text-sm text-gray-500">Restrict access during maintenance</p>
                  </div>
                  <Switch
                    checked={settings.maintenance_mode}
                    onCheckedChange={(checked) => 
                      setSettings({...settings, maintenance_mode: checked})
                    }
                  />
                </div>

                <Separator />

                <div className="space-y-2">
                  <Label htmlFor="notification_email">Notification Email</Label>
                  <Input
                    id="notification_email"
                    type="email"
                    value={settings.notification_email}
                    onChange={(e) => 
                      setSettings({...settings, notification_email: e.target.value})
                    }
                    placeholder="admin@example.com"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="session_timeout">Session Timeout (minutes)</Label>
                  <Input
                    id="session_timeout"
                    type="number"
                    value={settings.session_timeout}
                    onChange={(e) => 
                      setSettings({...settings, session_timeout: parseInt(e.target.value) || 60})
                    }
                    min="5"
                    max="480"
                  />
                </div>
              </CardContent>
            </Card>


            {/* Backup Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Database className="h-5 w-5 mr-2" />
                  Backup Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Auto Backup</Label>
                    <p className="text-sm text-gray-500">Enable automatic database backups</p>
                  </div>
                  <Switch
                    checked={settings.auto_backup_enabled}
                    onCheckedChange={(checked) => 
                      setSettings({...settings, auto_backup_enabled: checked})
                    }
                  />
                </div>
                
                <Separator />
                
                <div className="space-y-4">
                  <div>
                    <Label>Backup & Restore</Label>
                    <p className="text-sm text-gray-500 mb-3">Create backups or restore from backup files</p>
                    <div className="flex gap-2">
                      <Button onClick={handleBackup} variant="outline">
                        <Database className="h-4 w-4 mr-2" />
                        Create Backup
                      </Button>
                      <div>
                        <input
                          type="file"
                          accept=".json"
                          onChange={handleRestore}
                          style={{ display: 'none' }}
                          id="restore-input"
                        />
                        <Button 
                          onClick={() => document.getElementById('restore-input')?.click()}
                          variant="outline"
                        >
                          <Database className="h-4 w-4 mr-2" />
                          Restore Backup
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Save and Logout Buttons */}
            <div className="flex justify-end gap-2">
              <Button onClick={handleLogout} variant="outline">
                <LogOut className="h-4 w-4 mr-2" />
                Logout
              </Button>
              <Button onClick={saveSettings} disabled={saving}>
                <Save className="h-4 w-4 mr-2" />
                {saving ? 'Saving...' : 'Save Settings'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminSettings;
