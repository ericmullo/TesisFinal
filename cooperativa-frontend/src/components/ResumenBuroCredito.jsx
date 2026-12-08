const etiquetas = {
  BUENO: "Bueno",
  MEDIO: "Medio",
  MALO: "Malo",
  AL_DIA: "Al día",
  ATRASOS: "Con atrasos",
  MORA: "Con mora",
  SIN_DATOS: "Sin datos suficientes"
};

export default function ResumenBuroCredito({ resultado, formatearDinero }) {
  if (!resultado) return null;
  return (
    <div className="bureau-grid" aria-live="polite">
      <div className="bureau-item"><strong>Origen</strong><span>{resultado.fuente === "AVAL" ? "Aval Buró" : "Registro manual temporal"}</span></div>
      <div className="bureau-item"><strong>Puntaje externo</strong><span>{resultado.scoreBuro ?? "Sin historial"} / 1000</span></div>
      <div className="bureau-item"><strong>Clasificación</strong><span className={`buro-nivel ${String(resultado.nivelScore || "").toLowerCase()}`}>{etiquetas[resultado.nivelScore] || "Sin historial"}</span></div>
      <div className="bureau-item"><strong>Comportamiento de pago</strong><span className={`buro-pago ${String(resultado.comportamientoPago || "").toLowerCase()}`}>{etiquetas[resultado.comportamientoPago] || "Sin datos"}</span></div>
      <div className="bureau-item"><strong>Deuda vigente</strong><span>{resultado.deudaTotal == null ? "Sin dato" : formatearDinero(resultado.deudaTotal)}</span></div>
      <div className="bureau-item"><strong>Cuota mensual estimada</strong><span>{resultado.cuotaMensualTotal == null ? "Sin dato" : formatearDinero(resultado.cuotaMensualTotal)}</span></div>
      <div className="bureau-item"><strong>Días máximos de mora</strong><span>{resultado.diasMoraMaximos ?? "Sin dato"}</span></div>
      <div className="bureau-item"><strong>Fecha de consulta</strong><span>{resultado.fechaConsulta ? new Date(resultado.fechaConsulta).toLocaleString("es-EC") : "-"}</span></div>
    </div>
  );
}
