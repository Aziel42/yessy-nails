import * as StoreProductModel from '../models/storeProduct.model.js';
import { successResponse, errorResponse } from '../utils/response.js';
import { sanitizeStr } from '../utils/sanitize.js';

export async function getAll(_req, res) {
    try {
        const products = await StoreProductModel.getAllStoreProducts();
        return successResponse(res, products, `${products.length} producto(s) en tienda.`);
    } catch (error) {
        return errorResponse(res, 'Error al cargar los productos de la tienda.', 500, error.message);
    }
}

export async function update(req, res) {
    try {
        const id = Number(req.params.id);
        const updated = await StoreProductModel.updateStoreProduct(id, req.body || {});
        if (!updated) return errorResponse(res, 'Producto no encontrado.', 404);
        return successResponse(res, updated, 'Inventario de tienda actualizado.');
    } catch (error) {
        return errorResponse(res, 'Error al actualizar el producto.', 500, error.message);
    }
}

export async function create(req, res) {
    try {
        const nombre = sanitizeStr(req.body.nombre || '');
        if (!nombre) return errorResponse(res, 'El nombre del producto es obligatorio.', 400);
        const created = await StoreProductModel.createStoreProduct({
            nombre,
            categoria: sanitizeStr(req.body.categoria || 'Accesorios'),
            precio: req.body.precio,
            stock: req.body.stock,
            stock_minimo: req.body.stock_minimo
        });
        return successResponse(res, created, 'Producto agregado al inventario de tienda.', 201);
    } catch (error) {
        return errorResponse(res, 'Error al crear el producto.', 500, error.message);
    }
}

export async function requestRestock(req, res) {
    try {
        const id = Number(req.params.id);
        const prod = await StoreProductModel.markRestockRequested(id);
        if (!prod) return errorResponse(res, 'Producto no encontrado.', 404);
        return successResponse(res, prod, 'Solicitud de reposición registrada.');
    } catch (error) {
        return errorResponse(res, 'Error al registrar solicitud de reposición.', 500, error.message);
    }
}

export default { getAll, update, create, requestRestock };
