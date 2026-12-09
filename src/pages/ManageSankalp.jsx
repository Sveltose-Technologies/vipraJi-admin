import React from 'react';
import { MdAutoAwesome } from 'react-icons/md';
import CategoryContentManager from '../components/CategoryContentManager';
import {
  createSankalpCategory,
  getAllSankalpCategories,
  updateSankalpCategory,
  deleteSankalpCategory,
  createSankalp,
  getAllSankalps,
  getSankalpsByCategoryId,
  getSankalpById,
  updateSankalp,
  deleteSankalp,
} from '../api/sankalp';

const ManageSankalp = () => (
  <CategoryContentManager
    singularLabel="Sankalp"
    pluralLabel="Sankalps"
    subtitle="Manage Sankalp categories and sacred Sankalp texts"
    queryKeyPrefix="sankalp"
    icon={<MdAutoAwesome size={20} color="var(--primary-color)" />}
    api={{
      createCategory: createSankalpCategory,
      getAllCategories: getAllSankalpCategories,
      updateCategory: updateSankalpCategory,
      deleteCategory: deleteSankalpCategory,
      createItem: createSankalp,
      getAllItems: getAllSankalps,
      getItemsByCategoryId: getSankalpsByCategoryId,
      getItemById: getSankalpById,
      updateItem: updateSankalp,
      deleteItem: deleteSankalp,
    }}
  />
);

export default ManageSankalp;
