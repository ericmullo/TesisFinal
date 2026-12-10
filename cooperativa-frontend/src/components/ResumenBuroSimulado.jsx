export default function ResumenBuroSimulado({ resultado, formatearDinero }) {
  if (!resultado) return null;

  const simulado = resultado.simulado === true;
  if (resultado.sinHistorial) {
    return (
      <p className="buro-sin-historial" role="status">
        {simulado
          ? "Sin historial crediticio simulado. Registre los datos financieros declarados por el solicitante."
          : "Aval no entregó indicadores para esta consulta. Registre los datos declarados por el solicitante."}
      </p>
    );
  }

  const perfiles = {
    SIN_ALERTAS_SIMULADAS: "Sin alertas simuladas",
    ATRASO_OCASIONAL_SIMULADO: "Atraso ocasional simulado",
    ALTO_ENDEUDAMIENTO_SIMULADO: "Alto endeudamiento simulado",
    MORA_SIMULADA: "Mora simulada"
  };
  const niveles = { BUENO: "Bueno", MEDIO: "Medio", MALO: "Malo" };
  const pagos = {
    AL_DIA: "Sin monto vencido",
    ATRASOS: "Con atrasos",
    MORA: "Con monto vencido",
    SIN_DATOS: "Sin datos suficientes"
  };
  const nivel = resultado.nivelScore;
  const pago = resultado.comportamientoPago || "SIN_DATOS";
  const dinero = (valor) => valor == null ? "No disponible" : formatearDinero(valor);

  return (
    <>
      <p className="buro-fuente" role="status">
        Fuente: {simulado ? "simulador académico" : "Aval Buró, entorno de pruebas"}.
        {!simulado && " La categoría de puntaje es una interpretación definida para este proyecto."}
      </p>
      <div className="bureau-grid" aria-live="polite">
        <div className="bureau-item"><strong>Puntaje</strong><span>{resultado.scoreBuro == null ? "No disponible" : `${resultado.scoreBuro} / 1000`}</span></div>
        <div className="bureau-item"><strong>Nivel del puntaje</strong><span className={`buro-nivel ${nivel?.toLowerCase() || ""}`}>{niveles[nivel] || "No disponible"}</span></div>
        <div className="bureau-item"><strong>Comportamiento de pago</strong><span className={`buro-pago ${pago.toLowerCase()}`}>{pagos[pago] || "No disponible"}</span></div>
        <div className="bureau-item"><strong>Deuda total</strong><span>{dinero(resultado.deudaTotal)}</span></div>
        <div className="bureau-item"><strong>Cuota mensual estimada</strong><span>{dinero(resultado.cuotaMensualTotal)}</span></div>
        {simulado ? (
          <>
            <div className="bureau-item"><strong>Créditos activos simulados</strong><span>{resultado.creditosActivos}</span></div>
            <div className="bureau-item"><strong>Días máximos de mora simulados</strong><span>{resultado.diasMoraMaximos}</span></div>
            <div className="bureau-item"><strong>Perfil ficticio</strong><span>{perfiles[resultado.estadoReferencial] || "No determinado"}</span></div>
          </>
        ) : (
          <div className="bureau-item"><strong>Monto vencido</strong><span>{dinero(resultado.valorVencidoTotal)}</span></div>
        )}
      </div>
    </>
  );
}
