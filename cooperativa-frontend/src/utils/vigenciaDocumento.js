export function fechaVencimientoDocumento(documento) {
  if (documento?.fechaVencimiento) return documento.fechaVencimiento;
  if (!documento?.fechaCarga) return null;

  // Compatibilidad mientras se publica el backend con la fecha de vencimiento.
  const fecha = new Date(documento.fechaCarga);
  if (Number.isNaN(fecha.getTime())) return null;
  const dia = fecha.getDate();
  fecha.setDate(1);
  fecha.setMonth(fecha.getMonth() + 6);
  const ultimoDia = new Date(fecha.getFullYear(), fecha.getMonth() + 1, 0).getDate();
  fecha.setDate(Math.min(dia, ultimoDia));
  return fecha;
}

export function documentoVigente(documento) {
  if (typeof documento?.vigente === "boolean") return documento.vigente;
  const vencimiento = fechaVencimientoDocumento(documento);
  return vencimiento != null && Date.now() < new Date(vencimiento).getTime();
}
