// En solicitudes nuevas, el analista ingresa gastos sin cuotas y el buró aporta la cuota.
// En solicitudes anteriores solo existe el total guardado (gastosHabituales === null).
export function calcularIndicadoresFinancieros(formulario, buro) {
  const esSolicitudAnterior = formulario.gastosHabituales === null;
  if (formulario.ingresos === "" ||
      (!esSolicitudAnterior && formulario.gastosHabituales === "") ||
      (esSolicitudAnterior && formulario.egresos === "")) {
    return {
      egresos: esSolicitudAnterior ? formulario.egresos : "",
      endeudamiento: "",
      capacidadPago: ""
    };
  }

  const ingresos = Number(formulario.ingresos);
  const gastosHabituales = Number(esSolicitudAnterior ? formulario.egresos : formulario.gastosHabituales);
  const hayCuota = buro?.cuotaMensualTotal != null;
  const cuota = hayCuota ? Number(buro.cuotaMensualTotal) : 0;
  const egresos = esSolicitudAnterior ? gastosHabituales : gastosHabituales + cuota;

  if (![ingresos, gastosHabituales, cuota, egresos].every(Number.isFinite) ||
      ingresos < 0 || gastosHabituales < 0 || cuota < 0) {
    return { egresos: "", endeudamiento: "", capacidadPago: "" };
  }

  // El modelo admite un porcentaje de 0 a 100.
  const porcentaje = ingresos > 0
    ? Math.min(100, cuota / ingresos * 100)
    : cuota > 0 ? 100 : 0;

  return {
    egresos: egresos.toFixed(2),
    endeudamiento: buro && !buro.sinHistorial && hayCuota ? porcentaje.toFixed(2) : formulario.endeudamiento,
    capacidadPago: Math.max(0, ingresos - egresos).toFixed(2)
  };
}
