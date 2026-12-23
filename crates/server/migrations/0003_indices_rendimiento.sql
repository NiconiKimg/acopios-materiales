CREATE INDEX IF NOT EXISTS idx_ent_directas_entrega ON entregas_directas(entrega_id);
CREATE INDEX IF NOT EXISTS idx_movimientos_obra_tipo_estado ON movimientos(obra_id, tipo, estado);
