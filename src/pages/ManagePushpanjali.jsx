import React from 'react';
import { MdLocalFlorist } from 'react-icons/md';
import CategoryContentManager from '../components/CategoryContentManager';
import {
  createPushpanjaliCategory,
  getAllPushpanjaliCategories,
  updatePushpanjaliCategory,
  deletePushpanjaliCategory,
  createPushpanjali,
  getAllPushpanjalis,
  getPushpanjalisByCategoryId,
  getPushpanjaliById,
  updatePushpanjali,
  deletePushpanjali,
} from '../api/pushpanjali';

const ManagePushpanjali = () => (
  <CategoryContentManager
    singularLabel="Pushpanjali"
    pluralLabel="Pushpanjalis"
    subtitle="Manage Pushpanjali categories and mantra offerings"
    queryKeyPrefix="pushpanjali"
    icon={<MdLocalFlorist size={20} color="var(--primary-color)" />}
    api={{
      createCategory: createPushpanjaliCategory,
      getAllCategories: getAllPushpanjaliCategories,
      updateCategory: updatePushpanjaliCategory,
      deleteCategory: deletePushpanjaliCategory,
      createItem: createPushpanjali,
      getAllItems: getAllPushpanjalis,
      getItemsByCategoryId: getPushpanjalisByCategoryId,
      getItemById: getPushpanjaliById,
      updateItem: updatePushpanjali,
      deleteItem: deletePushpanjali,
    }}
  />
);

export default ManagePushpanjali;
