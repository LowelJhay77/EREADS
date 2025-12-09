// RxDB Helper Utilities for Manual Database Operations
import { getDatabase } from '@/lib/rxdb';

export const rxdbHelper = {
  // Get database instance
  async getDB() {
    return await getDatabase();
  },

  // View all data
  async getAllData(teacherId?: string) {
    const db = await getDatabase();
    
    const studentsQuery = teacherId 
      ? db.students.find({ selector: { teacherId } })
      : db.students.find();
      
    const assessmentsQuery = teacherId
      ? db.assessments.find({ selector: { teacherId } })
      : db.assessments.find();

    const [students, assessments] = await Promise.all([
      studentsQuery.exec(),
      assessmentsQuery.exec()
    ]);

    return {
      students: students.map(s => s.toJSON()),
      assessments: assessments.map(a => a.toJSON()),
      totalRecords: students.length + assessments.length
    };
  },

  // Clear all local data (useful for testing)
  async clearAllData() {
    const db = await getDatabase();
    
    await Promise.all([
      db.students.find().remove(),
      db.assessments.find().remove(),
      db.systemsettings.find().remove()
    ]);
    
    console.log('✅ All RxDB data cleared');
  },

  // Get sync status
  async getSyncStatus(teacherId: string) {
    const db = await getDatabase();
    
    const unsyncedStudents = await db.students
      .find({
        selector: {
          teacherId,
          is_synced: { $ne: true }
        }
      })
      .exec();

    const unsyncedAssessments = await db.assessments
      .find({
        selector: {
          teacherId,
          is_synced: { $ne: true }
        }
      })
      .exec();

    return {
      totalUnsynced: unsyncedStudents.length + unsyncedAssessments.length,
      unsyncedStudents: unsyncedStudents.length,
      unsyncedAssessments: unsyncedAssessments.length,
      needsSync: (unsyncedStudents.length + unsyncedAssessments.length) > 0
    };
  },

  // Force sync specific records
  async forceSyncRecord(collection: 'students' | 'assessments', id: string) {
    const db = await getDatabase();
    const doc = await db[collection].findOne(id).exec();
    
    if (doc) {
      await doc.update({
        $set: { is_synced: false }
      });
      console.log(`✅ Marked ${collection}/${id} for resync`);
    }
  },

  // Database health check
  async healthCheck() {
    try {
      const db = await getDatabase();
      const collections = ['students', 'assessments', 'systemsettings'];
      
      const health = {};
      for (const collection of collections) {
        const count = await db[collection].count().exec();
        health[collection] = { count, status: 'healthy' };
      }

      return {
        status: 'healthy',
        collections: health,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        status: 'error',
        error: error instanceof Error ? error.message : String(error),
        timestamp: new Date().toISOString()
      };
    }
  }
};

// Make it available globally for debugging
if (typeof window !== 'undefined') {
  (window as any).rxdbHelper = rxdbHelper;
}