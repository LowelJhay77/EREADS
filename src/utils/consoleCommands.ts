// Console Commands for RxDB Debugging
// Use these commands in your browser console to interact with RxDB

import { rxdbHelper } from './rxdbHelper';

// Make commands available globally in development
if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
  (window as any).rxdb = {
    // View all data for current user
    async viewData() {
      const teacherId = localStorage.getItem('currentUserId');
      if (!teacherId) {
        console.warn('❌ No teacher ID found. Please log in first.');
        return;
      }
      
      const data = await rxdbHelper.getAllData(teacherId);
      console.log('📊 RxDB Data:', data);
      return data;
    },

    // Check database health
    async health() {
      const health = await rxdbHelper.healthCheck();
      console.log('🏥 Database Health:', health);
      return health;
    },

    // View sync status
    async syncStatus() {
      const teacherId = localStorage.getItem('currentUserId');
      if (!teacherId) {
        console.warn('❌ No teacher ID found. Please log in first.');
        return;
      }
      
      const status = await rxdbHelper.getSyncStatus(teacherId);
      console.log('🔄 Sync Status:', status);
      return status;
    },

    // Clear all data (be careful!)
    async clearAll() {
      const confirm = window.confirm('⚠️ This will delete ALL local data. Continue?');
      if (!confirm) return;
      
      await rxdbHelper.clearAllData();
      console.log('🗑️ All RxDB data cleared');
    },

    // Get raw database instance
    async getDB() {
      return await rxdbHelper.getDB();
    },

    // Show help
    help() {
      console.log(`
🔧 RxDB Console Commands:

rxdb.viewData()     - View all local data
rxdb.health()       - Check database health  
rxdb.syncStatus()   - View sync status
rxdb.clearAll()     - Clear all local data (⚠️ destructive)
rxdb.getDB()        - Get raw database instance
rxdb.help()         - Show this help

Example usage:
> await rxdb.viewData()
> await rxdb.health()
      `);
    }
  };

  // Show welcome message
  console.log('🗃️ RxDB Console Commands loaded! Type "rxdb.help()" for available commands.');
}

export {};