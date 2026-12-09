import React from 'react';
import { MdVolunteerActivism } from 'react-icons/md';
import CategoryContentManager from '../components/CategoryContentManager';
import {
  createPrathnaCategory,
  getAllPrathnaCategories,
  updatePrathnaCategory,
  deletePrathnaCategory,
  createPrathna,
  getAllPrathnas,
  getPrathnasByCategoryId,
  getPrathnaById,
  updatePrathna,
  deletePrathna,
} from '../api/prathna';

const ManagePrathna = () => (
  <CategoryContentManager
    singularLabel="Prathna"
    pluralLabel="Prathnas"
    subtitle="Manage Prathna categories and devotional prayers"
    queryKeyPrefix="prathna"
    icon={<MdVolunteerActivism size={20} color="var(--primary-color)" />}
    api={{
      createCategory: createPrathnaCategory,
      getAllCategories: getAllPrathnaCategories,
      updateCategory: updatePrathnaCategory,
      deleteCategory: deletePrathnaCategory,
      createItem: createPrathna,
      getAllItems: getAllPrathnas,
      getItemsByCategoryId: getPrathnasByCategoryId,
      getItemById: getPrathnaById,
      updateItem: updatePrathna,
      deleteItem: deletePrathna,
    }}
  />
);

export default ManagePrathna;
