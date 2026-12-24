use serde::{Deserialize, Serialize};

use crate::{Bps, Cents, DomainError, MilliQty};

const MILLI_SCALE: i128 = 1_000;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum MedioPago {
    Efectivo,
    Transferencia,
    Cheque,
    Tarjeta,
}

impl MedioPago {
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Efectivo => "EFECTIVO",
            Self::Transferencia => "TRANSFERENCIA",
            Self::Cheque => "CHEQUE",
            Self::Tarjeta => "TARJETA",
        }
    }
}

impl std::str::FromStr for MedioPago {
    type Err = DomainError;

    fn from_str(value: &str) -> Result<Self, Self::Err> {
        match value.trim().to_ascii_uppercase().as_str() {
            "EFECTIVO" => Ok(Self::Efectivo),
            "TRANSFERENCIA" => Ok(Self::Transferencia),
            "CHEQUE" => Ok(Self::Cheque),
            "TARJETA" => Ok(Self::Tarjeta),
            _ => Err(DomainError::MedioPagoInvalido(value.to_owned())),
        }
    }
}

impl TryFrom<&str> for MedioPago {
    type Error = DomainError;

    fn try_from(value: &str) -> Result<Self, Self::Error> {
        value.parse()
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum EstadoAcopio {
    Vigente,
    Completado,
    Anulado,
}

impl EstadoAcopio {
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Vigente => "VIGENTE",
            Self::Completado => "COMPLETADO",
            Self::Anulado => "ANULADO",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum EstadoPago {
    Confirmado,
    Anulado,
    Revertido,
}

impl EstadoPago {
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Confirmado => "CONFIRMADO",
            Self::Anulado => "ANULADO",
            Self::Revertido => "REVERTIDO",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CalculoItemAcopio {
    pub cantidad_m: MilliQty,
    pub precio_ref_sin_iva_cts: Cents,
    pub precio_ref_con_iva_cts: Cents,
    pub descuento_bps: Bps,
    pub precio_apl_sin_iva_cts: Cents,
    pub precio_apl_con_iva_cts: Cents,
    pub subtotal_con_iva_cts: Cents,
    pub precio_modificado_catalogo: bool,
}

/// Calcula los precios aplicados congelados y subtotal de un ítem de acopio.
///
/// Si se informa precio especial acordado (`s/IVA` o `c/IVA`), reemplaza al descuento porcentual.
pub fn calcular_item_acopio(
    cantidad_m: i64,
    precio_ref_sin_iva_cts: i64,
    precio_ref_con_iva_cts: i64,
    descuento_bps: Option<u16>,
    precio_especial_sin_iva_cts: Option<i64>,
    precio_especial_con_iva_cts: Option<i64>,
) -> Result<CalculoItemAcopio, DomainError> {
    let qty = MilliQty::new(cantidad_m)?;
    if precio_ref_sin_iva_cts < 0 {
        return Err(DomainError::PrecioInvalido("precio_ref_sin_iva_cts"));
    }
    if precio_ref_con_iva_cts < 0 {
        return Err(DomainError::PrecioInvalido("precio_ref_con_iva_cts"));
    }

    let ref_sin = Cents::new(precio_ref_sin_iva_cts);
    let ref_con = Cents::new(precio_ref_con_iva_cts);

    let (bps, apl_sin, apl_con) = match (precio_especial_sin_iva_cts, precio_especial_con_iva_cts) {
        (Some(esp_sin), Some(esp_con)) => {
            if esp_sin < 0 {
                return Err(DomainError::PrecioInvalido("precio_especial_sin_iva_cts"));
            }
            if esp_con < 0 {
                return Err(DomainError::PrecioInvalido("precio_especial_con_iva_cts"));
            }
            (Bps::ZERO, Cents::new(esp_sin), Cents::new(esp_con))
        }
        (Some(esp_sin), None) => {
            if esp_sin < 0 {
                return Err(DomainError::PrecioInvalido("precio_especial_sin_iva_cts"));
            }
            (Bps::ZERO, Cents::new(esp_sin), ref_con)
        }
        (None, Some(esp_con)) => {
            if esp_con < 0 {
                return Err(DomainError::PrecioInvalido("precio_especial_con_iva_cts"));
            }
            (Bps::ZERO, ref_sin, Cents::new(esp_con))
        }
        (None, None) => {
            let bps = Bps::new(descuento_bps.unwrap_or(0))?;
            (
                bps,
                ref_sin.apply_discount(bps)?,
                ref_con.apply_discount(bps)?,
            )
        }
    };

    let subtotal_con_iva_cts = Cents::from_qty_and_unit_price(qty, apl_con)?;
    let precio_modificado_catalogo = apl_sin != ref_sin || apl_con != ref_con;

    Ok(CalculoItemAcopio {
        cantidad_m: qty,
        precio_ref_sin_iva_cts: ref_sin,
        precio_ref_con_iva_cts: ref_con,
        descuento_bps: bps,
        precio_apl_sin_iva_cts: apl_sin,
        precio_apl_con_iva_cts: apl_con,
        subtotal_con_iva_cts,
        precio_modificado_catalogo,
    })
}

/// Tramo disponible de un aporte en orden cronológico FIFO con el precio histórico vigente en esa fecha.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TramoAporteFifo {
    pub pago_aporte_id: i64,
    pub monto_remanente_cts: i64,
    pub fecha_precio_aplicado: String,
    pub precio_sin_iva_cts: i64,
    pub precio_con_iva_cts: i64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ImputacionFifo {
    pub pago_aporte_id: i64,
    pub cantidad_cubierta_m: i64,
    pub monto_imputado_cts: i64,
    pub nuevo_remanente_cts: i64,
    pub fecha_precio_aplicado: String,
    pub precio_apl_sin_iva_cts: i64,
    pub precio_apl_con_iva_cts: i64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ResultadoFifo {
    pub imputaciones: Vec<ImputacionFifo>,
    pub cantidad_cubierta_m: i64,
    pub cantidad_sin_cubrir_m: i64,
    pub monto_total_imputado_cts: i64,
}

/// Consume los aportes en orden estricto FIFO usando el precio histórico de cada tramo.
pub fn consumir_aportes_fifo(
    cantidad_m: MilliQty,
    tramos: &[TramoAporteFifo],
) -> Result<ResultadoFifo, DomainError> {
    let mut pendiente_m = i128::from(cantidad_m.get());
    let mut cantidad_cubierta_m = 0i128;
    let mut monto_total_imputado_cts = 0i128;
    let mut imputaciones = Vec::new();

    for tramo in tramos {
        if pendiente_m <= 0 {
            break;
        }
        if tramo.monto_remanente_cts <= 0 || tramo.precio_con_iva_cts <= 0 {
            continue;
        }

        let precio_con = i128::from(tramo.precio_con_iva_cts);
        let remanente = i128::from(tramo.monto_remanente_cts);

        // Redondeo half-up consistente con Cents::from_qty_and_unit_price.
        let monto_necesario = (pendiente_m * precio_con + (MILLI_SCALE / 2)) / MILLI_SCALE;

        let (imputado, cubierta_m) = if remanente >= monto_necesario {
            (monto_necesario, pendiente_m)
        } else {
            let max_cubierta = (remanente * MILLI_SCALE) / precio_con;
            (remanente, max_cubierta.min(pendiente_m))
        };

        if imputado <= 0 {
            continue;
        }

        let imputado_i64 =
            i64::try_from(imputado).map_err(|_| DomainError::DesbordamientoAritmetico)?;
        let cubierta_i64 =
            i64::try_from(cubierta_m).map_err(|_| DomainError::DesbordamientoAritmetico)?;
        let nuevo_remanente = tramo
            .monto_remanente_cts
            .checked_sub(imputado_i64)
            .ok_or(DomainError::DesbordamientoAritmetico)?;

        pendiente_m -= cubierta_m;
        cantidad_cubierta_m += cubierta_m;
        monto_total_imputado_cts += imputado;

        imputaciones.push(ImputacionFifo {
            pago_aporte_id: tramo.pago_aporte_id,
            cantidad_cubierta_m: cubierta_i64,
            monto_imputado_cts: imputado_i64,
            nuevo_remanente_cts: nuevo_remanente,
            fecha_precio_aplicado: tramo.fecha_precio_aplicado.clone(),
            precio_apl_sin_iva_cts: tramo.precio_sin_iva_cts,
            precio_apl_con_iva_cts: tramo.precio_con_iva_cts,
        });
    }

    Ok(ResultadoFifo {
        imputaciones,
        cantidad_cubierta_m: i64::try_from(cantidad_cubierta_m)
            .map_err(|_| DomainError::DesbordamientoAritmetico)?,
        cantidad_sin_cubrir_m: i64::try_from(pendiente_m)
            .map_err(|_| DomainError::DesbordamientoAritmetico)?,
        monto_total_imputado_cts: i64::try_from(monto_total_imputado_cts)
            .map_err(|_| DomainError::DesbordamientoAritmetico)?,
    })
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct ResumenSaldosObra {
    /// Positivo indica saldo a favor del cliente; negativo indica deuda en acopios.
    pub saldo_acopios_cts: i64,
    /// Cuenta separada para entregas directas o excedentes.
    pub saldo_entregas_directas_cts: i64,
}

/// Calcula los saldos separados de acopios y entregas directas a partir de totales confirmados.
pub fn calcular_saldos_obra(
    total_pagos_confirmados_cts: i64,
    total_acopios_comprometidos_cts: i64,
    total_entregas_directas_cts: i64,
) -> Result<ResumenSaldosObra, DomainError> {
    let saldo_acopios_cts = Cents::new(total_pagos_confirmados_cts)
        .checked_sub(Cents::new(total_acopios_comprometidos_cts))?
        .get();
    Ok(ResumenSaldosObra {
        saldo_acopios_cts,
        saldo_entregas_directas_cts: total_entregas_directas_cts,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tc_005_descuento_y_precio_especial_acordado() {
        let con_desc = calcular_item_acopio(2_000, 10_000, 12_100, Some(1_000), None, None)
            .expect("cálculo válido");
        assert_eq!(con_desc.descuento_bps, Bps::new(1_000).unwrap_or(Bps::ZERO));
        assert_eq!(con_desc.precio_apl_sin_iva_cts, Cents::new(9_000));
        assert_eq!(con_desc.precio_apl_con_iva_cts, Cents::new(10_890));
        assert_eq!(con_desc.subtotal_con_iva_cts, Cents::new(21_780));
        assert!(con_desc.precio_modificado_catalogo);

        let especial = calcular_item_acopio(
            3_000,
            10_000,
            12_100,
            Some(5_000),
            Some(8_500),
            Some(10_285),
        )
        .expect("precio especial válido");
        assert_eq!(especial.descuento_bps, Bps::ZERO);
        assert_eq!(especial.precio_apl_sin_iva_cts, Cents::new(8_500));
        assert_eq!(especial.precio_apl_con_iva_cts, Cents::new(10_285));
        assert_eq!(especial.subtotal_con_iva_cts, Cents::new(30_855));
        assert!(especial.precio_modificado_catalogo);

        assert!(calcular_item_acopio(1_000, 10_000, 12_100, None, Some(-1), Some(100)).is_err());
    }

    #[test]
    fn tc_006_fifo_dos_fechas_ejemplo_exacto() {
        let tramos = vec![
            TramoAporteFifo {
                pago_aporte_id: 1,
                monto_remanente_cts: 10_000_000, // $100.000
                fecha_precio_aplicado: "2026-05-01".to_owned(),
                precio_sin_iva_cts: 826_446,
                precio_con_iva_cts: 1_000_000, // $10.000
            },
            TramoAporteFifo {
                pago_aporte_id: 2,
                monto_remanente_cts: 5_000_000, // $50.000
                fecha_precio_aplicado: "2026-06-01".to_owned(),
                precio_sin_iva_cts: 1_033_058,
                precio_con_iva_cts: 1_250_000, // $12.500
            },
        ];

        let res = consumir_aportes_fifo(MilliQty::from_units(12).expect("12 unidades"), &tramos)
            .expect("FIFO válido");
        assert_eq!(res.imputaciones.len(), 2);
        assert_eq!(res.imputaciones[0].pago_aporte_id, 1);
        assert_eq!(res.imputaciones[0].cantidad_cubierta_m, 10_000);
        assert_eq!(res.imputaciones[0].monto_imputado_cts, 10_000_000);
        assert_eq!(res.imputaciones[0].nuevo_remanente_cts, 0);

        assert_eq!(res.imputaciones[1].pago_aporte_id, 2);
        assert_eq!(res.imputaciones[1].cantidad_cubierta_m, 2_000);
        assert_eq!(res.imputaciones[1].monto_imputado_cts, 2_500_000);
        assert_eq!(res.imputaciones[1].nuevo_remanente_cts, 2_500_000);

        assert_eq!(res.cantidad_cubierta_m, 12_000);
        assert_eq!(res.cantidad_sin_cubrir_m, 0);
        assert_eq!(res.monto_total_imputado_cts, 12_500_000);
    }

    #[test]
    fn fifo_tres_pagos_consume_primero_segundo_y_parte_del_tercero() {
        let tramos = vec![
            TramoAporteFifo {
                pago_aporte_id: 1,
                monto_remanente_cts: 5_000_000, // $50.000
                fecha_precio_aplicado: "2026-04-01".to_owned(),
                precio_sin_iva_cts: 826_446,
                precio_con_iva_cts: 1_000_000, // $10.000 -> cubre 5 unidades
            },
            TramoAporteFifo {
                pago_aporte_id: 2,
                monto_remanente_cts: 3_600_000, // $36.000
                fecha_precio_aplicado: "2026-05-01".to_owned(),
                precio_sin_iva_cts: 991_736,
                precio_con_iva_cts: 1_200_000, // $12.000 -> cubre 3 unidades
            },
            TramoAporteFifo {
                pago_aporte_id: 3,
                monto_remanente_cts: 9_000_000, // $90.000
                fecha_precio_aplicado: "2026-06-01".to_owned(),
                precio_sin_iva_cts: 1_239_669,
                precio_con_iva_cts: 1_500_000, // $15.000 -> cubre 2 unidades ($30.000) y sobran $60.000
            },
        ];

        let res = consumir_aportes_fifo(MilliQty::from_units(10).expect("10 unidades"), &tramos)
            .expect("FIFO válido");
        assert_eq!(res.imputaciones.len(), 3);

        assert_eq!(res.imputaciones[0].pago_aporte_id, 1);
        assert_eq!(res.imputaciones[0].cantidad_cubierta_m, 5_000);
        assert_eq!(res.imputaciones[0].monto_imputado_cts, 5_000_000);
        assert_eq!(res.imputaciones[0].nuevo_remanente_cts, 0);

        assert_eq!(res.imputaciones[1].pago_aporte_id, 2);
        assert_eq!(res.imputaciones[1].cantidad_cubierta_m, 3_000);
        assert_eq!(res.imputaciones[1].monto_imputado_cts, 3_600_000);
        assert_eq!(res.imputaciones[1].nuevo_remanente_cts, 0);

        assert_eq!(res.imputaciones[2].pago_aporte_id, 3);
        assert_eq!(res.imputaciones[2].cantidad_cubierta_m, 2_000);
        assert_eq!(res.imputaciones[2].monto_imputado_cts, 3_000_000);
        assert_eq!(res.imputaciones[2].nuevo_remanente_cts, 6_000_000);

        assert_eq!(res.cantidad_cubierta_m, 10_000);
        assert_eq!(res.cantidad_sin_cubrir_m, 0);
        assert_eq!(res.monto_total_imputado_cts, 11_600_000);
    }

    #[test]
    fn fifo_valores_limite_tramo_y_excedente() {
        let tramos = vec![TramoAporteFifo {
            pago_aporte_id: 10,
            monto_remanente_cts: 1_000,
            fecha_precio_aplicado: "2026-05-01".to_owned(),
            precio_sin_iva_cts: 826,
            precio_con_iva_cts: 1_000,
        }];

        // Exactamente igual al tramo
        let exacto = consumir_aportes_fifo(MilliQty::from_units(1).expect("1 unidad"), &tramos)
            .expect("exacto");
        assert_eq!(exacto.cantidad_sin_cubrir_m, 0);
        assert_eq!(exacto.imputaciones[0].nuevo_remanente_cts, 0);

        // Tramo + 1 milésima de unidad
        let excedido =
            consumir_aportes_fifo(MilliQty::new(1_001).expect("1.001 unidades"), &tramos)
                .expect("excedido");
        assert_eq!(excedido.cantidad_cubierta_m, 1_000);
        assert_eq!(excedido.cantidad_sin_cubrir_m, 1);
        assert_eq!(excedido.monto_total_imputado_cts, 1_000);
    }

    #[test]
    fn saldos_separados_y_valores_limite() {
        let neg = calcular_saldos_obra(999, 1_000, 5_000).expect("negativo");
        assert_eq!(neg.saldo_acopios_cts, -1);
        assert_eq!(neg.saldo_entregas_directas_cts, 5_000);

        let cero = calcular_saldos_obra(1_000, 1_000, 0).expect("cero");
        assert_eq!(cero.saldo_acopios_cts, 0);

        let pos = calcular_saldos_obra(1_001, 1_000, 200).expect("positivo");
        assert_eq!(pos.saldo_acopios_cts, 1);
        assert_eq!(pos.saldo_entregas_directas_cts, 200);
    }

    #[test]
    fn medio_pago_valida_opciones() {
        assert_eq!(MedioPago::try_from("efectivo"), Ok(MedioPago::Efectivo));
        assert_eq!(
            MedioPago::try_from("TRANSFERENCIA"),
            Ok(MedioPago::Transferencia)
        );
        assert_eq!(MedioPago::try_from("Cheque"), Ok(MedioPago::Cheque));
        assert_eq!(MedioPago::try_from("tarjeta"), Ok(MedioPago::Tarjeta));
        assert_eq!(
            MedioPago::try_from("cripto"),
            Err(DomainError::MedioPagoInvalido("cripto".to_owned()))
        );
    }
}
