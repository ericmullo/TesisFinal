const nivel = { BUENO: "Bueno", MEDIO: "Medio", MALO: "Malo", SIN_HISTORIAL: "Sin historial" };
const pago = { AL_DIA: "Al día", ATRASOS: "Con atrasos", MORA: "Con mora", SIN_DATOS: "Sin datos" };

export default function ResumenBuroCredito({ resultado, formatearDinero }) {
  if (!resultado) return <p>Sin perfil de central de riesgos registrado.</p>;

  const esSimulado = resultado.simulado === true;
  const origen = esSimulado ? "Perfil simulado para demostración"
    : resultado.fuente === "AVAL" ? "Consulta Aval registrada anteriormente"
      : "Ingreso manual temporal";
  return (
    <div className="bureau-grid" aria-live="polite">
      <div className="bureau-item"><strong>Origen</strong><span>{origen}</span></div>
      <div className="bureau-item"><strong>{esSimulado ? "Puntaje simulado" : "Puntaje externo ingresado"}</strong><span>{resultado.scoreBuro ?? "Sin dato"} / 1000</span></div>
      <div className="bureau-item"><strong>Clasificación</strong><span className={`buro-nivel ${String(resultado.nivelScore || "").toLowerCase()}`}>{nivel[resultado.nivelScore] || "Sin dato"}</span></div>
      <div className="bureau-item"><strong>Comportamiento de pago estimado</strong><span className={`buro-pago ${String(resultado.comportamientoPago || "").toLowerCase()}`}>{pago[resultado.comportamientoPago] || "Sin datos"}</span></div>
      <div className="bureau-item"><strong>Deuda total</strong><span>{resultado.deudaTotal == null ? "Sin dato" : formatearDinero(resultado.deudaTotal)}</span></div>
      <div className="bureau-item"><strong>Cuota mensual estimada</strong><span>{resultado.cuotaMensualTotal == null ? "Sin dato" : formatearDinero(resultado.cuotaMensualTotal)}</span></div>
      <div className="bureau-item"><strong>Días máximos de mora</strong><span>{resultado.diasMoraMaximos ?? "Sin dato"}</span></div>
      <div className="bureau-item"><strong>Fecha</strong><span>{resultado.fechaConsulta ? new Date(resultado.fechaConsulta).toLocaleString("es-EC") : "Sin dato"}</span></div>
    </div>
  );
}
