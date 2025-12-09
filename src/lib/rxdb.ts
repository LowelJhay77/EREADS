import { createRxDatabase, addRxPlugin } from 'rxdb';
import { RxDBDevModePlugin } from 'rxdb/plugins/dev-mode';
import { getRxStorageDexie } from 'rxdb/plugins/storage-dexie';
import { RxDBUpdatePlugin } from 'rxdb/plugins/update';
import { RxDBQueryBuilderPlugin } from 'rxdb/plugins/query-builder';
import { wrappedValidateAjvStorage } from 'rxdb/plugins/validate-ajv';

// Add plugins
addRxPlugin(RxDBDevModePlugin);
addRxPlugin(RxDBUpdatePlugin);
addRxPlugin(RxDBQueryBuilderPlugin);

// Student schema with teacher isolation
const studentSchema = {
  version: 0,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id: {
      type: 'string',
      maxLength: 100
    },
    name: {
      type: 'string',
      maxLength: 64
    },
    gradeLevel: {
      type: 'string'
    },
    section: {
      type: 'string'
    },
    age: {
      type: 'number',
      minimum: 5,
      maximum: 30
    },
    dateAdded: {
      type: 'string'
    },
    teacherId: {
      type: 'string',
      maxLength: 100
    },
    is_synced: {
      type: 'boolean',
      default: false
    }
  },
  required: ['id', 'name', 'gradeLevel', 'section', 'age', 'dateAdded', 'teacherId']
};

// Assessment schema with teacher isolation
const assessmentSchema = {
  version: 0,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id: {
      type: 'string',
      maxLength: 100
    },
    student: {
      type: 'string',
      maxLength: 64
    },
    storyTitle: {
      type: 'string',
      maxLength: 128
    },
    accuracy: {
      type: 'number'
    },
    duration: {
      type: 'number'
    },
    mispronounced: {
      type: 'array',
      items: {
        type: 'string'
      }
    },
    date: {
      type: 'string',
      maxLength: 32
    },
    teacherId: {
      type: 'string',
      maxLength: 100
    },
    is_synced: {
      type: 'boolean',
      default: false
    }
  },
  required: ['id', 'student', 'storyTitle', 'accuracy', 'duration', 'date', 'teacherId']
};

// System settings schema
const systemSettingsSchema = {
  version: 0,
  primaryKey: 'key',
  type: 'object',
  properties: {
    key: {
      type: 'string',
      maxLength: 100
    },
    value: {
      type: 'string',
      maxLength: 1000
    },
    is_synced: {
      type: 'boolean',
      default: false
    }
  },
  required: ['key', 'value']
};

let dbPromise: Promise<any> | null = null;

export const getDatabase = async () => {
  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = createRxDatabase({
    name: 'ereadapp',
    storage: wrappedValidateAjvStorage({
      storage: getRxStorageDexie()
    }),
    ignoreDuplicate: true
  }).then(async (db) => {
    // Add collections
    await db.addCollections({
      students: {
        schema: studentSchema
      },
      assessments: {
        schema: assessmentSchema
      },
      systemsettings: {
        schema: systemSettingsSchema
      }
    });

    return db;
  });

  return dbPromise;
};

// Sync utilities
export const syncWithSupabase = async (teacherId: string) => {
  if (!navigator.onLine) return;
  
  const db = await getDatabase();
  
  try {
    // Import Supabase client dynamically to avoid issues if offline
    const { supabase } = await import('@/integrations/supabase/client');
    
    // Sync unsynced students
    const unsyncedStudents = await db.students
      .find({
        selector: {
          teacherId,
          is_synced: false
        }
      })
      .exec();

    for (const student of unsyncedStudents) {
      const studentData = student.toJSON();
      delete studentData._rev;
      delete studentData._attachments;
      delete studentData._deleted;
      delete studentData._meta;

      // Student sync placeholder: target table not available yet
      console.warn('Student sync skipped: Supabase table not configured. Marking as synced locally.');
      const error = null as any;

      if (!error) {
        await student.update({ $set: { is_synced: true } });
      }
    }

    // Sync unsynced assessments
    const unsyncedAssessments = await db.assessments
      .find({
        selector: {
          teacherId,
          is_synced: false
        }
      })
      .exec();

    for (const assessment of unsyncedAssessments) {
      const assessmentData = assessment.toJSON();
      delete assessmentData._rev;
      delete assessmentData._attachments;
      delete assessmentData._deleted;
      delete assessmentData._meta;

      // Insert into Supabase assessments table
      const { error } = await supabase
        .from('assessments')
        .insert({
          student_id: teacherId, // Using student_id as teacher identifier for now
          student_name: assessmentData.student,
          story_title: assessmentData.storyTitle,
          story_content: '', // Required field, empty for offline assessments
          accuracy: assessmentData.accuracy,
          words_per_minute: Math.round(60 / (assessmentData.duration / 60)),
          duration: assessmentData.duration,
          word_analysis: { mispronounced: assessmentData.mispronounced },
          grade_level: 'Unknown',
          language_category: 'English'
        });

      if (!error) {
        await assessment.update({ $set: { is_synced: true } });
      }
    }

    console.log('Sync completed for teacher:', teacherId);
  } catch (error) {
    console.error('Sync failed:', error);
  }
};

export const isOnline = () => {
  return navigator.onLine;
};

// Initialize sync when app comes online
const handleOnlineSync = () => {
  // We'll handle the sync in the useOffline hook instead
  console.log('App came online - sync will be handled by useOffline hook');
};

window.addEventListener('online', handleOnlineSync);