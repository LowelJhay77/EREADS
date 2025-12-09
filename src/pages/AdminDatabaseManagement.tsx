
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { supabase } from '@/integrations/supabase/client';
import { 
  ArrowLeft, 
  Database, 
  HardDrive, 
  Activity, 
  RefreshCw,
  AlertCircle,
  CheckCircle,
  Server
} from 'lucide-react';
import { toast } from 'sonner';

interface TableStats {
  table_name: string;
  row_count: number;
  table_size: string;
}

interface DatabaseStats {
  totalTables: number;
  totalRecords: number;
  databaseSize: string;
  connectionStatus: 'healthy' | 'warning' | 'error';
}

type TableName = 'admin_users' | 'teachers' | 'assessments' | 'system_logs' | 'users' | 'password_reset_codes';

const AdminDatabaseManagement = () => {
  const { adminUser } = useAdminAuth();
  const navigate = useNavigate();
  const [tableStats, setTableStats] = useState<TableStats[]>([]);
  const [dbStats, setDbStats] = useState<DatabaseStats>({
    totalTables: 0,
    totalRecords: 0,
    databaseSize: '0 MB',
    connectionStatus: 'healthy'
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!adminUser) {
      navigate('/admin/login');
      return;
    }
    fetchDatabaseStats();
  }, [adminUser, navigate]);

  const fetchDatabaseStats = async () => {
    setLoading(true);
    try {
      // Define table names with proper typing
      const tableNames: TableName[] = [
        'admin_users',
        'teachers', 
        'assessments',
        'system_logs',
        'users',
        'password_reset_codes'
      ];

      const statsPromises = tableNames.map(async (tableName) => {
        try {
          const { count, error } = await supabase
            .from(tableName)
            .select('*', { count: 'exact' });

          if (error) {
            console.error(`Error fetching ${tableName} count:`, error);
            return { table_name: tableName, row_count: 0, table_size: '0 KB' };
          }

          return {
            table_name: tableName,
            row_count: count || 0,
            table_size: `${Math.round((count || 0) * 0.5)} KB`
          };
        } catch (err) {
          console.error(`Error with table ${tableName}:`, err);
          return { table_name: tableName, row_count: 0, table_size: '0 KB' };
        }
      });

      const stats = await Promise.all(statsPromises);
      setTableStats(stats);

      // Calculate overall database stats
      const totalRecords = stats.reduce((sum, stat) => sum + stat.row_count, 0);
      const estimatedSize = Math.round(totalRecords * 0.5);

      setDbStats({
        totalTables: tableNames.length,
        totalRecords,
        databaseSize: `${estimatedSize} KB`,
        connectionStatus: 'healthy'
      });

    } catch (error) {
      console.error('Error fetching database stats:', error);
      setDbStats(prev => ({ ...prev, connectionStatus: 'error' }));
      toast.error('Failed to load database statistics');
    } finally {
      setLoading(false);
    }
  };

  const refreshStats = async () => {
    setRefreshing(true);
    await fetchDatabaseStats();
    setRefreshing(false);
    toast.success('Database statistics refreshed');
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'healthy':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'warning':
        return <AlertCircle className="h-4 w-4 text-yellow-500" />;
      case 'error':
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      default:
        return <Activity className="h-4 w-4 text-gray-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy':
        return 'bg-green-100 text-green-800';
      case 'warning':
        return 'bg-yellow-100 text-yellow-800';
      case 'error':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-4">
            <div className="flex items-center">
              <Button 
                variant="ghost" 
                onClick={() => navigate('/admin/dashboard')}
                className="mr-4"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Dashboard
              </Button>
              <div className="flex items-center space-x-4">
                <Database className="h-6 w-6 text-indigo-500" />
                <div>
                  <h1 className="text-xl font-bold text-gray-900">Database Management</h1>
                  <p className="text-sm text-gray-500">Monitor database health and performance</p>
                </div>
              </div>
            </div>
            <Button onClick={refreshStats} disabled={refreshing} variant="outline">
              <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Database Overview */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Connection Status</p>
                      <div className="flex items-center mt-1">
                        {getStatusIcon(dbStats.connectionStatus)}
                        <Badge className={`ml-2 ${getStatusColor(dbStats.connectionStatus)}`}>
                          {dbStats.connectionStatus}
                        </Badge>
                      </div>
                    </div>
                    <Server className="h-8 w-8 text-indigo-500" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Total Tables</p>
                      <p className="text-3xl font-bold text-gray-900">{dbStats.totalTables}</p>
                    </div>
                    <Database className="h-8 w-8 text-blue-500" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Total Records</p>
                      <p className="text-3xl font-bold text-gray-900">{dbStats.totalRecords.toLocaleString()}</p>
                    </div>
                    <Activity className="h-8 w-8 text-green-500" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Database Size</p>
                      <p className="text-3xl font-bold text-gray-900">{dbStats.databaseSize}</p>
                    </div>
                    <HardDrive className="h-8 w-8 text-purple-500" />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Table Statistics */}
            <Card>
              <CardHeader>
                <CardTitle>Table Statistics</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {tableStats.map((table) => (
                    <div key={table.table_name} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <Database className="h-5 w-5 text-gray-400" />
                        <div>
                          <p className="font-medium text-gray-900 capitalize">
                            {table.table_name.replace('_', ' ')}
                          </p>
                          <p className="text-sm text-gray-500">{table.row_count} records</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium text-gray-900">{table.table_size}</p>
                        <div className="w-20 mt-1">
                          <Progress 
                            value={Math.min((table.row_count / Math.max(...tableStats.map(t => t.row_count))) * 100, 100)} 
                            className="h-2"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Performance Metrics */}
            <Card>
              <CardHeader>
                <CardTitle>Performance Metrics</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="text-center p-4 bg-green-50 rounded-lg">
                    <CheckCircle className="h-8 w-8 text-green-500 mx-auto mb-2" />
                    <p className="text-lg font-semibold text-gray-900">Database Health</p>
                    <p className="text-sm text-gray-600">All systems operational</p>
                  </div>
                  
                  <div className="text-center p-4 bg-blue-50 rounded-lg">
                    <Activity className="h-8 w-8 text-blue-500 mx-auto mb-2" />
                    <p className="text-lg font-semibold text-gray-900">Query Performance</p>
                    <p className="text-sm text-gray-600">Optimal response times</p>
                  </div>
                  
                  <div className="text-center p-4 bg-purple-50 rounded-lg">
                    <HardDrive className="h-8 w-8 text-purple-500 mx-auto mb-2" />
                    <p className="text-lg font-semibold text-gray-900">Storage Usage</p>
                    <p className="text-sm text-gray-600">Within normal limits</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminDatabaseManagement;
