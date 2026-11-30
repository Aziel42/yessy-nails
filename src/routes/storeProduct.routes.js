import { Router } from 'express';
import * as StoreProductController from '../controllers/storeProduct.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/', StoreProductController.getAll);
router.post('/:id/reposicion', StoreProductController.requestRestock);
router.post('/', authMiddleware, StoreProductController.create);
router.put('/:id', authMiddleware, StoreProductController.update);

export default router;
