// ================================================================
// YESSY NAILS — Modelo: Productos de Tienda e Inventario
// Persiste en Supabase (tabla materiales con prefijo __TIENDA__:)
// con respaldo automático en memoria.
// ================================================================

import { supabaseAdmin } from '../config/supabase.js';

const TABLE = 'materiales';
const PREFIX = '__TIENDA__:';

const DEFAULT_PRODUCTS = [
    { id: 1,  nombre: 'Polvo Acrílico Clear 30g',           categoria: 'Acrílico',   precio: 85,  emoji: '🧪', desc: 'Polvo acrílico transparente de alta cobertura. Ideal para encapsulados y extensiones.', stock: 15, stock_minimo: 3 },
    { id: 2,  nombre: 'Polvo Acrílico Natural 30g',         categoria: 'Acrílico',   precio: 85,  emoji: '🧪', desc: 'Tono natural camouflage, cubre perfectamente la uña natural.', stock: 8,  stock_minimo: 3 },
    { id: 3,  nombre: 'Líquido Monómero 60 ml',             categoria: 'Acrílico',   precio: 110, emoji: '💧', desc: 'Monómero de baja fragancia para mezcla ideal con polvo acrílico.', stock: 2,  stock_minimo: 3 },
    { id: 4,  nombre: 'Gel Constructor UV/LED Claro 15g',   categoria: 'Geles',      precio: 130, emoji: '✨',       desc: 'Gel constructor para extensiones y rellenos. Cura en 60 seg con LED.', stock: 20, stock_minimo: 5 },
    { id: 5,  nombre: 'Top Coat Gel Sin Limpieza 15ml',     categoria: 'Geles',      precio: 95,  emoji: '💅', desc: 'Sellador final de alto brillo sin residuo pegajoso.', stock: 25, stock_minimo: 5 },
    { id: 6,  nombre: 'Base Coat Rubber Pink 10ml',         categoria: 'Geles',      precio: 90,  emoji: '💅', desc: 'Base gomosa de adherencia extrema. Protege la uña natural.', stock: 0,  stock_minimo: 5 },
    { id: 7,  nombre: 'Limas Karton 100/180 (paquete 10)',  categoria: 'Accesorios', precio: 55,  emoji: '📏', desc: 'Limas de cartón profesionales para acrílico y gel. Pack 10 piezas.', stock: 42, stock_minimo: 10 },
    { id: 8,  nombre: 'Pincel Kolinsky #8',                 categoria: 'Accesorios', precio: 180, emoji: '🖌️', desc: 'Pincel de pelo de kolinsky para acrílico. Punta fina y belly redondo.', stock: 5,  stock_minimo: 3 },
    { id: 9,  nombre: 'Polygel Kit Starter (2 tonos)',      categoria: 'Novedades',  precio: 320, emoji: '🌟', desc: 'Kit de inicio con 2 tubos Polygel (claro y nude), doble cara y slip solution.', stock: 3,  stock_minimo: 3 },
    { id: 10, nombre: 'Glitter Holográfico Set 12 colores', categoria: 'Novedades',  precio: 145, emoji: '🌈', desc: 'Set 12 glitters holográficos para diseños artísticos y nail art.', stock: 12, stock_minimo: 5 },
    { id: 11, nombre: 'Tipsador X Caja (550 Tips)',        categoria: 'Accesorios', precio: 75,  emoji: '⬜',       desc: 'Caja 550 tips transparentes tamaños 0-9. Compatibles con acrílico y gel.', stock: 50, stock_minimo: 15 },
    { id: 12, nombre: 'Lámpara LED 36W Profesional',        categoria: 'Novedades',  precio: 490, emoji: '💡', desc: 'Lámpara LED de 36W. Cura todos los geles y gel polish en 30-60 seg.', stock: 7,  stock_minimo: 5 }
];

let memoryProducts = DEFAULT_PRODUCTS.map(p => ({ ...p, disponible: p.stock > 0, reposicion_solicitada: false }));
const restockFlags = new Set();

function findMetaByName(nombre) {
    const clean = String(nombre || '').trim().toLowerCase();
    return DEFAULT_PRODUCTS.find(p => p.nombre.toLowerCase() === clean) || null;
}

function mapRowToProduct(row) {
    const rawCat = String(row.categoria || '');
    const categoria = rawCat.startsWith(PREFIX) ? rawCat.slice(PREFIX.length) : (rawCat || 'General');
    const meta = findMetaByName(row.nombre);
    const stock = Math.max(0, Number(row.stock_actual ?? 0));
    const stockMin = Math.max(0, Number(row.stock_minimo ?? (meta ? meta.stock_minimo : 3)));
    const id = Number(row.id);
    return {
        id,
        nombre: row.nombre || '',
        categoria,
        precio: Number(row.precio_extra ?? (meta ? meta.precio : 0)),
        emoji: meta ? meta.emoji : '🛍️',
        desc: meta ? meta.desc : 'Producto profesional de salón Yessy Nails.',
        stock,
        stock_minimo: stockMin,
        disponible: stock > 0,
        reposicion_solicitada: restockFlags.has(id) || restockFlags.has(String(row.nombre || '').toLowerCase())
    };
}

async function ensureSeededInSupabase() {
    const { data, error } = await supabaseAdmin
        .from(TABLE)
        .select('*')
        .like('categoria', PREFIX + '%')
        .order('id', { ascending: true });

    if (error) throw new Error(error.message);
    if (data && data.length > 0) return data;

    const rowsToInsert = DEFAULT_PRODUCTS.map(p => ({
        nombre: p.nombre,
        categoria: PREFIX + p.categoria,
        color_hex: '#D4A5A5',
        stock_actual: p.stock,
        stock_minimo: p.stock_minimo,
        consumo_por_cita: 1,
        precio_extra: p.precio,
        activo: true
    }));

    const { data: inserted, error: insErr } = await supabaseAdmin
        .from(TABLE)
        .insert(rowsToInsert)
        .select('*');

    if (insErr) throw new Error(insErr.message);
    return (inserted || []).sort((a, b) => Number(a.id) - Number(b.id));
}

export async function getAllStoreProducts() {
    try {
        const rows = await ensureSeededInSupabase();
        return rows.map(mapRowToProduct);
    } catch (err) {
        return memoryProducts.map(p => ({
            ...p,
            disponible: Number(p.stock) > 0,
            reposicion_solicitada: restockFlags.has(p.id) || restockFlags.has(p.nombre.toLowerCase())
        }));
    }
}

export async function updateStoreProduct(id, changes = {}) {
    const numId = Number(id);
    const updates = {};
    if (changes.nombre !== undefined && String(changes.nombre).trim()) updates.nombre = String(changes.nombre).trim();
    if (changes.categoria !== undefined && String(changes.categoria).trim()) updates.categoria = PREFIX + String(changes.categoria).trim();
    if (changes.precio !== undefined) updates.precio_extra = Math.max(0, Number(changes.precio) || 0);
    if (changes.stock !== undefined) updates.stock_actual = Math.max(0, parseInt(changes.stock, 10) || 0);
    if (changes.stock_minimo !== undefined) updates.stock_minimo = Math.max(0, parseInt(changes.stock_minimo, 10) || 0);

    if (updates.stock_actual !== undefined && updates.stock_actual > 0) {
        restockFlags.delete(numId);
    }

    try {
        const { data, error } = await supabaseAdmin
            .from(TABLE)
            .update(updates)
            .eq('id', numId)
            .like('categoria', PREFIX + '%')
            .select('*')
            .maybeSingle();

        if (error) throw new Error(error.message);
        if (!data) return null;
        if (updates.stock_actual > 0) restockFlags.delete(String(data.nombre || '').toLowerCase());
        return mapRowToProduct(data);
    } catch (err) {
        const idx = memoryProducts.findIndex(p => p.id === numId);
        if (idx === -1) return null;
        if (updates.nombre !== undefined) memoryProducts[idx].nombre = updates.nombre;
        if (updates.categoria !== undefined) memoryProducts[idx].categoria = updates.categoria.replace(PREFIX, '');
        if (updates.precio !== undefined) memoryProducts[idx].precio = updates.precio;
        if (updates.stock_actual !== undefined) memoryProducts[idx].stock = updates.stock_actual;
        if (updates.stock_minimo !== undefined) memoryProducts[idx].stock_minimo = updates.stock_minimo;
        memoryProducts[idx].disponible = memoryProducts[idx].stock > 0;
        return { ...memoryProducts[idx] };
    }
}

export async function createStoreProduct(data = {}) {
    const nombre = String(data.nombre || '').trim();
    const categoria = String(data.categoria || 'Accesorios').trim();
    const precio = Math.max(0, Number(data.precio) || 0);
    const stock = Math.max(0, parseInt(data.stock, 10) || 0);
    const stock_minimo = Math.max(0, parseInt(data.stock_minimo, 10) || 3);

    try {
        const { data: created, error } = await supabaseAdmin
            .from(TABLE)
            .insert({
                nombre,
                categoria: PREFIX + categoria,
                color_hex: '#D4A5A5',
                stock_actual: stock,
                stock_minimo,
                consumo_por_cita: 1,
                precio_extra: precio,
                activo: true
            })
            .select('*')
            .single();

        if (error) throw new Error(error.message);
        return mapRowToProduct(created);
    } catch (err) {
        const nextId = memoryProducts.reduce((m, p) => Math.max(m, p.id), 0) + 1;
        const created = {
            id: nextId,
            nombre,
            categoria,
            precio,
            emoji: '🛍️',
            desc: 'Producto profesional de salón Yessy Nails.',
            stock,
            stock_minimo,
            disponible: stock > 0,
            reposicion_solicitada: false
        };
        memoryProducts.push(created);
        return created;
    }
}

export async function validateAndDeductStock(items = []) {
    const products = await getAllStoreProducts();
    const plan = [];

    for (const it of items) {
        const qty = Math.max(1, parseInt(it.cantidad, 10) || 1);
        const prod = products.find(p => p.id === Number(it.id))
            || products.find(p => p.nombre.toLowerCase() === String(it.nombre || '').trim().toLowerCase());

        if (prod) {
            if (prod.stock < qty) {
                const err = new Error(`Stock insuficiente para "${prod.nombre}". Disponible: ${prod.stock} ud.`);
                err.statusCode = 409;
                throw err;
            }
            plan.push({ product: prod, newStock: prod.stock - qty });
        }
    }

    for (const step of plan) {
        await updateStoreProduct(step.product.id, { stock: step.newStock });
    }
}

export async function restoreStockFromItems(items = []) {
    if (!Array.isArray(items) || items.length === 0) return;
    const products = await getAllStoreProducts();

    for (const it of items) {
        const qty = Math.max(1, parseInt(it.cantidad, 10) || 1);
        const prod = products.find(p => p.id === Number(it.id))
            || products.find(p => p.nombre.toLowerCase() === String(it.nombre || '').trim().toLowerCase());

        if (prod) {
            await updateStoreProduct(prod.id, { stock: prod.stock + qty });
        }
    }
}

export async function markRestockRequested(id) {
    const products = await getAllStoreProducts();
    const prod = products.find(p => p.id === Number(id));
    if (!prod) return null;
    restockFlags.add(prod.id);
    restockFlags.add(prod.nombre.toLowerCase());
    return { ...prod, reposicion_solicitada: true };
}

export default {
    getAllStoreProducts,
    updateStoreProduct,
    createStoreProduct,
    validateAndDeductStock,
    restoreStockFromItems,
    markRestockRequested
};
